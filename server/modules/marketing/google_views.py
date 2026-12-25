"""Tenant-scoped API endpoints for Google Business Profile Manager & Google Ads API."""

from __future__ import annotations

import urllib.parse

from django.conf import settings
from django.core import signing
from django.http import HttpResponseRedirect
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from core.access import can
from core.events import record
from core.models import Connection
from core.public import public
from core.secrets import seal, unseal
from core.tenancy import set_context

from . import google_client as gc
from . import google_health as health
from . import google_profile as google_profile_module
from .models import ChannelAccount

DEFAULT_AUTOPILOT = {"reviews": True, "posts": True, "ads": True, "profile": True}
ADS_CHOICE = ("ads_customer_id", "ads_customer_name", "ads_login_customer_id")  # ChannelAccount.settings of the picked account
STATE_SALT = "raas-google-oauth"


def _get_google_connection() -> Connection | None:
    return Connection.objects.filter(provider="google", status="active").order_by("-updated_at").first()


def _get_valid_token(conn: Connection) -> tuple[str, dict]:
    secret = unseal(conn.secret_enc)
    fresh, changed = gc.ensure_fresh_secret(secret)
    if changed:
        conn.secret_enc = seal(fresh)
        conn.save(update_fields=["secret_enc", "updated_at"])
    return fresh["access_token"], fresh


def ads_session() -> tuple[str, str, str] | None:
    """(access token, Ads customer id, login customer id) for the Ads account the owner picked; None until picked."""
    acc = ChannelAccount.objects.filter(channel=ChannelAccount.Channel.GOOGLE_ADS, status="active").first()
    conn = _get_google_connection()
    if not (acc and conn and acc.settings.get("ads_customer_id")):
        return None
    return _get_valid_token(conn)[0], acc.settings["ads_customer_id"], acc.settings.get("ads_login_customer_id", "")


def gbp_session() -> tuple[str, str] | None:
    """(access token, location name) for the Business Profile location in use; None until one is saved."""
    acc = ChannelAccount.objects.filter(channel=ChannelAccount.Channel.GOOGLE_BUSINESS, status="active").first()
    conn = _get_google_connection()
    if not (acc and conn and acc.settings.get("gbp_location")):
        return None
    return _get_valid_token(conn)[0], acc.settings["gbp_location"]


def gbp_v4() -> tuple[str, str] | None:
    """(access token, accounts/{a}/locations/{l}): the older v4 name that reviews, posts and photos use."""
    acc = ChannelAccount.objects.filter(channel=ChannelAccount.Channel.GOOGLE_BUSINESS, status="active").first()
    conn = _get_google_connection()
    if not (acc and conn and acc.settings.get("gbp_location") and acc.settings.get("gbp_account")):
        return None
    return _get_valid_token(conn)[0], f"{acc.settings['gbp_account']}/locations/{acc.settings['gbp_location'].split('/')[-1]}"


def _get_or_create_channel(channel: str, external_id: str, display_name: str, conn: Connection) -> ChannelAccount:
    acc, created = ChannelAccount.objects.get_or_create(
        tenant_id=conn.tenant_id,
        channel=channel,
        defaults={
            "external_id": external_id,
            "display_name": display_name[:100],
            "connection": conn,
            "status": "active",
            "settings": {"monthly_budget_inr": 15000, "autopilot": dict(DEFAULT_AUTOPILOT)},
        },
    )
    if not created:
        acc.connection = conn
        acc.status = "active"
        if external_id and acc.external_id.startswith("pending-"):
            acc.external_id = external_id
        acc.save(update_fields=["connection", "status", "external_id"])
    return acc


