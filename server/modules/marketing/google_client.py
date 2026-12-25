"""Google Platform integration client (OAuth2, Google Business Profile Manager, Google Ads API).

Uses Python's standard urllib so no extra Google SDK dependencies are required.
"""

from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from datetime import UTC, datetime, timedelta
from typing import Any

from django.conf import settings

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"

GBP_ACCOUNTS_URL = "https://mybusinessaccountmanagement.googleapis.com/v1/accounts"
GBP_INFO_BASE = "https://mybusinessbusinessinformation.googleapis.com/v1"
GBP_PERF_BASE = "https://businessprofileperformance.googleapis.com/v1"
GBP_V4_BASE = "https://mybusiness.googleapis.com/v4"
GBP_VERIFY_BASE = "https://mybusinessverifications.googleapis.com/v1"
GBP_ACTIONS_BASE = "https://mybusinessplaceactions.googleapis.com/v1"
# A major version lives about a year. v26 ends November 2027: https://developers.google.com/google-ads/api/docs/sunset-dates
ADS_BASE = "https://googleads.googleapis.com/v26"
DATAMANAGER_URL = "https://datamanager.googleapis.com/v1/events:ingest"
DATAMANAGER_SCOPE = "https://www.googleapis.com/auth/datamanager"  # sensitive: Google verifies the app

GOOGLE_SCOPES = [
    "https://www.googleapis.com/auth/business.manage",
    "https://www.googleapis.com/auth/adwords",
    "openid",
    "email",
    "profile",
]


class GoogleApiError(RuntimeError):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


def missing_google_env() -> list[str]:
    missing = []
    if not settings.GOOGLE_CLIENT_ID:
        missing.append("GOOGLE_CLIENT_ID")
    if not settings.GOOGLE_CLIENT_SECRET:
        missing.append("GOOGLE_CLIENT_SECRET")
    return missing


def _error_text(body: str) -> str:
    """Google's own sentence and error code. The Ads API puts the useful ones inside `details`."""
    try:
        err = json.loads(body)
        err = (err[0] if isinstance(err, list) else err)["error"]
        for detail in err.get("details", []):
            for e in detail.get("errors", []):
                return f"{e['message']} ({', '.join(e.get('errorCode', {}).values())})"
        return err["message"]
    except (ValueError, KeyError, IndexError, TypeError, AttributeError):
        return body[:400]


def _http_json(
    url: str,
    *,
    method: str = "GET",
    headers: dict[str, str] | None = None,
    json_body: dict[str, Any] | None = None,
    form_body: dict[str, str] | None = None,
    timeout: int = 15,
) -> Any:
    hdrs = {"Accept": "application/json", **(headers or {})}
    data: bytes | None = None
    if json_body is not None:
        hdrs["Content-Type"] = "application/json"
        data = json.dumps(json_body).encode("utf-8")
    elif form_body is not None:
        hdrs["Content-Type"] = "application/x-www-form-urlencoded"
        data = urllib.parse.urlencode(form_body).encode("utf-8")

    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise GoogleApiError(f"Google API {exc.code}: {_error_text(body)}", status=exc.code) from exc
    except urllib.error.URLError as exc:
        raise GoogleApiError(f"Google API unreachable: {exc.reason}", status=502) from exc


def build_auth_url(state: str, redirect_uri: str | None = None) -> str:
    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": redirect_uri or settings.GOOGLE_OAUTH_REDIRECT_URI,
        "response_type": "code",
        "scope": " ".join(GOOGLE_SCOPES + ([DATAMANAGER_SCOPE] if settings.GOOGLE_SEND_CONVERSIONS else [])),
        "access_type": "offline",
        "include_granted_scopes": "true",
        "prompt": "consent",
        "state": state,
    }
    return f"{GOOGLE_AUTH_URL}?{urllib.parse.urlencode(params)}"


def exchange_code(code: str, redirect_uri: str | None = None) -> dict[str, Any]:
    tok = _http_json(
        GOOGLE_TOKEN_URL,
        method="POST",
        form_body={
            "code": code,
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "redirect_uri": redirect_uri or settings.GOOGLE_OAUTH_REDIRECT_URI,
            "grant_type": "authorization_code",
        },
    )
    expires_in = int(tok.get("expires_in", 3600))
    tok["expires_at"] = (datetime.now(UTC) + timedelta(seconds=expires_in - 60)).isoformat()
    userinfo = _http_json(GOOGLE_USERINFO_URL, headers={"Authorization": f"Bearer {tok['access_token']}"})
    tok["email"] = userinfo.get("email", "")
    tok["name"] = userinfo.get("name", "")
    return tok


