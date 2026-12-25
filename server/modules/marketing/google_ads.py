"""Ads RaaS wrote, run on the owner's own Google Ads account. Spends real money: callers ask the owner first.
Docs (checked 2026-12-24) are listed in docs/DECISIONS.md, "Google: run Ads and Business Profile from RaaS"."""

from datetime import timedelta

from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core.events import record
from core.models import Tenant, TimelineEvent, User

from . import google_client as gc
from .google_views import ads_session, gbp_session

MONTH_DAYS_X10 = 304  # Google spends a daily budget over 30.4 days a month


def daily_micros(monthly_paise):
    """Monthly rupees as Google's daily amount_micros (1 paisa = 10,000 micros, so always a whole paisa)."""
    return monthly_paise * 10 // MONTH_DAYS_X10 * 10_000


def utm(ad):
    """Added to every click, so a form filled on the landing page says which RaaS ad brought it."""
    return f"utm_source=google&utm_medium=cpc&utm_campaign=raas-{str(ad.id)[:8]}"


def _address(ad):
    """Where the radius is drawn from: the Business Profile address, else the business's city."""
    gbp = gbp_session()
    address = gc.gbp_address(*gbp) if gbp else {}
    if not address.get("cityName") and not address.get("postalCode"):
        city = Tenant.objects.get(id=ad.tenant_id).city
        address = {"cityName": city, "countryCode": "IN"} if city else {}
    if not address:
        raise ValidationError({"google": "Add your address on Google (or your city in Settings) so the ad knows where to show."})
    return {"countryCode": "IN", **address}


def check_ready(ad):
    """What Google will refuse, said before anything is sent. Limits: 3 to 15 headlines of 30 letters, 2 to 4 descriptions of 90."""
    s = ad.spec
    problems = []
    if not ad.final_url:
        problems.append("Add the page the ad opens (your website).")
    if len([h for h in s.get("headlines", []) if 0 < len(h) <= 30]) < 3:
        problems.append("Write at least 3 headlines of up to 30 letters.")
    if len([d for d in s.get("descriptions", []) if 0 < len(d) <= 90]) < 2:
        problems.append("Write at least 2 descriptions of up to 90 letters.")
    if not s.get("keywords"):
        problems.append("Add at least one search word.")
    if problems:
        raise ValidationError({"google": " ".join(problems)})


def create_operations(ad, customer_id, address):
    """One GoogleAdsService.Mutate: budget, Search campaign, radius, ad group, responsive search ad, keywords.
    Campaign names are unique per account, so the RaaS ad id goes in the name."""
    c = f"customers/{customer_id}"
    budget, campaign, group = f"{c}/campaignBudgets/-1", f"{c}/campaigns/-2", f"{c}/adGroups/-3"
    name = f"RaaS · {ad.name} · {str(ad.id)[:8]}"[:250]
    s = ad.spec
    return [
        {"campaignBudgetOperation": {"create": {"resourceName": budget, "name": name, "amountMicros": daily_micros(ad.monthly_budget_paise),
                                                "deliveryMethod": "STANDARD", "explicitlyShared": False}}},
        {"campaignOperation": {"create": {
            "resourceName": campaign, "name": name, "status": "ENABLED", "advertisingChannelType": "SEARCH", "campaignBudget": budget,
            "networkSettings": {"targetGoogleSearch": True, "targetSearchNetwork": True, "targetContentNetwork": False,
                                "targetPartnerSearchNetwork": False},
            "maximizeConversions": {}, "finalUrlSuffix": utm(ad),
            "containsEuPoliticalAdvertising": "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING"}}},
        {"campaignCriterionOperation": {"create": {"campaign": campaign, "proximity": {
            "address": address, "radius": ad.radius_km or 5, "radiusUnits": "KILOMETERS"}}}},
        {"adGroupOperation": {"create": {"resourceName": group, "name": name, "campaign": campaign, "status": "ENABLED",
                                         "type": "SEARCH_STANDARD"}}},
        {"adGroupAdOperation": {"create": {"adGroup": group, "status": "ENABLED", "ad": {
            "finalUrls": [ad.final_url], "responsiveSearchAd": {
                "headlines": [{"text": h} for h in s["headlines"] if 0 < len(h) <= 30][:15],
                "descriptions": [{"text": d} for d in s["descriptions"] if 0 < len(d) <= 90][:4]}}}}},
        *({"adGroupCriterionOperation": {"create": {"adGroup": group, "status": "ENABLED",
                                                    "keyword": {"text": k[:80], "matchType": "PHRASE"}}}} for k in s["keywords"][:50]),
    ]


