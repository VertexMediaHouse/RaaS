"""Google sync, at most once an hour per business: daily ad numbers (last 90 days, for the trend) into AdMetric, Google's review of each ad, the
monthly cap, new Business Profile reviews. Docs: docs/DECISIONS.md, "Google: run Ads and Business Profile from RaaS"."""

import logging
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import Q, Sum
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from core.jobs import every
from core.models import TimelineEvent
from core.notify import admins, notify

from . import google_ads, google_client as gc
from .google_views import _get_google_connection, _get_valid_token, ads_session, gbp_v4
from rest_framework.exceptions import ValidationError

from .models import AdCampaign, AdMetric, Campaign, ChannelAccount, Message, PostTarget, Review
from .services import deliver, live, start_campaign

log = logging.getLogger(__name__)
HOUR = timedelta(hours=1)
LIMITS = {"PROHIBITED", "LIMITED", "FULLY_LIMITED", "AREA_OF_INTEREST_ONLY"}  # policy findings that stop or limit the ad
STARS = {"ONE": 1, "TWO": 2, "THREE": 3, "FOUR": 4, "FIVE": 5}


def _due(acc, now):
    """True once an hour. The stamp is saved before calling Google, so a failing Google is not asked every tick."""
    last = parse_datetime(acc.settings.get("synced_at") or "")
    if last and now - last < HOUR:
        return False
    acc.settings = {**acc.settings, "synced_at": now.isoformat()}
    acc.save(update_fields=["settings"])
    return True


@every("marketing.google_sync")
def google_sync(tenant_id, now):
    for acc in ChannelAccount.objects.filter(channel__in=["google_ads", "google_business"], status="active"):
        first = not acc.settings.get("synced_at")
        if not _due(acc, now):
            continue
        try:
            if acc.channel == "google_ads" and (session := ads_session()):
                sync_ads(acc, session, now)
            elif acc.channel == "google_business" and (conn := _get_google_connection()):
                sync_reviews(acc, _get_valid_token(conn)[0], quiet=first)
        except gc.GoogleApiError as e:  # Google down or quota: try again next hour, the rest of the tick goes on
            log.warning("google sync %s for tenant %s: %s", acc.channel, tenant_id, e)