def refresh_access_token(secret: dict[str, Any]) -> dict[str, Any]:
    refresh_token = secret.get("refresh_token")
    if not refresh_token:
        raise GoogleApiError("Missing Google refresh_token; reconnect Google account.", status=401)
    tok = _http_json(
        GOOGLE_TOKEN_URL,
        method="POST",
        form_body={
            "refresh_token": refresh_token,
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "grant_type": "refresh_token",
        },
    )
    expires_in = int(tok.get("expires_in", 3600))
    updated = {**secret, "access_token": tok["access_token"], "expires_at": (datetime.now(UTC) + timedelta(seconds=expires_in - 60)).isoformat()}
    if tok.get("refresh_token"):
        updated["refresh_token"] = tok["refresh_token"]
    return updated


def ensure_fresh_secret(secret: dict[str, Any]) -> tuple[dict[str, Any], bool]:
    expires_at = secret.get("expires_at")
    if expires_at:
        try:
            exp = datetime.fromisoformat(expires_at)
            if exp > datetime.now(UTC):
                return secret, False
        except ValueError:
            pass
    return refresh_access_token(secret), True


# --- Google Business Profile Manager ---


def list_gbp_accounts(access_token: str) -> list[dict[str, Any]]:
    data = _http_json(GBP_ACCOUNTS_URL, headers={"Authorization": f"Bearer {access_token}"})
    return data.get("accounts", [])


def list_gbp_locations(access_token: str, account_name: str) -> list[dict[str, Any]]:
    qs = urllib.parse.urlencode({"readMask": "name,title,storefrontAddress,websiteUri"})
    url = f"{GBP_INFO_BASE}/{account_name}/locations?{qs}"
    data = _http_json(url, headers={"Authorization": f"Bearer {access_token}"})
    return data.get("locations", [])


OPEN_STATUS = {"OPEN": "Open", "CLOSED_TEMPORARILY": "Closed for now", "CLOSED_PERMANENTLY": "Closed for good"}


def _hours_text(periods: list[dict[str, Any]]) -> str:
    """Days grouped by their hours: 'Every day 09:00-22:30' or 'Mon, Tue 09:00-18:00; Sat 10:00-14:00'."""
    hm = lambda t: f"{t.get('hours', 0):02d}:{t.get('minutes', 0):02d}"  # Google leaves out zero fields
    by_time: dict[str, list[str]] = {}
    for p in periods:
        by_time.setdefault(f"{hm(p.get('openTime', {}))}-{hm(p.get('closeTime', {}))}", []).append(p.get("openDay", "")[:3].title())
    return "; ".join(f"{'Every day' if len(days) == 7 else ', '.join(days)} {t}" for t, days in by_time.items())


def get_gbp_profile(access_token: str, location_name: str) -> dict[str, str]:
    """What customers see on Google for this location."""
    mask = "title,phoneNumbers,categories,storefrontAddress,websiteUri,regularHours,openInfo,metadata"
    loc = _http_json(f"{GBP_INFO_BASE}/{location_name}?{urllib.parse.urlencode({'readMask': mask})}",
                     headers={"Authorization": f"Bearer {access_token}"})
    addr = loc.get("storefrontAddress", {})
    meta = loc.get("metadata", {})
    return {
        "title": loc.get("title", ""),
        "category": loc.get("categories", {}).get("primaryCategory", {}).get("displayName", ""),
        "phone": loc.get("phoneNumbers", {}).get("primaryPhone", ""),
        "address": ", ".join(p for p in [*addr.get("addressLines", []), addr.get("locality", ""), addr.get("postalCode", "")] if p),
        "website": loc.get("websiteUri", ""),
        "hours": _hours_text(loc.get("regularHours", {}).get("periods", [])),
        "open_status": OPEN_STATUS.get(loc.get("openInfo", {}).get("status", ""), ""),
        "maps_uri": meta.get("mapsUri", ""),
        "review_uri": meta.get("newReviewUri", ""),
    }