def _google(call):
    try:
        return call()
    except gc.GoogleApiError as e:
        raise ValidationError({"google": str(e)}) from e


def log(ad, change, *, user_id=None, by="", **extra):
    """Change history: who changed what (a person, or "autopilot"). Shown on the Ads page."""
    record(tenant_id=ad.tenant_id, module="marketing", type="ad_changed", actor_user_id=user_id,
           payload={"ad_id": str(ad.id), "name": ad.name, "change": change, "by": by or ("person" if user_id else "autopilot"),
                    "on_google": bool(ad.external_id), **extra})


def go_live(ad, session):
    """Create the ad on Google the first time; after that turn it back on with the budget picked now."""
    token, cid, login = session
    g = ad.spec.get("google") or {}
    if not g:
        check_ready(ad)
        res = _google(lambda: gc.ads_mutate(token, cid, create_operations(ad, cid, _address(ad)), login))
        pick = lambda key: next((r[key]["resourceName"] for r in res if key in r), "")
        g = {"budget": pick("campaignBudgetResult"), "campaign": pick("campaignResult"), "ad_group": pick("adGroupResult"),
             "ad": pick("adGroupAdResult")}
        ad.spec = {**ad.spec, "google": g}
        ad.external_id = g["campaign"]
        return
    _google(lambda: gc.ads_mutate(token, cid, [budget_operation(g, ad.monthly_budget_paise), status_operation(g, "ENABLED")], login))


def status_operation(g, status):
    return {"campaignOperation": {"update": {"resourceName": g["campaign"], "status": status}, "updateMask": "status"}}


def budget_operation(g, monthly_paise):
    return {"campaignBudgetOperation": {"update": {"resourceName": g["budget"], "amountMicros": daily_micros(monthly_paise)},
                                        "updateMask": "amountMicros"}}


def pause(ad, session):
    if g := ad.spec.get("google"):
        token, cid, login = session
        _google(lambda: gc.ads_mutate(token, cid, [status_operation(g, "PAUSED")], login))


def set_budget(ad, session):
    if g := ad.spec.get("google"):
        token, cid, login = session
        _google(lambda: gc.ads_mutate(token, cid, [budget_operation(g, ad.monthly_budget_paise)], login))


def session_for(ad):
    """The Google Ads session when this ad runs on Google; None for Instagram and for Google before an account is picked."""
    return ads_session() if ad.channel_account.channel == "google_ads" else None


def history(ad, session):
    """RaaS's own changes (who: a person or autopilot), then what was changed on Google outside RaaS in the last 29 days
    (Google keeps 30). Changes Google lists as made through the API are RaaS's own, so they are left out there."""
    events = list(TimelineEvent.objects.filter(module="marketing", type="ad_changed", payload__ad_id=str(ad.id)).order_by("-occurred_at")[:50])
    names = dict(User.objects.filter(id__in={e.actor_user_id for e in events if e.actor_user_id}).values_list("id", "name"))
    rows = [{"at": e.occurred_at, "change": e.payload.get("change", ""), "where": "raas",
             "by": "Autopilot" if e.payload.get("by") == "autopilot" else names.get(e.actor_user_id) or "Your team",
             "detail": e.payload.get("reason", "")} for e in events]
    g, error = ad.spec.get("google"), ""
    if g and session:
        token, cid, login = session
        today = timezone.localdate()
        try:
            found = gc.query_ads_gaql(token, cid, f"""
                SELECT change_event.change_date_time, change_event.user_email, change_event.client_type,
                       change_event.change_resource_type, change_event.resource_change_operation, change_event.changed_fields
                FROM change_event
                WHERE change_event.campaign = '{g["campaign"]}' AND change_event.change_date_time >= '{today - timedelta(days=29)}'
                  AND change_event.change_date_time <= '{today + timedelta(days=1)}'
                ORDER BY change_event.change_date_time DESC LIMIT 50""", login)
        except gc.GoogleApiError as e:
            found, error = [], str(e)
        rows += [{"at": c.get("changeDateTime", "").replace(" ", "T"), "where": "google", "by": c.get("userEmail") or c.get("clientType", "Google"),
                  "change": f'{c.get("resourceChangeOperation", "").lower()} {c.get("changeResourceType", "").lower().replace("_", " ")}'.strip(),
                  "detail": c.get("changedFields", "")}
                 for c in (r.get("changeEvent", {}) for r in found) if c.get("clientType") != "GOOGLE_ADS_API"]
    return {"changes": rows, "error": error}