def _find_location(conn: Connection, secret: dict) -> dict:
    """Look up the Business Profile location and save it on the connection and its channel. Runs at connect, and again on
    every status call until a location is saved, so a failure at connect time (quota, API not approved yet) heals."""
    token = secret["access_token"]
    accounts, locations, account, error = [], [], "", ""
    try:
        accounts = gc.list_gbp_accounts(token)
        # The first account is often the personal one with no locations; the business may sit in a location group.
        # Every account's locations are listed, so a business with several can switch on the Google page.
        # ponytail: one request per account; page through locations when someone has over 100
        for acc in accounts:
            locations += [{**l, "account": acc["name"]} for l in gc.list_gbp_locations(token, acc["name"])]
        account = locations[0]["account"] if locations else ""
        if not locations:
            error = f"No Business Profile found for {secret.get('email') or 'this Google account'}."
    except gc.GoogleApiError as e:
        error = str(e)  # kept and shown on the Google page, so a missing API approval isn't silent

    secret = {
        **secret,
        "gbp_accounts": [{"name": a.get("name"), "accountName": a.get("accountName")} for a in accounts],
        "gbp_locations": [{"name": l.get("name"), "title": l.get("title"), "account": l["account"]} for l in locations],
        "gbp_error": error,
    }
    conn.secret_enc = seal(secret)
    conn.save()

    loc = locations[0] if locations else {}
    title = loc.get("title") or "Google Business"
    gbp_acc = _get_or_create_channel(ChannelAccount.Channel.GOOGLE_BUSINESS, loc.get("name") or f"pending-gbp-{conn.tenant_id}", title, conn)
    if loc:
        gbp_acc.display_name = title[:100]
        gbp_acc.settings = {**gbp_acc.settings, "gbp_account": account, "gbp_location": loc["name"]}
        gbp_acc.save(update_fields=["display_name", "settings"])
    return secret


@api_view(["GET"])
def oauth_start(request):
    missing = gc.missing_google_env()
    if missing:
        return Response(
            {
                "configured": False,
                "missing_env": missing,
                "message": f"Set {', '.join(missing)} in .env to enable Google OAuth.",
            },
            status=400,
        )
    state = signing.dumps(
        {"tenant_id": str(request.user.tenant_id), "user_id": str(request.user.id)},
        salt=STATE_SALT,
    )
    return Response({"configured": True, "auth_url": gc.build_auth_url(state)})


@public("GET")
def oauth_callback(request):
    error = request.query_params.get("error")
    if error:
        return HttpResponseRedirect(f"{settings.GOOGLE_FRONTEND_RETURN_URL}?error={urllib.parse.quote(error)}")

    code = request.query_params.get("code", "")
    state_raw = request.query_params.get("state", "")
    if not code or not state_raw:
        return Response({"detail": "Missing code or state"}, status=400)

    try:
        payload = signing.loads(state_raw, salt=STATE_SALT, max_age=600)
    except signing.BadSignature:
        return Response({"detail": "Invalid or expired OAuth state"}, status=400)

    tenant_id = payload["tenant_id"]
    user_id = payload.get("user_id")
    set_context(tenant_id, user_id)

    tok = gc.exchange_code(code)
    conn = _get_google_connection() or Connection(tenant_id=tenant_id, provider="google", connected_by=user_id)
    conn.external_account_id = tok.get("email") or conn.external_account_id
    conn.status = "active"
    conn.scopes = gc.GOOGLE_SCOPES
    _find_location(conn, tok)  # saves the connection

    # A new connection may be another Google user, so the owner picks the Ads account again (google_ads_accounts).
    ads_acc = _get_or_create_channel(ChannelAccount.Channel.GOOGLE_ADS, f"pending-ads-{tenant_id}", "Google Ads", conn)
    ads_acc.settings = {k: v for k, v in ads_acc.settings.items() if k not in ADS_CHOICE}
    ads_acc.save(update_fields=["settings"])

    return HttpResponseRedirect(f"{settings.GOOGLE_FRONTEND_RETURN_URL}?connected=1")


@api_view(["GET"])
def google_status(request):
    missing = gc.missing_google_env()
    conn = _get_google_connection()
    gbp_acc = ChannelAccount.objects.filter(channel=ChannelAccount.Channel.GOOGLE_BUSINESS, status="active").first()
    ads_acc = ChannelAccount.objects.filter(channel=ChannelAccount.Channel.GOOGLE_ADS, status="active").first()

    if not conn:
        return Response({
            "configured": len(missing) == 0,
            "missing_env": missing,
            "connected": False,
            "email": "",
            "gbp_accounts": [],
            "gbp_locations": [],
            "selected_gbp_location": "",
            "selected_ads_customer_id": "",
            "selected_ads_customer_name": "",
            "monthly_budget_inr": 15000,
            "autopilot": dict(DEFAULT_AUTOPILOT),
        })

    secret = unseal(conn.secret_enc)
    gbp_settings = gbp_acc.settings if gbp_acc else {}
    if not gbp_settings.get("gbp_location"):  # not found at connect time: ask Google again
        # ponytail: asks Google on every status call while no location is saved; remember the miss if that gets costly
        try:
            secret = _find_location(conn, _get_valid_token(conn)[1])
        except gc.GoogleApiError as e:
            secret["gbp_error"] = f"Disconnect and connect Google again. {e}"
        gbp_acc = ChannelAccount.objects.filter(channel=ChannelAccount.Channel.GOOGLE_BUSINESS, status="active").first()
        gbp_settings = gbp_acc.settings if gbp_acc else {}
    ads_settings = ads_acc.settings if ads_acc else {}
    return Response({
        "configured": len(missing) == 0,
        "missing_env": missing,
        "connected": True,
        "email": secret.get("email", conn.external_account_id),
        "gbp_accounts": secret.get("gbp_accounts", []),
        "gbp_locations": secret.get("gbp_locations", []),
        "gbp_error": secret.get("gbp_error", ""),
        "selected_gbp_location": gbp_settings.get("gbp_location", ""),
        "selected_gbp_account": gbp_settings.get("gbp_account", ""),
        "selected_ads_customer_id": ads_settings.get("ads_customer_id", ""),
        "selected_ads_customer_name": ads_settings.get("ads_customer_name", ""),
        "monthly_budget_inr": ads_settings.get("monthly_budget_inr", gbp_settings.get("monthly_budget_inr", 15000)),
        "autopilot": {**DEFAULT_AUTOPILOT, **gbp_settings.get("autopilot", {})},
    })


