"""Google Platform integration client (OAuth2, Google Business Profile Manager, Google Ads API v18).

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
ADS_BASE = "https://googleads.googleapis.com/v18"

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
    if not settings.GOOGLE_ADS_DEVELOPER_TOKEN:
        missing.append("GOOGLE_ADS_DEVELOPER_TOKEN")
    return missing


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
        body = exc.read().decode("utf-8", errors="replace")[:400]
        raise GoogleApiError(f"Google API {exc.code}: {body}", status=exc.code) from exc
    except urllib.error.URLError as exc:
        raise GoogleApiError(f"Google API unreachable: {exc.reason}", status=502) from exc


def build_auth_url(state: str, redirect_uri: str | None = None) -> str:
    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": redirect_uri or settings.GOOGLE_OAUTH_REDIRECT_URI,
        "response_type": "code",
        "scope": " ".join(GOOGLE_SCOPES),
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
    url = f"{GBP_V4_BASE}/{account_location_name}/reviews?pageSize=20"
    return _http_json(url, headers={"Authorization": f"Bearer {access_token}"})


def reply_gbp_review(access_token: str, review_name: str, comment: str) -> dict[str, Any]:
    url = f"{GBP_V4_BASE}/{review_name}/reply"
    return _http_json(url, method="PUT", headers={"Authorization": f"Bearer {access_token}"}, json_body={"comment": comment})


# --- Google Ads API v18 ---


def _ads_headers(access_token: str, login_customer_id: str | None = None) -> dict[str, str]:
    hdrs = {
        "Authorization": f"Bearer {access_token}",
        "developer-token": settings.GOOGLE_ADS_DEVELOPER_TOKEN,
    }
    mcc = (login_customer_id or settings.GOOGLE_ADS_LOGIN_CUSTOMER_ID or "").replace("-", "").strip()
    if mcc:
        hdrs["login-customer-id"] = mcc
    return hdrs


def list_ads_customers(access_token: str) -> list[str]:
    if not settings.GOOGLE_ADS_DEVELOPER_TOKEN:
        return []
    data = _http_json(f"{ADS_BASE}/customers:listAccessibleCustomers", headers=_ads_headers(access_token))
    return [r.split("/")[-1] for r in data.get("resourceNames", [])]


def query_ads_gaql(access_token: str, customer_id: str, query: str, login_customer_id: str | None = None) -> list[dict[str, Any]]:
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


def fetch_ads_summary(access_token: str, customer_id: str, days: int = 30) -> dict[str, Any]:
    date_range = "LAST_7_DAYS" if days <= 7 else "LAST_30_DAYS"
    gaql = f"""
        SELECT
          campaign.id,
          campaign.name,
          campaign.status,
          metrics.impressions,
          metrics.clicks,
          metrics.cost_micros,
          metrics.conversions
        FROM campaign
        WHERE segments.date DURING {date_range}
        ORDER BY metrics.cost_micros DESC
        LIMIT 25
    """
    rows = query_ads_gaql(access_token, customer_id, gaql)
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
