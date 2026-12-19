from datetime import UTC, datetime, timedelta
from unittest.mock import patch

from modules.marketing import google_client as gc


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


def test_fetch_ads_summary_aggregates_gaql_rows(settings):
    settings.GOOGLE_ADS_DEVELOPER_TOKEN = "dev-tok"
    mock_stream = [
        {
            "results": [
                {
                    "campaign": {"id": "1", "name": "Search - Bottles", "status": "ENABLED"},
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
    assert len(summary["campaigns"]) == 2