@api_view(["GET"])
def google_ads_accounts(request):
    """Asked live, so an account or API access added after connecting shows up without connecting again."""
    conn = _get_google_connection()
    if not conn:
        raise serializers.ValidationError("Connect a Google account first.")
    try:
        return Response({"accounts": gc.list_ads_accounts(_get_valid_token(conn)[0]), "error": ""})
    except gc.GoogleApiError as e:
        return Response({"accounts": [], "error": str(e)})


@api_view(["POST"])
def google_config(request):
    conn = _get_google_connection()
    if not conn:
        raise serializers.ValidationError("Connect a Google account first.")

    gbp_acc = _get_or_create_channel(ChannelAccount.Channel.GOOGLE_BUSINESS, f"pending-gbp-{request.user.tenant_id}", "Google Business", conn)
    ads_acc = _get_or_create_channel(ChannelAccount.Channel.GOOGLE_ADS, f"pending-ads-{request.user.tenant_id}", "Google Ads", conn)

    data = request.data or {}
    gbp_settings = dict(gbp_acc.settings)
    ads_settings = dict(ads_acc.settings)

    if data.get("selected_gbp_location"):  # one of the locations found at connect; its account comes with it
        found = unseal(conn.secret_enc).get("gbp_locations", [])
        loc = next((l for l in found if l.get("name") == str(data["selected_gbp_location"])), None)
        if loc is None:
            raise serializers.ValidationError("This Google account has no such Business Profile location.")
        gbp_settings |= {"gbp_location": loc["name"], "gbp_account": loc.get("account") or gbp_settings.get("gbp_account", ""),
                         "review_uri": ""}  # the new location's link is read again when needed
        gbp_acc.display_name = (loc.get("title") or gbp_acc.display_name)[:100]
    if "selected_ads_customer_id" in data:
        ads_settings = {k: v for k, v in ads_settings.items() if k not in ADS_CHOICE}
        wanted = str(data["selected_ads_customer_id"])
        if wanted:
            try:
                accounts = gc.list_ads_accounts(_get_valid_token(conn)[0])
            except gc.GoogleApiError as e:
                raise serializers.ValidationError(str(e)) from e
            chosen = next((a for a in accounts if a["id"] == wanted), None)
            if chosen is None:
                raise serializers.ValidationError("This Google account can't open that Ads account.")
            ads_settings |= dict(zip(ADS_CHOICE, (chosen["id"], chosen["name"], chosen["login_id"]), strict=True))
    if "monthly_budget_inr" in data:
        budget = max(0, int(data["monthly_budget_inr"]))
        gbp_settings["monthly_budget_inr"] = budget
        ads_settings["monthly_budget_inr"] = budget
    if "autopilot" in data and isinstance(data["autopilot"], dict):
        merged = {**DEFAULT_AUTOPILOT, **gbp_settings.get("autopilot", {}), **{k: bool(v) for k, v in data["autopilot"].items() if k in DEFAULT_AUTOPILOT}}
        gbp_settings["autopilot"] = merged
        ads_settings["autopilot"] = merged

    gbp_acc.settings = gbp_settings
    gbp_acc.save(update_fields=["settings", "display_name"])
    ads_acc.settings = ads_settings
    ads_acc.save(update_fields=["settings"])

    return Response({"ok": True, "monthly_budget_inr": ads_settings.get("monthly_budget_inr", 15000), "autopilot": gbp_settings.get("autopilot", DEFAULT_AUTOPILOT)})