def gbp_address(access_token: str, location_name: str) -> dict[str, str]:
    """The storefront address as a Google Ads AddressInfo, for radius targeting. {} when the profile has none."""
    loc = _http_json(f"{GBP_INFO_BASE}/{location_name}?readMask=storefrontAddress", headers={"Authorization": f"Bearer {access_token}"})
    a = loc.get("storefrontAddress") or {}
    out = {"streetAddress": ", ".join(a.get("addressLines", [])), "cityName": a.get("locality", ""),
           "postalCode": a.get("postalCode", ""), "provinceName": a.get("administrativeArea", ""), "countryCode": a.get("regionCode", "")}
    return {k: v for k, v in out.items() if v} if a else {}


# Profile editing. Docs (checked 2026-12-24) in docs/DECISIONS.md, "Google: run Ads and Business Profile from RaaS".
EDIT_MASK = "phoneNumbers,websiteUri,profile,regularHours,specialHours,serviceItems,categories,metadata"


def gbp_location(access_token: str, location_name: str, mask: str = EDIT_MASK) -> dict[str, Any]:
    return _http_json(f"{GBP_INFO_BASE}/{location_name}?{urllib.parse.urlencode({'readMask': mask})}",
                      headers={"Authorization": f"Bearer {access_token}"})


def gbp_patch(access_token: str, location_name: str, body: dict[str, Any], mask: str) -> dict[str, Any]:
    """locations.patch: changes the public profile. Google may hold an edit for review (metadata.hasPendingEdits)."""
    return _http_json(f"{GBP_INFO_BASE}/{location_name}?{urllib.parse.urlencode({'updateMask': mask})}", method="PATCH",
                      headers={"Authorization": f"Bearer {access_token}"}, json_body=body)


def gbp_google_updated(access_token: str, location_name: str, mask: str = EDIT_MASK) -> dict[str, Any]:
    """The profile as Google shows it, when Google (or a user suggestion) changed it: {location, diffMask, pendingMask}."""
    return _http_json(f"{GBP_INFO_BASE}/{location_name}:getGoogleUpdated?{urllib.parse.urlencode({'readMask': mask})}",
                      headers={"Authorization": f"Bearer {access_token}"})


def gbp_voice_of_merchant(access_token: str, location_name: str) -> dict[str, Any]:
    """Whether the owner controls the profile, or what Google wants first (verify, wait, ownership, guidelines)."""
    return _http_json(f"{GBP_VERIFY_BASE}/{location_name}/VoiceOfMerchantState", headers={"Authorization": f"Bearer {access_token}"})


def gbp_action_links(access_token: str, location_name: str) -> list[dict[str, Any]]:
    data = _http_json(f"{GBP_ACTIONS_BASE}/{location_name}/placeActionLinks", headers={"Authorization": f"Bearer {access_token}"})
    return data.get("placeActionLinks", [])


def gbp_set_booking_link(access_token: str, location_name: str, uri: str, existing: str = "") -> dict[str, Any]:
    """The "Book" button on the profile (placeActionType APPOINTMENT): change our link, or add one."""
    auth = {"Authorization": f"Bearer {access_token}"}
    if existing:
        return _http_json(f"{GBP_ACTIONS_BASE}/{existing}?updateMask=uri", method="PATCH", headers=auth, json_body={"uri": uri})
    return _http_json(f"{GBP_ACTIONS_BASE}/{location_name}/placeActionLinks", method="POST", headers=auth,
                      json_body={"uri": uri, "placeActionType": "APPOINTMENT"})


def fetch_gbp_performance(access_token: str, location_name: str, days: int = 30) -> dict[str, int]:
    end = datetime.now(UTC).date()
    start = end - timedelta(days=days)
    metrics = [
        ("WEBSITE_CLICKS", "website_clicks"),
        ("CALL_CLICKS", "call_clicks"),
        ("BUSINESS_DIRECTION_REQUESTS", "direction_requests"),
        ("BUSINESS_IMPRESSIONS_DESKTOP_SEARCH", "impressions_search"),
        ("BUSINESS_IMPRESSIONS_MOBILE_MAPS", "impressions_maps"),
    ]
    params = [
        ("dailyRange.startDate.year", str(start.year)),
        ("dailyRange.startDate.month", str(start.month)),
        ("dailyRange.startDate.day", str(start.day)),
        ("dailyRange.endDate.year", str(end.year)),
        ("dailyRange.endDate.month", str(end.month)),
        ("dailyRange.endDate.day", str(end.day)),
    ] + [("dailyMetrics", m[0]) for m in metrics]
    url = f"{GBP_PERF_BASE}/{location_name}:fetchMultiDailyMetricsTimeSeries?{urllib.parse.urlencode(params)}"
    data = _http_json(url, headers={"Authorization": f"Bearer {access_token}"})

    totals = {k: 0 for _, k in metrics}
    key_map = dict(metrics)
    for series_group in data.get("multiDailyMetricTimeSeries", []):
        for ts in series_group.get("dailyMetricTimeSeries", []):
            metric_name = ts.get("dailyMetric")
            dest_key = key_map.get(metric_name)
            if not dest_key:
                continue
            for pt in ts.get("timeSeries", {}).get("datedValues", []):
                totals[dest_key] += int(pt.get("value", 0) or 0)
    return totals