# --- Ad controls on the Ads panel: keywords, blocked searches, the searches that showed the ad, bidding, schedule ---

MATCH = ("EXACT", "PHRASE", "BROAD")
DAYS = ("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY")
BIDDING = ("maximize_conversions", "target_cpa", "manual_cpc")


def controls(ad, session):
    """What Google has for this ad now. Four GAQL reads, so it is asked when the panel opens, not synced."""
    token, cid, login = session
    g = ad.spec["google"]
    camp = g["campaign"].split("/")[-1]
    q = lambda s: gc.query_ads_gaql(token, cid, s, login)
    keywords = [{"resource": r["adGroupCriterion"]["resourceName"], "text": r["adGroupCriterion"]["keyword"]["text"],
                 "match": r["adGroupCriterion"]["keyword"]["matchType"], "status": r["adGroupCriterion"]["status"]}
                for r in q(f"""SELECT ad_group_criterion.resource_name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type,
                               ad_group_criterion.status FROM ad_group_criterion WHERE campaign.id = {camp}
                               AND ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE
                               AND ad_group_criterion.status != 'REMOVED'""")]
    blocked, schedule = [], []
    for r in q(f"""SELECT campaign_criterion.resource_name, campaign_criterion.type, campaign_criterion.keyword.text,
                   campaign_criterion.keyword.match_type, campaign_criterion.ad_schedule.day_of_week,
                   campaign_criterion.ad_schedule.start_hour, campaign_criterion.ad_schedule.end_hour
                   FROM campaign_criterion WHERE campaign.id = {camp} AND campaign_criterion.type IN ('KEYWORD', 'AD_SCHEDULE')"""):
        c = r["campaignCriterion"]
        if c["type"] == "KEYWORD":
            blocked.append({"resource": c["resourceName"], "text": c["keyword"]["text"], "match": c["keyword"]["matchType"]})
        else:
            s = c["adSchedule"]
            schedule.append({"resource": c["resourceName"], "day": s["dayOfWeek"], "from": s.get("startHour", 0), "to": s.get("endHour", 24)})
    b = (q(f"""SELECT campaign.bidding_strategy_type, campaign.maximize_conversions.target_cpa_micros, ad_group.cpc_bid_micros
               FROM ad_group WHERE ad_group.resource_name = '{g["ad_group"]}'""") or [{}])[0]
    target = int(b.get("campaign", {}).get("maximizeConversions", {}).get("targetCpaMicros") or 0)
    kind = b.get("campaign", {}).get("biddingStrategyType", "")
    searches = [{"text": r["searchTermView"]["searchTerm"], "status": r["searchTermView"].get("status", ""),
                 "clicks": int(r["metrics"].get("clicks") or 0), "spend_paise": int(r["metrics"].get("costMicros") or 0) // 10_000,
                 "conversions": round(float(r["metrics"].get("conversions") or 0))}
                for r in q(f"""SELECT search_term_view.search_term, search_term_view.status, metrics.clicks, metrics.cost_micros,
                               metrics.conversions FROM search_term_view WHERE campaign.id = {camp}
                               AND segments.date DURING LAST_30_DAYS ORDER BY metrics.cost_micros DESC LIMIT 50""")]
    return {"keywords": keywords, "blocked": blocked, "schedule": schedule, "searches": searches, "bidding": {
        "strategy": "manual_cpc" if kind == "MANUAL_CPC" else "target_cpa" if target else "maximize_conversions" if kind else kind.lower(),
        "target_cpa_paise": target // 10_000, "max_cpc_paise": int(b.get("adGroup", {}).get("cpcBidMicros") or 0) // 10_000}}


def _mine(resource, ad, kind):
    """Only criteria of this ad's own campaign or ad group may be changed (the account may hold other campaigns)."""
    g = ad.spec["google"]
    parent = g["ad_group"] if kind == "adGroupCriteria" else g["campaign"]
    cid, pid = parent.split("/")[1], parent.split("/")[-1]
    if not str(resource).startswith(f"customers/{cid}/{kind}/{pid}~"):
        raise ValidationError({"resource": "Not part of this ad"})
    return resource


def _text(v):
    v = str(v or "").strip().lower()
    if not 0 < len(v) <= 80:
        raise ValidationError({"text": "1 to 80 letters"})
    return v


def change_operations(ad, body, schedule_now=()):
    """One change from the panel as mutate operations. Returns (what changed, operations)."""
    g = ad.spec["google"]
    camp, group = g["campaign"], g["ad_group"]
    match = body.get("match", "PHRASE")
    if match not in MATCH:
        raise ValidationError({"match": f"One of {', '.join(MATCH)}"})
    if "add_keyword" in body:
        return "keyword added", [{"adGroupCriterionOperation": {"create": {"adGroup": group, "status": "ENABLED",
                                                                        "keyword": {"text": _text(body["add_keyword"]), "matchType": match}}}}]
    if "keyword_status" in body:
        status = body["keyword_status"]
        if status not in ("ENABLED", "PAUSED"):
            raise ValidationError({"keyword_status": "ENABLED or PAUSED"})
        return f"keyword {status.lower()}", [{"adGroupCriterionOperation": {"update": {
            "resourceName": _mine(body.get("resource"), ad, "adGroupCriteria"), "status": status}, "updateMask": "status"}}]
    if "remove_keyword" in body:
        return "keyword removed", [{"adGroupCriterionOperation": {"remove": _mine(body["remove_keyword"], ad, "adGroupCriteria")}}]
    if "block" in body:  # a search that wasted money: never show the ad for it again
        return "search blocked", [{"campaignCriterionOperation": {"create": {"campaign": camp, "negative": True,
                                                                           "keyword": {"text": _text(body["block"]), "matchType": body.get("match", "EXACT")}}}}]
    if "unblock" in body:
        return "search unblocked", [{"campaignCriterionOperation": {"remove": _mine(body["unblock"], ad, "campaignCriteria")}}]
    if "bidding" in body:
        kind = body["bidding"]
        paise = lambda k: max(0, int(body.get(k) or 0))
        if kind == "manual_cpc":
            if not paise("max_cpc_paise"):
                raise ValidationError({"max_cpc_paise": "Say the most to pay for one click"})
            return "bidding: manual cpc", [
                {"campaignOperation": {"update": {"resourceName": camp, "manualCpc": {"enhancedCpcEnabled": False}},
                                       "updateMask": "manualCpc.enhancedCpcEnabled"}},
                {"adGroupOperation": {"update": {"resourceName": group, "cpcBidMicros": paise("max_cpc_paise") * 10_000}, "updateMask": "cpcBidMicros"}}]
        if kind not in BIDDING:
            raise ValidationError({"bidding": f"One of {', '.join(BIDDING)}"})
        if kind == "target_cpa" and not paise("target_cpa_paise"):
            raise ValidationError({"target_cpa_paise": "Say what one enquiry may cost"})
        target = paise("target_cpa_paise") * 10_000 if kind == "target_cpa" else 0  # ponytail: 0 = no target; to verify live
        return f"bidding: {kind.replace('_', ' ')}", [{"campaignOperation": {"update": {
            "resourceName": camp, "maximizeConversions": {"targetCpaMicros": target}}, "updateMask": "maximizeConversions.targetCpaMicros"}}]
    if "schedule" in body:  # {days: [...], from: 9, to: 18}; no days = all day, every day
        s = body["schedule"] or {}
        days, start, end = s.get("days") or [], int(s.get("from", 0)), int(s.get("to", 24))
        if set(days) - set(DAYS) or not 0 <= start < end <= 24:
            raise ValidationError({"schedule": "Days MONDAY to SUNDAY, hours 0 to 24, start before end"})
        return "days and hours", [
            *({"campaignCriterionOperation": {"remove": _mine(r, ad, "campaignCriteria")}} for r in schedule_now),
            *({"campaignCriterionOperation": {"create": {"campaign": camp, "adSchedule": {
                "dayOfWeek": d, "startHour": start, "startMinute": "ZERO", "endHour": end, "endMinute": "ZERO"}}}} for d in days)]
    raise ValidationError({"detail": "Nothing to change"})


def change(ad, session, body, user_id):
    if not ad.spec.get("google"):
        raise ValidationError({"google": "Start the ad on Google first."})
    token, cid, login = session
    now = [s["resource"] for s in controls(ad, session)["schedule"]] if "schedule" in body else ()
    what, ops = change_operations(ad, body, now)
    _google(lambda: gc.ads_mutate(token, cid, ops, login))
    log(ad, what, user_id=user_id, detail=str(next((body[k] for k in body if k not in ("match", "resource")), "")))