@api_view(["GET"])
def google_analytics(request):
    days = min(90, max(1, int(request.query_params.get("days", 30))))
    conn = _get_google_connection()
    if not conn:
        return Response({"source": "disconnected", "days": days})

    try:
        token, secret = _get_valid_token(conn)
    except gc.GoogleApiError as e:
        return Response({"source": "live", "days": days, "errors": [f"Disconnect and connect Google again. {e}"]})
    gbp_acc = ChannelAccount.objects.filter(channel=ChannelAccount.Channel.GOOGLE_BUSINESS, status="active").first()
    ads_acc = ChannelAccount.objects.filter(channel=ChannelAccount.Channel.GOOGLE_ADS, status="active").first()
    gbp_settings = gbp_acc.settings if gbp_acc else {}
    ads_settings = ads_acc.settings if ads_acc else {}

    loc_name = gbp_settings.get("gbp_location", "")
    acc_name = gbp_settings.get("gbp_account", "")
    ads_cid = ads_settings.get("ads_customer_id", "")

    gbp_perf = None
    profile = None
    reviews = []
    rev_resp = {}
    ads_summary = None
    errors = []

    if not loc_name:
        errors.append(f"Business Profile: {secret.get('gbp_error') or 'no location picked.'}")
    if loc_name:
        try:
            profile = gc.get_gbp_profile(token, loc_name)
        except gc.GoogleApiError as e:
            errors.append(f"Business Profile details: {e}")
        try:
            gbp_perf = gc.fetch_gbp_performance(token, loc_name, days=days)
        except gc.GoogleApiError as e:
            errors.append(f"GBP performance: {e}")

    if acc_name and loc_name:
        try:
            loc_id = loc_name.split("/")[-1]
            rev_resp = gc.list_gbp_reviews(token, f"{acc_name}/locations/{loc_id}")
            reviews = [
                {
                    "name": r.get("name", ""),
                    "reviewer": r.get("reviewer", {}).get("displayName", "Customer"),
                    "rating": r.get("starRating", "FIVE"),
                    "comment": r.get("comment", ""),
                    "reply": r.get("reviewReply", {}).get("comment", ""),
                    "create_time": r.get("createTime", ""),
                }
                for r in rev_resp.get("reviews", [])
            ]
        except gc.GoogleApiError as e:
            errors.append(f"GBP reviews: {e}")

    if ads_cid:
        try:
            ads_summary = gc.fetch_ads_summary(token, ads_cid, ads_settings.get("ads_login_customer_id", ""), days=days)
        except gc.GoogleApiError as e:
            errors.append(f"Google Ads: {e}")

    return Response({
        "source": "live",
        "email": secret.get("email", conn.external_account_id),
        "days": days,
        "gbp_performance": gbp_perf,
        "profile": profile,
        "reviews": reviews,
        "review_count": rev_resp.get("totalReviewCount", 0),  # Google sends {} when there are none
        "average_rating": rev_resp.get("averageRating"),
        "ads_summary": ads_summary,
        "errors": errors,
    })


@api_view(["POST"])
def google_reply_review(request):
    conn = _get_google_connection()
    if not conn:
        raise serializers.ValidationError("Connect a Google account first.")
    review_name = str(request.data.get("review_name", "")).strip()
    comment = str(request.data.get("comment", "")).strip()
    if not review_name or not comment:
        raise serializers.ValidationError({"detail": "review_name and comment are required."})
    token, _ = _get_valid_token(conn)
    res = gc.reply_gbp_review(token, review_name, comment)
    return Response({"ok": True, "reply": res})


@api_view(["POST"])
def google_disconnect(request):
    Connection.objects.filter(provider="google", status="active").update(status="revoked")
    ChannelAccount.objects.filter(channel__in=[ChannelAccount.Channel.GOOGLE_BUSINESS, ChannelAccount.Channel.GOOGLE_ADS]).update(status="disconnected")
    return Response({"ok": True})