def list_gbp_reviews(access_token: str, account_location_name: str) -> dict[str, Any]:
    """account_location_name format: accounts/{accountId}/locations/{locationId}."""
    url = f"{GBP_V4_BASE}/{account_location_name}/reviews?pageSize=50"
    return _http_json(url, headers={"Authorization": f"Bearer {access_token}"})


def reply_gbp_review(access_token: str, review_name: str, comment: str) -> dict[str, Any]:
    url = f"{GBP_V4_BASE}/{review_name}/reply"
    return _http_json(url, method="PUT", headers={"Authorization": f"Bearer {access_token}"}, json_body={"comment": comment})


def gbp_create_post(access_token: str, parent: str, summary: str) -> dict[str, Any]:
    """A plain update (topicType STANDARD) on the profile. parent: accounts/{a}/locations/{l}."""
    return _http_json(f"{GBP_V4_BASE}/{parent}/localPosts", method="POST", headers={"Authorization": f"Bearer {access_token}"},
                      json_body={"summary": summary, "topicType": "STANDARD"})


def gbp_photos(access_token: str, parent: str) -> list[dict[str, Any]]:
    return _http_json(f"{GBP_V4_BASE}/{parent}/media?pageSize=100", headers={"Authorization": f"Bearer {access_token}"}).get("mediaItems", [])


def gbp_add_photo(access_token: str, parent: str, url: str, category: str) -> dict[str, Any]:
    """Google fetches the photo from a public link (RaaS has no file storage for it yet)."""
    return _http_json(f"{GBP_V4_BASE}/{parent}/media", method="POST", headers={"Authorization": f"Bearer {access_token}"},
                      json_body={"mediaFormat": "PHOTO", "locationAssociation": {"category": category}, "sourceUrl": url})


def gbp_delete_photo(access_token: str, name: str) -> None:
    _http_json(f"{GBP_V4_BASE}/{name}", method="DELETE", headers={"Authorization": f"Bearer {access_token}"})


# --- Google Ads API ---
# No developer token: access belongs to the Google Cloud project that owns GOOGLE_CLIENT_ID. See docs/DECISIONS.md.


def _ads_headers(access_token: str, login_customer_id: str = "") -> dict[str, str]:
    hdrs = {"Authorization": f"Bearer {access_token}"}
    if login_customer_id:
        hdrs["login-customer-id"] = login_customer_id
    return hdrs


def list_ads_accounts(access_token: str) -> list[dict[str, str]]:
    """Ads accounts this Google user can open, with the clients of their manager accounts. The managers themselves are
    left out: they have no campaigns. `login_id` is the account the user reaches `id` through; every query needs it."""
    data = _http_json(f"{ADS_BASE}/customers:listAccessibleCustomers", headers=_ads_headers(access_token))
    gaql = """
        SELECT customer_client.id, customer_client.descriptive_name, customer_client.manager
        FROM customer_client
        WHERE customer_client.status = 'ENABLED'
    """
    accounts: dict[str, dict[str, str]] = {}
    error = None
    # ponytail: one request after another; run them in threads if people with many accounts wait too long
    for resource in data.get("resourceNames", []):
        login_id = resource.split("/")[-1]
        try:
            rows = query_ads_gaql(access_token, login_id, gaql, login_id)
        except GoogleApiError as exc:  # a closed account fails; still list the others
            error = exc
            continue
        for row in rows:
            client = row["customerClient"]
            if not client.get("manager"):
                cid = str(client["id"])
                accounts.setdefault(cid, {"id": cid, "name": client.get("descriptiveName", ""), "login_id": login_id})
    if error and not accounts:
        raise error
    return sorted(accounts.values(), key=lambda a: (a["name"].lower(), a["id"]))


