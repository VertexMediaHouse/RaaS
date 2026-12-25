from datetime import UTC, datetime, timedelta
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

from rest_framework.test import APIClient

from core.tenancy import tenant_context
from modules.marketing import google_client as gc
from modules.marketing.models import ChannelAccount

from .conftest import client_for


def test_build_auth_url_includes_gbp_and_ads_scopes(settings):
    settings.GOOGLE_CLIENT_ID = "test-client-id"
    settings.GOOGLE_OAUTH_REDIRECT_URI = "http://localhost:8000/api/marketing/google/oauth/callback"

    url = gc.build_auth_url(state="signed-state-123")
    assert "client_id=test-client-id" in url
    assert "business.manage" in url
    assert "adwords" in url
    assert "access_type=offline" in url
    assert "state=signed-state-123" in url


def test_ensure_fresh_secret_refreshes_expired_token(settings):
    settings.GOOGLE_CLIENT_ID = "cid"
    settings.GOOGLE_CLIENT_SECRET = "csec"
    expired = {
        "access_token": "old-tok",
        "refresh_token": "ref-tok",
        "expires_at": (datetime.now(UTC) - timedelta(minutes=5)).isoformat(),
    }
    with patch.object(gc, "_http_json", return_value={"access_token": "new-tok", "expires_in": 3600}):
        fresh, changed = gc.ensure_fresh_secret(expired)
    assert changed is True
    assert fresh["access_token"] == "new-tok"
    assert fresh["refresh_token"] == "ref-tok"


def test_fetch_ads_summary_aggregates_gaql_rows():
    mock_stream = [
        {
            "results": [
                {
                    "campaign": {"id": "1", "name": "Search - Bottles", "status": "ENABLED"},
                    "campaignBudget": {"amountMicros": "300000000"},
                    "metrics": {"impressions": "1200", "clicks": "140", "costMicros": "4200000000", "conversions": 20},
                },
                {
                    "campaign": {"id": "2", "name": "Maps - Showroom", "status": "ENABLED"},
                    "metrics": {"impressions": "800", "clicks": "60", "costMicros": "2200000000", "conversions": 32},
                },
            ]
        }
    ]
    with patch.object(gc, "_http_json", return_value=mock_stream):
        summary = gc.fetch_ads_summary("tok", "123-456-7890", days=30)

    assert summary["impressions"] == 2000
    assert summary["clicks"] == 200
    assert summary["spend_inr"] == 6400
    assert summary["enquiries"] == 52
    assert summary["cost_per_enquiry"] == 123
    assert [c["daily_budget_inr"] for c in summary["campaigns"]] == [300, 0]


CLIENTS = {  # what each directly accessible account answers: itself, plus its clients when it is a manager
    "111": [{"id": "111", "descriptiveName": "Agency", "manager": True}, {"id": "222", "descriptiveName": "Bottle shop"}],
    "333": [{"id": "333", "descriptiveName": "Asha Salon", "manager": False}],
}


def fake_google(calls):
    def http(url, *, headers=None, json_body=None, **_):
        calls.append((url, headers or {}))
        if url == gc.GOOGLE_TOKEN_URL:
            return {"access_token": "tok", "refresh_token": "ref", "expires_in": 3600}
        if url == gc.GOOGLE_USERINFO_URL:
            return {"email": "owner@example.com"}
        if url.endswith("customers:listAccessibleCustomers"):
            return {"resourceNames": ["customers/111", "customers/333", "customers/999"]}
        if "googleads" in url and "FROM customer_client" in json_body["query"]:
            cid = url.split("/")[-2]
            if cid not in CLIENTS:
                raise gc.GoogleApiError("Google API 403: closed account", status=403)
            return [{"results": [{"customerClient": c} for c in CLIENTS[cid]]}]
        if "googleads" in url:
            return [{"results": [{"campaign": {"id": "1", "name": "Bottles"}, "metrics": {"clicks": "7", "costMicros": "5000000"}}]}]
        raise gc.GoogleApiError("Google API 403: no Business Profile access", status=403)
    return http