@api_view(["GET", "PATCH"])
def google_profile(request):
    """GET: the profile's editable fields, verification, edits Google made, booking link. PATCH: any of those fields;
    public on Google at once (Google may hold an edit for review)."""
    verb = "edit" if request.method == "PATCH" else "view"
    if not can(request.user, f"marketing.channel.{verb}"):
        raise PermissionDenied(f"Needs permission marketing.channel.{verb}")
    if not (gbp := gbp_session()):
        raise serializers.ValidationError({"google": "Pick your Business Profile location first."})
    token, name = gbp
    try:
        if request.method == "PATCH":
            if changed := google_profile_module.save(token, name, request.data or {}):
                record(tenant_id=request.user.tenant_id, module="marketing", type="profile_changed", actor_user_id=request.user.id,
                       payload={"location": name, "fields": changed})
        return Response(google_profile_module.read(token, name))
    except gc.GoogleApiError as e:
        raise serializers.ValidationError({"google": str(e)}) from e


PHOTO_KINDS = {"COVER", "PROFILE", "EXTERIOR", "INTERIOR", "PRODUCT", "AT_WORK", "FOOD_AND_DRINK", "MENU", "TEAMS", "ADDITIONAL"}


@api_view(["GET", "POST", "DELETE"])
def google_photos(request):
    """GET: the profile's photos. POST {url, category}: Google copies the photo from a public https link. DELETE ?name=: removes
    one. Public on Google at once."""
    verb = "view" if request.method == "GET" else "edit"
    if not can(request.user, f"marketing.channel.{verb}"):
        raise PermissionDenied(f"Needs permission marketing.channel.{verb}")
    if not (v4 := gbp_v4()):
        raise serializers.ValidationError({"google": "Pick your Business Profile location first."})
    token, parent = v4
    try:
        if request.method == "POST":
            url, kind = str(request.data.get("url", "")).strip(), request.data.get("category", "ADDITIONAL")
            if not url.startswith("https://"):
                raise serializers.ValidationError({"url": "Give a public https link to the photo."})
            if kind not in PHOTO_KINDS:
                raise serializers.ValidationError({"category": "Pick what the photo shows."})
            gc.gbp_add_photo(token, parent, url, kind)
            record(tenant_id=request.user.tenant_id, module="marketing", type="photo_added", actor_user_id=request.user.id,
                   payload={"url": url, "category": kind})
        elif request.method == "DELETE":
            name = request.query_params.get("name", "")
            if not name.startswith(f"{parent}/media/"):
                raise serializers.ValidationError({"name": "That photo is not on this profile."})
            gc.gbp_delete_photo(token, name)
            record(tenant_id=request.user.tenant_id, module="marketing", type="photo_removed", actor_user_id=request.user.id,
                   payload={"name": name})
        return Response({"photos": [{"name": m["name"], "url": m.get("googleUrl", ""), "thumb": m.get("thumbnailUrl", ""),
                                     "category": m.get("locationAssociation", {}).get("category", ""), "at": m.get("createTime", "")}
                                    for m in gc.gbp_photos(token, parent) if m.get("mediaFormat") == "PHOTO"]})
    except gc.GoogleApiError as e:
        raise serializers.ValidationError({"google": str(e)}) from e


@api_view(["GET", "POST"])
def google_health(request):
    """GET: billing, the profile's verification, the call and location extras on ads. POST {add: "call", phone} or
    {add: "location"}: adds that extra to every ad of the account, live on Google (needs marketing.ad.edit)."""
    if not can(request.user, "marketing.channel.view"):
        raise PermissionDenied("Needs permission marketing.channel.view")
    ads, gbp = ads_session(), gbp_session()
    try:
        if request.method == "POST":
            if not can(request.user, "marketing.ad.edit"):
                raise PermissionDenied("Needs permission marketing.ad.edit")
            add = request.data.get("add")
            if not ads:
                raise serializers.ValidationError({"google": "Pick your Google Ads account first."})
            if add == "call":
                gc.ads_mutate(ads[0], ads[1], health.call_operations(ads[1], request.data.get("phone", "")), ads[2])
            elif add == "location":
                if not gbp:
                    raise serializers.ValidationError({"google": "Pick your Business Profile location first."})
                conn = _get_google_connection()
                title = ChannelAccount.objects.get(channel=ChannelAccount.Channel.GOOGLE_BUSINESS, status="active").display_name
                health.add_location(ads, gbp[0], gbp[1], unseal(conn.secret_enc).get("email", conn.external_account_id), title)
            else:
                raise serializers.ValidationError({"add": "call or location"})
            record(tenant_id=request.user.tenant_id, module="marketing", type="ad_extra_added", actor_user_id=request.user.id,
                   payload={"add": add})
        return Response(health.read(ads, gbp))
    except gc.GoogleApiError as e:
        raise serializers.ValidationError({"google": str(e)}) from e
