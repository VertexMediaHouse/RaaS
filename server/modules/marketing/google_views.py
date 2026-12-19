"""Tenant-scoped API endpoints for Google Business Profile Manager & Google Ads API."""

from __future__ import annotations

import urllib.parse

from django.conf import settings
from django.core import signing
from django.http import HttpResponseRedirect
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.response import Response

from core.models import Connection
from core.public import public
from core.secrets import seal, unseal
from core.tenancy import set_context

from . import google_client as gc
from .models import ChannelAccount

DEFAULT_AUTOPILOT = {"reviews": True, "posts": True, "ads": True, "profile": True}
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


def _get_or_create_channel(channel: str, external_id: str, display_name: str, conn: Connection) -> ChannelAccount:
    acc, created = ChannelAccount.objects.get_or_create(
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
    access_token = tok["access_token"]

    gbp_accounts = []
    gbp_locations = []
    try:
        gbp_accounts = gc.list_gbp_accounts(access_token)
        if gbp_accounts:
            gbp_locations = gc.list_gbp_locations(access_token, gbp_accounts[0]["name"])
    except gc.GoogleApiError:
        pass

    ads_customers = []
    try:
        ads_customers = gc.list_ads_customers(access_token)
    except gc.GoogleApiError:
        pass

    tok["gbp_accounts"] = [{"name": a.get("name"), "accountName": a.get("accountName")} for a in gbp_accounts]
    tok["gbp_locations"] = [{"name": l.get("name"), "title": l.get("title")} for l in gbp_locations]
    tok["ads_customers"] = ads_customers

    conn = _get_google_connection()
    if conn is None:
        conn = Connection(
            provider="google",
            external_account_id=tok.get("email", ""),
            status="active",
            scopes=gc.GOOGLE_SCOPES,
            secret_enc=seal(tok),
            connected_by=user_id,
        )
        conn.save()
    else:
        conn.external_account_id = tok.get("email", conn.external_account_id)
        conn.status = "active"
        conn.scopes = gc.GOOGLE_SCOPES
        conn.secret_enc = seal(tok)
        conn.save()

    first_loc = gbp_locations[0]["name"] if gbp_locations else f"pending-gbp-{tenant_id}"
    first_loc_title = gbp_locations[0].get("title", "Google Business") if gbp_locations else "Google Business"
    gbp_acc = _get_or_create_channel(ChannelAccount.Channel.GOOGLE_BUSINESS, first_loc, first_loc_title, conn)
    if gbp_accounts and gbp_locations:
        gbp_acc.settings = {
            **gbp_acc.settings,
            "gbp_account": gbp_accounts[0]["name"],
            "gbp_location": gbp_locations[0]["name"],
        }
        gbp_acc.save(update_fields=["settings"])

    first_ads = ads_customers[0] if ads_customers else f"pending-ads-{tenant_id}"
    ads_acc = _get_or_create_channel(ChannelAccount.Channel.GOOGLE_ADS, first_ads, f"Google Ads {first_ads}", conn)
    if ads_customers:
        ads_acc.settings = {**ads_acc.settings, "ads_customer_id": ads_customers[0]}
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
            "ads_customers": [],
            "selected_ads_customer_id": "",
            "monthly_budget_inr": 15000,
            "autopilot": dict(DEFAULT_AUTOPILOT),
        })

    secret = unseal(conn.secret_enc)
    gbp_settings = gbp_acc.settings if gbp_acc else {}
    ads_settings = ads_acc.settings if ads_acc else {}
    return Response({
        "configured": len(missing) == 0,
        "missing_env": missing,
        "connected": True,
        "email": secret.get("email", conn.external_account_id),
        "gbp_accounts": secret.get("gbp_accounts", []),
        "gbp_locations": secret.get("gbp_locations", []),
        "selected_gbp_location": gbp_settings.get("gbp_location", ""),
        "selected_gbp_account": gbp_settings.get("gbp_account", ""),
        "ads_customers": secret.get("ads_customers", []),
        "selected_ads_customer_id": ads_settings.get("ads_customer_id", ""),
        "monthly_budget_inr": ads_settings.get("monthly_budget_inr", gbp_settings.get("monthly_budget_inr", 15000)),
        "autopilot": {**DEFAULT_AUTOPILOT, **gbp_settings.get("autopilot", {})},
    })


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

    if "selected_gbp_location" in data:
        gbp_settings["gbp_location"] = str(data["selected_gbp_location"])
    if "selected_gbp_account" in data:
        gbp_settings["gbp_account"] = str(data["selected_gbp_account"])
    if "selected_ads_customer_id" in data:
        ads_settings["ads_customer_id"] = str(data["selected_ads_customer_id"])
    if "monthly_budget_inr" in data:
        budget = max(0, int(data["monthly_budget_inr"]))
        gbp_settings["monthly_budget_inr"] = budget
        ads_settings["monthly_budget_inr"] = budget
    if "autopilot" in data and isinstance(data["autopilot"], dict):
        merged = {**DEFAULT_AUTOPILOT, **gbp_settings.get("autopilot", {}), **{k: bool(v) for k, v in data["autopilot"].items() if k in DEFAULT_AUTOPILOT}}
        gbp_settings["autopilot"] = merged
        ads_settings["autopilot"] = merged

    gbp_acc.settings = gbp_settings
    gbp_acc.save(update_fields=["settings"])
    ads_acc.settings = ads_settings
    ads_acc.save(update_fields=["settings"])

    return Response({"ok": True, "monthly_budget_inr": ads_settings.get("monthly_budget_inr", 15000), "autopilot": gbp_settings.get("autopilot", DEFAULT_AUTOPILOT)})


@api_view(["GET"])
def google_analytics(request):
    days = min(90, max(1, int(request.query_params.get("days", 30))))
    conn = _get_google_connection()
    if not conn:
        return Response({"source": "disconnected", "days": days})

    token, secret = _get_valid_token(conn)
    gbp_acc = ChannelAccount.objects.filter(channel=ChannelAccount.Channel.GOOGLE_BUSINESS, status="active").first()
    ads_acc = ChannelAccount.objects.filter(channel=ChannelAccount.Channel.GOOGLE_ADS, status="active").first()
    gbp_settings = gbp_acc.settings if gbp_acc else {}
    ads_settings = ads_acc.settings if ads_acc else {}

    loc_name = gbp_settings.get("gbp_location", "")
    acc_name = gbp_settings.get("gbp_account", "")
    ads_cid = ads_settings.get("ads_customer_id", "")

    gbp_perf = None
    reviews = []
    ads_summary = None
    errors = []

    if loc_name:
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

    if ads_cid and settings.GOOGLE_ADS_DEVELOPER_TOKEN:
        try:
            ads_summary = gc.fetch_ads_summary(token, ads_cid, days=days)
        except gc.GoogleApiError as e:
            errors.append(f"Google Ads: {e}")

    return Response({
        "source": "live",
        "email": secret.get("email", conn.external_account_id),
        "days": days,
        "gbp_performance": gbp_perf,
        "reviews": reviews,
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