def test_owner_connects_and_picks_an_ads_account(two_tenants, settings):
    settings.GOOGLE_CLIENT_ID, settings.GOOGLE_CLIENT_SECRET = "cid", "csec"  # nothing else is needed
    a, ua, b, ub = two_tenants
    c, calls = client_for(ua, a), []
    with patch.object(gc, "_http_json", fake_google(calls)):
        started = c.get("/api/marketing/google/oauth/start").json()
        state = parse_qs(urlparse(started["auth_url"]).query)["state"][0]
        done = APIClient().get("/api/marketing/google/oauth/callback", {"code": "x", "state": state})
        assert done.status_code == 302, done.content
        c = client_for(ua, a)
        assert c.get("/api/marketing/google/status").json()["selected_ads_customer_id"] == ""  # never picked for the owner

        listed = c.get("/api/marketing/google/ads-accounts").json()
        assert listed == {"error": "", "accounts": [{"id": "333", "name": "Asha Salon", "login_id": "333"},
                                                    {"id": "222", "name": "Bottle shop", "login_id": "111"}]}

        pick = lambda cid: c.post("/api/marketing/google/config", {"selected_ads_customer_id": cid}, format="json").status_code
        assert pick("444") == 400  # not one of this user's accounts
        assert pick("222") == 200
        with tenant_context(a.id):
            saved = ChannelAccount.objects.get(channel="google_ads").settings
        assert (saved["ads_customer_id"], saved["ads_login_customer_id"]) == ("222", "111")

        live = c.get("/api/marketing/google/analytics").json()
        assert live["ads_summary"]["clicks"] == 7
        assert "Business Profile: Google API 403: no Business Profile access" in live["errors"]  # not swallowed
        url, headers = calls[-1]
        assert url == "https://googleads.googleapis.com/v26/customers/222/googleAds:searchStream"
        assert headers["login-customer-id"] == "111"  # reached through the manager account
        assert not any("developer-token" in h for _, h in calls)

        with patch.object(gc, "ensure_fresh_secret", side_effect=gc.GoogleApiError("expired", status=401)):
            assert "connect Google again" in c.get("/api/marketing/google/analytics").json()["errors"][0]

        assert client_for(ub, b).get("/api/marketing/google/status").json()["connected"] is False


def gbp_approved(calls):
    """fake_google once Google has approved Business Profile access. The first account is personal, with no locations."""
    base = fake_google(calls)
    def http(url, **kw):
        if url == gc.GBP_ACCOUNTS_URL:
            return {"accounts": [{"name": "accounts/1", "accountName": "Asha"}, {"name": "accounts/2", "accountName": "Asha Salon"}]}
        if url.startswith(f"{gc.GBP_INFO_BASE}/accounts/"):
            return {"locations": [{"name": "locations/9", "title": "Asha Salon"}]} if "/accounts/2/" in url else {}
        if url.startswith(f"{gc.GBP_INFO_BASE}/locations/9?"):
            return {"title": "Asha Salon", "phoneNumbers": {"primaryPhone": "0261 222 3333"},
                    "storefrontAddress": {"addressLines": ["12 Ring Road"], "locality": "Surat", "postalCode": "395002"},
                    "regularHours": {"periods": [{"openDay": d, "openTime": {"hours": 9}, "closeTime": {"hours": 22, "minutes": 30}}
                                                 for d in ("SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY")]},
                    "openInfo": {"status": "OPEN"}, "metadata": {"mapsUri": "https://maps.google.com/?cid=9"}}
        if "fetchMultiDailyMetricsTimeSeries" in url:
            return {}
        if url.endswith("/reviews?pageSize=50"):
            return {"totalReviewCount": 3, "averageRating": 4.7}
        return base(url, **kw)
    return http


def test_location_found_later_when_google_refused_at_connect(two_tenants, settings):
    settings.GOOGLE_CLIENT_ID, settings.GOOGLE_CLIENT_SECRET = "cid", "csec"
    a, ua, _, _ = two_tenants
    c, calls = client_for(ua, a), []
    with patch.object(gc, "_http_json", fake_google(calls)):  # quota still 0 when the owner connects
        state = parse_qs(urlparse(c.get("/api/marketing/google/oauth/start").json()["auth_url"]).query)["state"][0]
        APIClient().get("/api/marketing/google/oauth/callback", {"code": "x", "state": state})
        c = client_for(ua, a)
        assert "no Business Profile access" in c.get("/api/marketing/google/status").json()["gbp_error"]

    with patch.object(gc, "_http_json", gbp_approved(calls)):  # approved later: no need to connect again
        status = c.get("/api/marketing/google/status").json()
        assert (status["selected_gbp_location"], status["selected_gbp_account"], status["gbp_error"]) == ("locations/9", "accounts/2", "")
        live = c.get("/api/marketing/google/analytics").json()
    assert live["errors"] == []
    assert live["profile"] | {"maps_uri": ""} == {
        "title": "Asha Salon", "category": "", "phone": "0261 222 3333", "address": "12 Ring Road, Surat, 395002",
        "website": "", "hours": "Every day 09:00-22:30", "open_status": "Open", "maps_uri": "", "review_uri": ""}
    assert (live["review_count"], live["average_rating"]) == (3, 4.7)
    with tenant_context(a.id):
        assert ChannelAccount.objects.get(channel="google_business").external_id == "locations/9"


def test_hours_grouped_by_time():
    day = lambda d, o, c: {"openDay": d, "openTime": {"hours": o}, "closeTime": {"hours": c}}
    assert gc._hours_text([day("MONDAY", 9, 18), day("TUESDAY", 9, 18), day("SATURDAY", 10, 14)]) == "Mon, Tue 09:00-18:00; Sat 10:00-14:00"
    assert gc._hours_text([]) == ""


def test_ads_error_says_what_google_said():
    body = '[{"error": {"message": "Forbidden", "details": [{"errors": [{"errorCode": {"authorizationError": "NOT_APPROVED"}, "message": "Apply first."}]}]}}]'
    assert gc._error_text(body) == "Apply first. (NOT_APPROVED)"
    assert gc._error_text('{"error": "invalid_grant"}') == '{"error": "invalid_grant"}'