def sync_ads(acc, session, now):
    token, cid, login = session
    ads = {a.spec["google"]["campaign"]: a for a in AdCampaign.objects.filter(channel_account=acc) if a.spec.get("google")}
    if not ads:
        return
    today = timezone.localdate(now)
    month = today.replace(day=1)
    ids = ", ".join(c.split("/")[-1] for c in ads)
    rows = gc.query_ads_gaql(token, cid, f"""
        SELECT campaign.resource_name, segments.date, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions
        FROM campaign WHERE campaign.id IN ({ids}) AND segments.date BETWEEN '{today - timedelta(days=89)}' AND '{today}'""", login)
    for r in rows:
        if ad := ads.get(r["campaign"]["resourceName"]):
            m = r.get("metrics", {})
            AdMetric.objects.update_or_create(tenant_id=ad.tenant_id, ad_campaign=ad, day=r["segments"]["date"], defaults={
                "impressions": int(m.get("impressions") or 0), "clicks": int(m.get("clicks") or 0),
                "spend_paise": int(m.get("costMicros") or 0) // 10_000, "conversions": round(float(m.get("conversions") or 0))})
    review_ads(token, cid, login, ads, ids)
    cap(acc, session, list(ads.values()), month)


def review_ads(token, cid, login, ads, ids):
    """Google's verdict on each ad (approved, limited, disapproved and why) and its ad strength. A new disapproval tells the owner."""
    rows = gc.query_ads_gaql(token, cid, f"""
        SELECT campaign.resource_name, ad_group_ad.ad_strength, ad_group_ad.policy_summary.approval_status,
               ad_group_ad.policy_summary.policy_topic_entries
        FROM ad_group_ad WHERE campaign.id IN ({ids})""", login)
    for r in rows:
        ad = ads.get(r["campaign"]["resourceName"])
        if not ad:
            continue
        a, p = r.get("adGroupAd", {}), r.get("adGroupAd", {}).get("policySummary", {})
        review = {"approval": p.get("approvalStatus", ""), "strength": a.get("adStrength", ""),
                  "problems": [e.get("topic", "") for e in p.get("policyTopicEntries", []) if e.get("type") in LIMITS]}
        if review == ad.spec.get("google_review"):
            continue
        if review["approval"] == "DISAPPROVED" and (ad.spec.get("google_review") or {}).get("approval") != "DISAPPROVED":
            notify(ad.tenant_id, admins(ad.tenant_id), kind="ad_disapproved", title=f"Google stopped your ad: {ad.name}",
                   body="Reason: " + (", ".join(review["problems"]) or "not given") + ". Change the words and start it again.",
                   ref_type="ad_campaign", ref_id=ad.id)
        ad.spec = {**ad.spec, "google_review": review}
        ad.save(update_fields=["spec", "updated_at"])


def cap(acc, session, ads, month):
    """Hard stop: an ad at its own monthly budget, or every RaaS ad once the month's total reaches the cap on the Google page."""
    spent = dict(AdMetric.objects.filter(ad_campaign__in=ads, day__gte=month).values("ad_campaign")
                 .annotate(s=Sum("spend_paise")).values_list("ad_campaign", "s"))
    limit = int(acc.settings.get("monthly_budget_inr") or 0) * 100
    live = [a for a in ads if a.status == "live"]
    over = live if limit and sum(spent.values()) >= limit else [
        a for a in live if a.monthly_budget_paise and spent.get(a.id, 0) >= a.monthly_budget_paise]
    token, cid, login = session
    for ad in over:
        gc.ads_mutate(token, cid, [google_ads.status_operation(ad.spec["google"], "PAUSED")], login)
        ad.status = "paused"
        ad.save(update_fields=["status", "updated_at"])
        google_ads.log(ad, "paused", reason="monthly budget used", spent_paise=spent.get(ad.id, 0))
    if over:
        # ponytail: stays paused into next month; the owner starts it again. Auto-restart on the 1st if owners ask.
        notify(acc.tenant_id, admins(acc.tenant_id), kind="ads_capped", title="Ads paused: this month's budget is used up",
               body=", ".join(a.name for a in over) + ". Start them again from Ads when you are ready.")


def sync_reviews(acc, token, quiet=False):
    """Last 50 Google reviews into Review. A new 1 to 3 star review tells the owner (not on the first sync: old reviews)."""
    loc, account = acc.settings.get("gbp_location", ""), acc.settings.get("gbp_account", "")
    if not (loc and account):
        return
    res = gc.list_gbp_reviews(token, f"{account}/locations/{loc.split('/')[-1]}")
    for r in res.get("reviews", []):
        reply = r.get("reviewReply") or {}
        replied = parse_datetime(reply["updateTime"]) if reply.get("updateTime") else None
        row, new = Review.objects.get_or_create(tenant_id=acc.tenant_id, channel_account=acc, external_id=r["name"], defaults={
            "rating": STARS.get(r.get("starRating"), 0), "author_name": r.get("reviewer", {}).get("displayName", ""),
            "body": r.get("comment", ""), "posted_at": parse_datetime(r["createTime"]),
            "reply_body": reply.get("comment", ""), "replied_at": replied})
        if not new and replied and not row.replied_at:  # replied on Google (or from RaaS) since the last sync
            row.reply_body, row.replied_at = reply.get("comment", ""), replied
            row.save(update_fields=["reply_body", "replied_at"])
        if new and not quiet and 0 < row.rating <= 3:
            notify(acc.tenant_id, admins(acc.tenant_id), kind="review_low", title=f"{row.rating}-star review on Google",
                   body=f"{row.author_name or 'A customer'}: {row.body[:200]}", ref_type="review", ref_id=row.id)


@every("marketing.google_posts")
def google_posts(tenant_id, now):
    """Approved posts (status scheduled) with a Google target go on the Business Profile once their time comes. Google down or
    over quota: the next tick tries again. Google refuses (policy, bad text): the target fails and the owner is told."""
    due = list(PostTarget.objects.select_related("post").filter(
        status="pending", channel_account__channel="google_business", post__status="scheduled")
        .filter(Q(post__scheduled_at__lte=now) | Q(post__scheduled_at=None)))
    if not due or not (v4 := gbp_v4()):
        return
    token, parent = v4
    for t in due:
        try:
            res = gc.gbp_create_post(token, parent, t.post.body)
            t.status, t.external_post_id, t.published_at = "published", res.get("name", ""), now
            t.metrics = {**t.metrics, "url": res.get("searchUrl", "")}
        except gc.GoogleApiError as e:
            if e.status == 429 or e.status >= 500:
                log.warning("google post for tenant %s: %s", tenant_id, e)
                continue
            t.status, t.error = "failed", str(e)[:300]
            notify(tenant_id, admins(tenant_id), kind="post_failed", title="Google did not take your post",
                   body=f"{t.post.body[:80]}: {t.error}", ref_type="post", ref_id=t.post_id)
        t.save(update_fields=["status", "external_post_id", "published_at", "metrics", "error"])
        # ponytail: Instagram, Facebook and LinkedIn targets are not published yet, so a post with them stays scheduled.
        if not t.post.targets.filter(status="pending").exists():
            t.post.status = "published" if t.post.targets.filter(status="published").exists() else "failed"
            t.post.save(update_fields=["status", "updated_at"])


CLICK_WINDOW = timedelta(days=90)  # Google takes offline conversions up to 90 days after the click


def conversion_action(acc, session):
    """The UPLOAD_CLICKS conversion action that bookings go to; made once, kept in the Ads account's settings."""
    if not acc.settings.get("conversion_action"):
        token, cid, login = session
        res = gc.ads_mutate(token, cid, [{"conversionActionOperation": {"create": {
            "name": "RaaS: finished bookings", "type": "UPLOAD_CLICKS", "category": "BOOK_APPOINTMENT", "status": "ENABLED"}}}], login)
        acc.settings = {**acc.settings, "conversion_action": res[0]["conversionActionResult"]["resourceName"]}
        acc.save(update_fields=["settings"])
    return acc.settings["conversion_action"].split("/")[-1]


@every("marketing.google_conversions")
def google_conversions(tenant_id, now):
    """Finished bookings (booking.attended) whose contact came from a Google ad click (a website form with a gclid in the
    90 days before) go to Google Ads, so Google learns which clicks became customers. Off unless GOOGLE_SEND_CONVERSIONS."""
    acc = ChannelAccount.objects.filter(channel="google_ads", status="active").first()
    if not (settings.GOOGLE_SEND_CONVERSIONS and acc and (session := ads_session())):
        return
    since = parse_datetime(acc.settings.get("conversions_until") or "") or now - timedelta(days=7)  # first run: last week only
    done = list(TimelineEvent.objects.filter(module="booking", type="attended", contact__isnull=False, occurred_at__gt=since,
                                             occurred_at__lte=now).order_by("occurred_at"))
    if not done:
        return
    events = []
    for e in done:
        form = (TimelineEvent.objects.filter(module="sites", type="form_submitted", contact_id=e.contact_id, payload__utm__has_key="gclid",
                                             occurred_at__gte=e.occurred_at - CLICK_WINDOW, occurred_at__lte=e.occurred_at)
                .order_by("-occurred_at").first())
        if form:  # transactionId lets Google drop a booking sent twice
            events.append({"transactionId": str(e.id), "eventTimestamp": e.occurred_at.isoformat(), "eventSource": "IN_STORE",
                           "adIdentifiers": {"gclid": form.payload["utm"]["gclid"]}})
    token, cid, login = session
    try:
        if events:  # ponytail: one request per tick; split into batches if a business finishes thousands of bookings between ticks
            account = {"accountType": "GOOGLE_ADS", "accountId": cid}
            gc.send_conversions(token, {"operatingAccount": account, "loginAccount": {**account, "accountId": login or cid},
                                        "productDestinationId": conversion_action(acc, session)}, events)
    except gc.GoogleApiError as e:
        if e.status == 429 or e.status >= 500:
            log.warning("google conversions for tenant %s: %s", tenant_id, e)
            return  # the same bookings go next tick
        notify(tenant_id, admins(tenant_id), kind="conversions_failed", title="Google did not take your finished bookings",
               body=f"{len(events)} bookings from ad clicks: {e}")
    acc.settings = {**acc.settings, "conversions_until": done[-1].occurred_at.isoformat()}
    acc.save(update_fields=["settings"])


OUTBOX_BATCH = 200  # ponytail: sequential sends, about 200 per tick per number; parallel sends when bulk lists grow


@every("marketing.whatsapp_outbox")
def whatsapp_outbox(tenant_id, now):
    """Bulk messages on connected WhatsApp numbers: start scheduled ones that are due, send queued messages, close
    finished ones. A scheduled one that can no longer go (template paused, gaps empty) is cancelled with the reason."""
    for c in Campaign.objects.filter(status="scheduled", scheduled_at__lte=now, channel_account__channel="whatsapp").select_related(
            "channel_account__connection", "template", "segment"):
        if not live(c.channel_account):
            continue
        try:
            with transaction.atomic():
                start_campaign(c)
        except ValidationError as e:
            c.status, c.counts = "cancelled", {**c.counts, "error": str(e.detail)}
            c.save(update_fields=["status", "counts", "updated_at"])
    for acc in ChannelAccount.objects.filter(channel="whatsapp", status="active").select_related("connection"):
        if creds := live(acc):
            for m in (Message.objects.filter(conversation__channel_account=acc, direction="out", status="queued", raw__has_key="send")
                      .select_related("conversation__contact", "conversation__channel_account").order_by("created_at")[:OUTBOX_BATCH]):
                deliver(m, creds)
    Campaign.objects.filter(status="sending").exclude(recipients__status="pending").update(status="done", updated_at=now)