def ads_mutate(access_token: str, customer_id: str, operations: list[dict[str, Any]], login_customer_id: str = "") -> list[dict[str, Any]]:
    """GoogleAdsService.Mutate: all operations succeed or none do. Temporary ids (-1, -2...) link new parents to children.
    Docs: https://developers.google.com/google-ads/api/docs/mutating/overview"""
    url = f"{ADS_BASE}/customers/{customer_id.replace('-', '').strip()}/googleAds:mutate"
    res = _http_json(url, method="POST", headers=_ads_headers(access_token, login_customer_id), json_body={"mutateOperations": operations})
    return res.get("mutateOperationResponses", [])


def ads_customer_asset_set(access_token: str, customer_id: str, asset_set: str, login_customer_id: str = "") -> None:
    """CustomerAssetSetService.MutateCustomerAssetSets (not part of googleAds:mutate). Path from the REST pattern
    customers/{id}/{resource}:mutate: https://developers.google.com/google-ads/api/rest/examples (to verify live)."""
    cid = customer_id.replace("-", "").strip()
    _http_json(f"{ADS_BASE}/customers/{cid}/customerAssetSets:mutate", method="POST", headers=_ads_headers(access_token, login_customer_id),
               json_body={"operations": [{"create": {"assetSet": asset_set}}]})


def send_conversions(access_token: str, destination: dict[str, Any], events: list[dict[str, Any]]) -> None:
    """Data Manager events.ingest. Docs: https://developers.google.com/data-manager/api/reference/rest/v1/events/ingest"""
    _http_json(DATAMANAGER_URL, method="POST", headers={"Authorization": f"Bearer {access_token}"},
               json_body={"destinations": [destination], "events": events})


def query_ads_gaql(access_token: str, customer_id: str, query: str, login_customer_id: str = "") -> list[dict[str, Any]]:
    cid = customer_id.replace("-", "").strip()
    url = f"{ADS_BASE}/customers/{cid}/googleAds:searchStream"
    chunks = _http_json(url, method="POST", headers=_ads_headers(access_token, login_customer_id), json_body={"query": query})
    rows: list[dict[str, Any]] = []
    if isinstance(chunks, list):
        for chunk in chunks:
            rows.extend(chunk.get("results", []))
    elif isinstance(chunks, dict):
        rows.extend(chunks.get("results", []))
    return rows


def fetch_ads_summary(access_token: str, customer_id: str, login_customer_id: str = "", days: int = 30) -> dict[str, Any]:
    date_range = "LAST_7_DAYS" if days <= 7 else "LAST_30_DAYS"
    gaql = f"""
        SELECT
          campaign.id,
          campaign.name,
          campaign.status,
          campaign_budget.amount_micros,
          metrics.impressions,
          metrics.clicks,
          metrics.cost_micros,
          metrics.conversions
        FROM campaign
        WHERE segments.date DURING {date_range}
        ORDER BY metrics.cost_micros DESC
        LIMIT 25
    """
    rows = query_ads_gaql(access_token, customer_id, gaql, login_customer_id)
    impressions = clicks = cost_micros = 0
    conversions = 0.0
    campaigns = []
    for row in rows:
        m = row.get("metrics", {})
        c = row.get("campaign", {})
        imp = int(m.get("impressions", 0) or 0)
        clk = int(m.get("clicks", 0) or 0)
        cst = int(m.get("costMicros", 0) or 0)
        conv = float(m.get("conversions", 0) or 0)
        impressions += imp
        clicks += clk
        cost_micros += cst
        conversions += conv
        campaigns.append({
            "id": c.get("id", ""),
            "name": c.get("name", ""),
            "status": c.get("status", ""),
            "daily_budget_inr": round(int(row.get("campaignBudget", {}).get("amountMicros", 0) or 0) / 1_000_000),
            "impressions": imp,
            "clicks": clk,
            "spend_inr": round(cst / 1_000_000),
            "conversions": round(conv, 1),
        })
    spend_inr = round(cost_micros / 1_000_000)
    enquiries = round(conversions)
    return {
        "impressions": impressions,
        "clicks": clicks,
        "spend_inr": spend_inr,
        "enquiries": enquiries,
        "cost_per_enquiry": round(spend_inr / enquiries) if enquiries > 0 else 0,
        "campaigns": campaigns,
    }
