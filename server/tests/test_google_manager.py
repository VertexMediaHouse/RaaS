"""Google Ads and Business Profile run from RaaS. Google is faked: nothing here reaches the owner's real account."""

from datetime import UTC, datetime, timedelta
from unittest.mock import patch

from core.models import Connection, TimelineEvent
from core.secrets import seal
from core.tenancy import tenant_context
from modules.marketing import google_client as gc
from modules.marketing.models import AdCampaign, ChannelAccount

from .conftest import client_for

ADS = "https://googleads.googleapis.com/v26/customers/222"


def connect(tenant, *, ads=True, gbp=True):
    """A Google connection with a fresh token, the Ads account 222 (reached through manager 111) and location 9."""
    with tenant_context(tenant.id):
        conn = Connection.objects.create(tenant=tenant, provider="google", status="active", secret_enc=seal(
            {"access_token": "tok", "refresh_token": "r", "expires_at": (datetime.now(UTC) + timedelta(hours=1)).isoformat()}))
        ChannelAccount.objects.create(tenant=tenant, channel="google_ads", external_id=f"ads-{tenant.id}", display_name="Ads",
                                      connection=conn, settings={"ads_customer_id": "222", "ads_login_customer_id": "111"} if ads else {})
        if gbp:
            ChannelAccount.objects.create(tenant=tenant, channel="google_business", external_id="locations/9", display_name="Clinic",
                                          connection=conn, settings={"gbp_location": "locations/9", "gbp_account": "accounts/2"})


def fake(calls, *, refuse=False):
    def http(url, *, method="GET", headers=None, json_body=None, **kw):
        calls.append((method, url, json_body, headers or {}))
        if url.endswith("readMask=storefrontAddress"):
            return {"storefrontAddress": {"addressLines": ["12 Ring Road"], "locality": "Surat", "postalCode": "395002", "regionCode": "IN"}}
        if url.endswith("googleAds:mutate"):
            if refuse:
                raise gc.GoogleApiError("Google API 400: Your account has no billing set up. (BILLING_SETUP_REQUIRED)", status=400)
            kinds = [next(iter(op)) for op in json_body["mutateOperations"]]
            res = {"campaignBudgetOperation": "campaignBudgetResult", "campaignOperation": "campaignResult",
                   "adGroupOperation": "adGroupResult", "adGroupAdOperation": "adGroupAdResult"}
            return {"mutateOperationResponses": [
                {res[k]: {"resourceName": f"customers/222/{k}/{i}"}} for i, k in enumerate(kinds) if k in res]}
        raise AssertionError(url)
    return http


def approved_ad(c):
    ad = c.post("/api/marketing/ad-campaigns", {"platform": "google_ads", "goal": "checkups", "radius_km": 8,
                                                "services": ["Root canal", "Cleaning"], "city": "Surat"}, format="json").json()
    return c.post(f"/api/marketing/ad-campaigns/{ad['id']}/approve", {}, format="json").json()


def test_start_creates_the_ad_on_google_then_pause_and_budget_change_it(two_tenants):
    a, ua, _, _ = two_tenants
    connect(a)
    c, calls = client_for(ua, a), []
    ad = approved_ad(c)
    assert ad["to_google"] is True
    with patch.object(gc, "_http_json", fake(calls)):
        url = f"/api/marketing/ad-campaigns/{ad['id']}"
        assert c.post(f"{url}/start", {"monthly_budget_paise": 1000000}, format="json").status_code == 400  # no landing page yet
        assert not any(u.endswith("googleAds:mutate") for _, u, _, _ in calls)
        live = c.post(f"{url}/start", {"monthly_budget_paise": 1000000, "final_url": "https://clinic.example/"}, format="json").json()

        ops = calls[-1][2]["mutateOperations"]
        assert calls[-1][1] == f"{ADS}/googleAds:mutate" and calls[-1][3]["login-customer-id"] == "111"
        assert [next(iter(o)) for o in ops][:5] == ["campaignBudgetOperation", "campaignOperation", "campaignCriterionOperation",
                                                    "adGroupOperation", "adGroupAdOperation"]
        assert ops[0]["campaignBudgetOperation"]["create"]["amountMicros"] == 328_940_000  # ₹10,000 / 30.4 days = ₹328.94
        camp = ops[1]["campaignOperation"]["create"]
        assert (camp["advertisingChannelType"], camp["containsEuPoliticalAdvertising"], camp["maximizeConversions"]) == (
            "SEARCH", "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING", {})
        assert camp["finalUrlSuffix"] == f"utm_source=google&utm_medium=cpc&utm_campaign=raas-{ad['id'][:8]}"
        assert ops[2]["campaignCriterionOperation"]["create"]["proximity"] == {"address": {
            "countryCode": "IN", "streetAddress": "12 Ring Road", "cityName": "Surat", "postalCode": "395002"}, "radius": 8, "radiusUnits": "KILOMETERS"}
        rsa = ops[4]["adGroupAdOperation"]["create"]["ad"]
        assert rsa["finalUrls"] == ["https://clinic.example/"] and len(rsa["responsiveSearchAd"]["headlines"]) >= 3
        assert {o["adGroupCriterionOperation"]["create"]["keyword"]["matchType"] for o in ops[5:]} == {"PHRASE"}
        assert (live["status"], live["external_id"]) == ("live", "customers/222/campaignOperation/1")

        assert c.post(f"{url}/budget", {"monthly_budget_paise": 1500000}, format="json").json()["monthly_budget_paise"] == 1500000
        assert calls[-1][2]["mutateOperations"] == [{"campaignBudgetOperation": {"update": {
            "resourceName": "customers/222/campaignBudgetOperation/0", "amountMicros": 493_420_000}, "updateMask": "amountMicros"}}]
        assert c.post(f"{url}/pause").json()["status"] == "paused"
        assert calls[-1][2]["mutateOperations"] == [{"campaignOperation": {"update": {
            "resourceName": "customers/222/campaignOperation/1", "status": "PAUSED"}, "updateMask": "status"}}]
        again = c.post(f"{url}/start", {"monthly_budget_paise": 1500000}, format="json").json()
        assert again["status"] == "live"
        assert [next(iter(o)) for o in calls[-1][2]["mutateOperations"]] == ["campaignBudgetOperation", "campaignOperation"]  # not made twice
    with tenant_context(a.id):
        changes = list(TimelineEvent.objects.filter(type="ad_changed").order_by("created_at").values_list("payload__change", "actor_user_id"))
    assert changes == [("approved", ua), ("started", ua), ("budget", ua), ("paused", ua), ("started", ua)]


def test_google_refusal_is_shown_and_the_ad_stays_unstarted(two_tenants):
    a, ua, _, _ = two_tenants
    connect(a)
    c, calls = client_for(ua, a), []
    ad = approved_ad(c)
    with patch.object(gc, "_http_json", fake(calls, refuse=True)):
        out = c.post(f"/api/marketing/ad-campaigns/{ad['id']}/start", {"monthly_budget_paise": 1000000, "final_url": "https://clinic.example/"},
                     format="json")
    assert out.status_code == 400 and "BILLING_SETUP_REQUIRED" in str(out.json())
    with tenant_context(a.id):
        row = AdCampaign.objects.get(id=ad["id"])
    assert (row.status, row.external_id, "google" in row.spec) == ("approved", "", False)


def test_without_an_ads_account_start_stays_demo(two_tenants):
    a, ua, _, _ = two_tenants
    connect(a, ads=False)
    c = client_for(ua, a)
    ad = approved_ad(c)
    assert ad["to_google"] is False
    with patch.object(gc, "_http_json", side_effect=AssertionError("must not call Google")):
        live = c.post(f"/api/marketing/ad-campaigns/{ad['id']}/start", {"monthly_budget_paise": 1000000}, format="json").json()
    assert (live["status"], live["external_id"]) == ("live", "")


def test_hourly_sync_fills_numbers_stops_at_the_cap_and_brings_reviews(two_tenants):
    from core import jobs
    from core.models import Notification
    from modules.marketing.models import AdMetric, Review

    a, ua, _, _ = two_tenants
    connect(a)
    camp = "customers/222/campaigns/7"
    with tenant_context(a.id):
        acc = ChannelAccount.objects.get(channel="google_ads")
        acc.settings = {**acc.settings, "monthly_budget_inr": 5000}  # ₹5,000 cap for all RaaS ads
        acc.save()
        ad = AdCampaign.objects.create(tenant=a, channel_account=acc, name="Root canal", status="live", monthly_budget_paise=1000000,
                                       external_id=camp, spec={"google": {"campaign": camp, "budget": "customers/222/campaignBudgets/7"}})
    reviews = [{"name": "accounts/2/locations/9/reviews/r1", "starRating": "TWO", "comment": "Long wait", "createTime": "2026-12-23T10:00:00Z",
                "reviewer": {"displayName": "Ravi"}},
               {"name": "accounts/2/locations/9/reviews/r2", "starRating": "FIVE", "createTime": "2026-12-22T10:00:00Z",
                "reviewReply": {"comment": "Thanks", "updateTime": "2026-12-23T12:00:00Z"}}]
    calls = []

    def http(url, *, method="GET", headers=None, json_body=None, **kw):
        calls.append((method, url, json_body))
        q = (json_body or {}).get("query", "")
        if "FROM campaign " in q:
            return [{"results": [{"campaign": {"resourceName": camp}, "segments": {"date": d}, "metrics": {
                "impressions": "900", "clicks": "40", "costMicros": str(m), "conversions": 2.0}} for d, m in
                [("2026-12-20", 3_000_000_000), ("2026-12-21", 2_500_000_000)]]}]
        if "FROM ad_group_ad" in q:
            return [{"results": [{"campaign": {"resourceName": camp}, "adGroupAd": {"adStrength": "POOR", "policySummary": {
                "approvalStatus": "DISAPPROVED", "policyTopicEntries": [{"topic": "HEALTH_CLAIMS", "type": "PROHIBITED"},
                                                                         {"topic": "TRADEMARKS", "type": "DESCRIPTIVE"}]}}}]}]
        if "FROM change_event" in q:
            return [{"results": [{"changeEvent": {"changeDateTime": "2026-12-23 09:00:00", "userEmail": "owner@clinic.example",
                                                  "clientType": "GOOGLE_ADS_WEB_CLIENT", "changeResourceType": "CAMPAIGN_BUDGET",
                                                  "resourceChangeOperation": "UPDATE", "changedFields": "amountMicros"}},
                                 {"changeEvent": {"clientType": "GOOGLE_ADS_API", "changeResourceType": "CAMPAIGN"}}]}]
        if url.endswith("googleAds:mutate"):
            return {"mutateOperationResponses": [{}]}
        if "/reviews" in url:
            return {"reviews": reviews}
        raise AssertionError(url)

    now = datetime(2026, 12, 24, 10, tzinfo=UTC)
    with patch.object(gc, "_http_json", http):
        assert jobs.run(now=now, only=["marketing.google_sync"], tenants=[a.id]) == 0
        with tenant_context(a.id):
            ad.refresh_from_db()
            assert sorted(AdMetric.objects.filter(ad_campaign=ad).values_list("day", "spend_paise", "clicks")) == [
                (datetime(2026, 12, 20).date(), 300000, 40), (datetime(2026, 12, 21).date(), 250000, 40)]
            assert ad.status == "paused"  # ₹5,500 spent >= ₹5,000 cap
            assert ad.spec["google_review"] == {"approval": "DISAPPROVED", "strength": "POOR", "problems": ["HEALTH_CLAIMS"]}
            assert {n.kind for n in Notification.objects.filter(user_id=ua)} == {"ad_disapproved", "ads_capped"}  # old reviews: quiet
            assert dict(Review.objects.values_list("rating", "reply_body")) == {2: "", 5: "Thanks"}
        assert [o for _, u, b in calls if u.endswith("mutate") for o in b["mutateOperations"]] == [
            {"campaignOperation": {"update": {"resourceName": camp, "status": "PAUSED"}, "updateMask": "status"}}]

        n = len(calls)
        jobs.run(now=now + timedelta(minutes=30), only=["marketing.google_sync"], tenants=[a.id])
        assert len(calls) == n  # once an hour

        reviews.append({"name": "accounts/2/locations/9/reviews/r3", "starRating": "ONE", "comment": "Rude", "createTime": "2026-12-24T11:00:00Z"})
        jobs.run(now=now + timedelta(hours=2), only=["marketing.google_sync"], tenants=[a.id])
        with tenant_context(a.id):
            assert AdMetric.objects.filter(ad_campaign=ad).count() == 2  # same days updated, not added
            kinds = list(Notification.objects.filter(user_id=ua).values_list("kind", flat=True))
        assert sorted(kinds) == ["ad_disapproved", "ads_capped", "review_low"]  # paused ad not paused twice, disapproval told once

        h = client_for(ua, a).get(f"/api/marketing/ad-campaigns/{ad.id}/history").json()
    assert [(r["where"], r["by"], r["change"]) for r in h["changes"]] == [
        ("raas", "Autopilot", "paused"), ("google", "owner@clinic.example", "update campaign budget")]
    assert h["changes"][0]["detail"] == "monthly budget used" and h["error"] == ""


def test_ad_controls_read_and_change_only_this_ads_campaign(two_tenants):
    a, ua, _, _ = two_tenants
    connect(a)
    g = {"campaign": "customers/222/campaigns/7", "ad_group": "customers/222/adGroups/8", "budget": "customers/222/campaignBudgets/7"}
    with tenant_context(a.id):
        acc = ChannelAccount.objects.get(channel="google_ads")
        ad = AdCampaign.objects.create(tenant=a, channel_account=acc, name="Root canal", status="live", external_id=g["campaign"],
                                       spec={"google": g})
    calls = []

    def http(url, *, method="GET", headers=None, json_body=None, **kw):
        calls.append(json_body)
        q = (json_body or {}).get("query", "")
        rows = []
        if "FROM ad_group_criterion" in q:
            rows = [{"adGroupCriterion": {"resourceName": "customers/222/adGroupCriteria/8~1", "status": "ENABLED",
                                          "keyword": {"text": "root canal surat", "matchType": "PHRASE"}}}]
        elif "FROM campaign_criterion" in q:
            rows = [{"campaignCriterion": {"resourceName": "customers/222/campaignCriteria/7~5", "type": "KEYWORD",
                                           "keyword": {"text": "free dentist", "matchType": "EXACT"}}},
                    {"campaignCriterion": {"resourceName": "customers/222/campaignCriteria/7~6", "type": "AD_SCHEDULE",
                                           "adSchedule": {"dayOfWeek": "MONDAY", "startHour": 9, "endHour": 18}}}]
        elif "FROM ad_group " in q:
            rows = [{"campaign": {"biddingStrategyType": "MAXIMIZE_CONVERSIONS", "maximizeConversions": {"targetCpaMicros": "50000000"}},
                     "adGroup": {}}]
        elif "FROM search_term_view" in q:
            rows = [{"searchTermView": {"searchTerm": "dentist jobs", "status": "NONE"}, "metrics": {"clicks": "6", "costMicros": "420000000"}}]
        elif url.endswith("googleAds:mutate"):
            return {"mutateOperationResponses": [{}]}
        return [{"results": rows}]

    c, url = client_for(ua, a), f"/api/marketing/ad-campaigns/{ad.id}/google"
    with patch.object(gc, "_http_json", http):
        got = c.get(url).json()
        assert got["keywords"] == [{"resource": "customers/222/adGroupCriteria/8~1", "text": "root canal surat", "match": "PHRASE", "status": "ENABLED"}]
        assert got["blocked"][0]["text"] == "free dentist" and got["schedule"] == [
            {"resource": "customers/222/campaignCriteria/7~6", "day": "MONDAY", "from": 9, "to": 18}]
        assert got["bidding"] == {"strategy": "target_cpa", "target_cpa_paise": 5000, "max_cpc_paise": 0}
        assert got["searches"] == [{"text": "dentist jobs", "status": "NONE", "clicks": 6, "spend_paise": 42000, "conversions": 0}]

        def sent(body):
            assert c.post(url, body, format="json").status_code == 200, body
            return [x for x in calls if x and "mutateOperations" in x][-1]["mutateOperations"]

        assert sent({"block": "Dentist Jobs"}) == [{"campaignCriterionOperation": {"create": {
            "campaign": g["campaign"], "negative": True, "keyword": {"text": "dentist jobs", "matchType": "EXACT"}}}}]
        assert sent({"add_keyword": "dental implant", "match": "EXACT"})[0]["adGroupCriterionOperation"]["create"]["keyword"] == {
            "text": "dental implant", "matchType": "EXACT"}
        assert sent({"keyword_status": "PAUSED", "resource": "customers/222/adGroupCriteria/8~1"})[0]["adGroupCriterionOperation"]["update"][
            "status"] == "PAUSED"
        assert sent({"bidding": "manual_cpc", "max_cpc_paise": 2500})[1] == {"adGroupOperation": {"update": {
            "resourceName": g["ad_group"], "cpcBidMicros": 25_000_000}, "updateMask": "cpcBidMicros"}}
        ops = sent({"schedule": {"days": ["MONDAY", "SATURDAY"], "from": 10, "to": 20}})
        assert ops[0] == {"campaignCriterionOperation": {"remove": "customers/222/campaignCriteria/7~6"}}  # old hours go
        assert [o["campaignCriterionOperation"]["create"]["adSchedule"]["dayOfWeek"] for o in ops[1:]] == ["MONDAY", "SATURDAY"]

        n = len(calls)
        for bad in ({"keyword_status": "PAUSED", "resource": "customers/222/adGroupCriteria/99~1"},  # another campaign's keyword
                    {"unblock": "customers/333/campaignCriteria/7~5"}, {"bidding": "manual_cpc"}, {"bidding": "target_cpa"},
                    {"schedule": {"days": ["FUNDAY"]}}, {"add_keyword": ""}, {"add_keyword": "x", "match": "FUZZY"}):
            assert c.post(url, bad, format="json").status_code == 400, bad
        assert not any(x and "mutateOperations" in x for x in calls[n:])
    with tenant_context(a.id):
        changes = list(TimelineEvent.objects.filter(type="ad_changed").values_list("payload__change", flat=True))
    assert set(changes) == {"search blocked", "keyword added", "keyword paused", "bidding: manual cpc", "days and hours"}


def test_profile_editor_reads_google_and_saves_only_what_changed(two_tenants):
    from urllib.parse import parse_qs, urlparse

    a, ua, _, _ = two_tenants
    connect(a)
    loc = {"phoneNumbers": {"primaryPhone": "+912612345678", "additionalPhones": ["+919800000000"]}, "websiteUri": "https://old.example",
           "profile": {"description": "Family dental clinic"},
           "regularHours": {"periods": [{"openDay": "MONDAY", "openTime": {"hours": 9}, "closeDay": "MONDAY", "closeTime": {"hours": 18, "minutes": 30}}]},
           "specialHours": {"specialHourPeriods": [{"startDate": {"year": 2026, "month": 12, "day": 25}, "closed": True}]},
           "serviceItems": [{"structuredServiceItem": {"serviceTypeId": "job_type_id:dental_cleaning"}},
                            {"freeFormServiceItem": {"category": "categories/gcid:dentist", "label": {"displayName": "Braces"}},
                             "price": {"currencyCode": "INR", "units": "25000", "nanos": 500000000}}],
           "categories": {"primaryCategory": {"name": "categories/gcid:dentist"}}, "metadata": {"hasGoogleUpdated": True}}
    calls = []

    def http(url, *, method="GET", headers=None, json_body=None, **kw):
        u = urlparse(url)
        calls.append((method, u.path, parse_qs(u.query), json_body))
        if u.path.endswith(":getGoogleUpdated"):
            return {"diffMask": "websiteUri,phoneNumbers.primaryPhone", "location": {**loc, "websiteUri": "https://google.example"}}
        if u.path.endswith("/VoiceOfMerchantState"):
            return {"complyWithGuidelines": {"recommendationReason": "BUSINESS_LOCATION_SUSPENDED"}}
        if u.path.endswith("/placeActionLinks") and method == "GET":
            return {"placeActionLinks": [{"name": "locations/9/placeActionLinks/p", "placeActionType": "APPOINTMENT", "uri": "https://partner.example"},
                                         {"name": "locations/9/placeActionLinks/1", "placeActionType": "APPOINTMENT", "isEditable": True,
                                          "uri": "https://old.example/book"}]}
        if u.path == "/v1/locations/9":
            return loc if method == "GET" else {}
        if u.path == "/v1/locations/9/placeActionLinks/1":
            return {}
        raise AssertionError(url)

    c, url = client_for(ua, a), "/api/marketing/google/profile"
    with patch.object(gc, "_http_json", http):
        got = c.get(url).json()
        assert (got["phone"], got["website"], got["description"]) == ("+912612345678", "https://old.example", "Family dental clinic")
        assert got["hours"] == [{"day": "MONDAY", "open": "09:00", "close": "18:30"}]
        assert got["special_hours"] == [{"date": "2026-12-25", "closed": True, "open": "", "close": ""}]
        assert got["services"] == [{"name": "Braces", "price_paise": 2500050}]
        assert got["google_updates"] == {"fields": ["phone", "website"], "google": {"phone": "+912612345678", "website": "https://google.example"}}
        assert got["verification"]["state"] == "suspended" and got["booking_link"] == "https://old.example/book"

        for bad in ({"phone": "98765"}, {"website": "not a link"}, {"hours": [{"day": "MONDAY", "open": "18:00", "close": "09:00"}]},
                    {"special_hours": [{"date": "25/12"}]}, {"booking_link": "http://insecure.example"}, {"services": [{"name": ""}]}):
            assert c.patch(url, bad, format="json").status_code == 400, bad
        assert not [x for x in calls if x[0] in ("PATCH", "POST")]

        assert c.patch(url, {"phone": "+91 98765 43210", "hours": [{"day": "SATURDAY", "open": "10:00", "close": "14:00"}],
                             "services": [{"name": "Root canal", "price_paise": 450000}], "booking_link": "https://clinic.example/book"},
                       format="json").status_code == 200
    patches = [x for x in calls if x[0] == "PATCH"]
    assert patches[0][2]["updateMask"] == ["phoneNumbers,regularHours,serviceItems"]
    body = patches[0][3]
    assert body["phoneNumbers"] == {"primaryPhone": "+919876543210", "additionalPhones": ["+919800000000"]}  # others kept
    assert body["regularHours"] == {"periods": [{"openDay": "SATURDAY", "openTime": {"hours": 10, "minutes": 0}, "closeDay": "SATURDAY",
                                                 "closeTime": {"hours": 14, "minutes": 0}}]}
    assert body["serviceItems"] == [{"structuredServiceItem": {"serviceTypeId": "job_type_id:dental_cleaning"}},  # Google's list kept
                                    {"freeFormServiceItem": {"category": "categories/gcid:dentist", "label": {"displayName": "Root canal"}},
                                     "price": {"currencyCode": "INR", "units": "4500", "nanos": 0}}]
    assert (patches[1][1], patches[1][2]["updateMask"], patches[1][3]) == ("/v1/locations/9/placeActionLinks/1", ["uri"],
                                                                         {"uri": "https://clinic.example/book"})  # ours, not the partner's
    with tenant_context(a.id):
        ev = TimelineEvent.objects.get(type="profile_changed")
    assert (ev.actor_user_id, ev.payload["fields"]) == (ua, ["phone", "hours", "services", "booking_link"])


def test_location_switch_takes_only_a_location_found_on_google(two_tenants):
    a, ua, _, _ = two_tenants
    connect(a)
    with tenant_context(a.id):
        conn = Connection.objects.get(provider="google")
        conn.secret_enc = seal({"access_token": "tok", "refresh_token": "r", "expires_at": (datetime.now(UTC) + timedelta(hours=1)).isoformat(),
                                "gbp_locations": [{"name": "locations/9", "title": "Clinic", "account": "accounts/2"},
                                                  {"name": "locations/12", "title": "Clinic Adajan", "account": "accounts/5"}]})
        conn.save()
    c = client_for(ua, a)
    assert c.post("/api/marketing/google/config", {"selected_gbp_location": "locations/666"}, format="json").status_code == 400
    assert c.post("/api/marketing/google/config", {"selected_gbp_location": "locations/12"}, format="json").status_code == 200
    with tenant_context(a.id):
        acc = ChannelAccount.objects.get(channel="google_business")
    assert (acc.settings["gbp_location"], acc.settings["gbp_account"], acc.display_name) == ("locations/12", "accounts/5", "Clinic Adajan")


def test_approved_posts_go_on_the_profile_when_due_and_refusals_tell_the_owner(two_tenants):
    from core import jobs
    from core.models import Notification
    from modules.marketing.models import Post, PostTarget

    a, ua, _, _ = two_tenants
    connect(a)
    now = datetime(2026, 12, 24, 10, tzinfo=UTC)
    with tenant_context(a.id):
        g = ChannelAccount.objects.get(channel="google_business")
        ig = ChannelAccount.objects.create(tenant=a, channel="instagram", external_id="ig1", display_name="Insta")
        posts = {k: Post.objects.create(tenant=a, body=body, status=status, scheduled_at=at) for k, body, status, at in [
            ("due", "Open on Sunday", "scheduled", now - timedelta(minutes=5)), ("later", "New year offer", "scheduled", now + timedelta(days=1)),
            ("draft", "Not approved", "draft", now), ("bad", "Cure in one day", "scheduled", now), ("mixed", "Both", "scheduled", now)]}
        for k, p in posts.items():
            PostTarget.objects.create(tenant=a, post=p, channel_account=g)
        PostTarget.objects.create(tenant=a, post=posts["mixed"], channel_account=ig)
    calls = []

    def http(url, *, method="GET", headers=None, json_body=None, **kw):
        calls.append((method, url, json_body))
        assert url == "https://mybusiness.googleapis.com/v4/accounts/2/locations/9/localPosts" and method == "POST"
        if json_body["summary"] == "Cure in one day":
            raise gc.GoogleApiError("Google API 400: Request contains an invalid argument.", status=400)
        if json_body["summary"] == "Both" and len(calls) == 3:  # first try: Google is down, the next tick tries again
            raise gc.GoogleApiError("Google API 503: unavailable", status=503)
        return {"name": f"accounts/2/locations/9/localPosts/{len(calls)}", "searchUrl": "https://local.google.com/p"}

    with patch.object(gc, "_http_json", http):
        assert jobs.run(now=now, only=["marketing.google_posts"], tenants=[a.id]) == 0
        jobs.run(now=now + timedelta(minutes=5), only=["marketing.google_posts"], tenants=[a.id])
    assert [c[2] for c in calls] == [{"summary": s, "topicType": "STANDARD"} for s in ["Open on Sunday", "Cure in one day", "Both", "Both"]]
    with tenant_context(a.id):
        st = {k: (p.refresh_from_db() or p.status, [(t.status, t.error[:15]) for t in p.targets.filter(channel_account=g)]) for k, p in posts.items()}
        assert st == {"due": ("published", [("published", "")]), "later": ("scheduled", [("pending", "")]), "draft": ("draft", [("pending", "")]),
                      "bad": ("failed", [("failed", "Google API 400:")]), "mixed": ("scheduled", [("published", "")])}  # Instagram still pending
        assert PostTarget.objects.get(post=posts["due"], channel_account=g).metrics == {"url": "https://local.google.com/p"}
        assert [n.kind for n in Notification.objects.filter(user_id=ua)] == ["post_failed"]
    c = client_for(ua, a)
    assert c.get(f"/api/marketing/posts/{posts['bad'].id}").json()["targets"][0]["error"].startswith("Google API 400")


def test_photos_come_from_a_public_link_and_only_this_profiles_can_be_removed(two_tenants):
    a, ua, _, _ = two_tenants
    connect(a)
    c, calls = client_for(ua, a), []
    base = "https://mybusiness.googleapis.com/v4/accounts/2/locations/9/media"

    def http(url, *, method="GET", headers=None, json_body=None, **kw):
        calls.append((method, url, json_body))
        if method == "GET":
            assert url == base + "?pageSize=100"
            return {"mediaItems": [{"name": "accounts/2/locations/9/media/m1", "mediaFormat": "PHOTO", "googleUrl": "https://lh3/1",
                                    "thumbnailUrl": "https://lh3/t1", "locationAssociation": {"category": "COVER"}, "createTime": "2026-12-20T10:00:00Z"},
                                   {"name": "accounts/2/locations/9/media/v1", "mediaFormat": "VIDEO"}]}
        return {}

    with patch.object(gc, "_http_json", http):
        assert c.get("/api/marketing/google/photos").json() == {"photos": [{"name": "accounts/2/locations/9/media/m1", "url": "https://lh3/1",
                                                                            "thumb": "https://lh3/t1", "category": "COVER", "at": "2026-12-20T10:00:00Z"}]}
        for bad in [{"url": "http://x.in/a.jpg"}, {"url": "https://x.in/a.jpg", "category": "LOGO"}]:
            assert c.post("/api/marketing/google/photos", bad, format="json").status_code == 400
        assert c.delete("/api/marketing/google/photos?name=accounts/3/locations/1/media/m1").status_code == 400
        assert [m for m, *_ in calls] == ["GET"]  # nothing sent to Google for the bad ones
        assert c.post("/api/marketing/google/photos", {"url": "https://x.in/a.jpg", "category": "EXTERIOR"}, format="json").status_code == 200
        assert c.delete("/api/marketing/google/photos?name=accounts/2/locations/9/media/m1").status_code == 200
    assert calls[1] == ("POST", base, {"mediaFormat": "PHOTO", "locationAssociation": {"category": "EXTERIOR"}, "sourceUrl": "https://x.in/a.jpg"})
    assert calls[3][:2] == ("DELETE", "https://mybusiness.googleapis.com/v4/accounts/2/locations/9/media/m1")
    with tenant_context(a.id):
        assert list(TimelineEvent.objects.filter(module="marketing", type__startswith="photo_").values_list("type", flat=True).order_by("occurred_at")) == [
            "photo_added", "photo_removed"]


def test_review_requests_need_consent_ask_once_on_autopilot_and_never_for_clinics(two_tenants):
    from django.utils import timezone

    from core.events import record
    from core.models import Contact
    from modules.marketing.models import Consent, Message

    a, ua, _, _ = two_tenants
    connect(a)
    with tenant_context(a.id):
        ChannelAccount.objects.create(tenant=a, channel="whatsapp", external_id="wa1", display_name="WA")
        people = {k: Contact.objects.create(tenant=a, name=k.title(), phone=f"+9198765432{i:02}") for i, k in enumerate(["ravi", "meena", "anil", "no"])}
        for k in ("ravi", "meena", "anil"):
            Consent.objects.create(tenant=a, contact=people[k], channel="whatsapp", status="opted_in", source="test", captured_at=timezone.now())
    c, calls = client_for(ua, a), []

    def http(url, *, method="GET", headers=None, json_body=None, **kw):
        calls.append(url)
        assert url == "https://mybusinessbusinessinformation.googleapis.com/v1/locations/9?readMask=metadata"
        return {"metadata": {"newReviewUri": "https://g.page/r/abc/review"}}

    ask = lambda k: c.post("/api/marketing/review-requests", {"contact": str(people[k].id)}, format="json")  # noqa: E731
    with patch.object(gc, "_http_json", http):
        assert "not agreed" in str(ask("no").json())
        assert c.post("/api/marketing/review-requests", {"contact": "x"}, format="json").status_code == 400
        r = ask("ravi")
        assert r.status_code == 201 and r.json()["body"] == "Namaste Ravi, thank you for visiting Clinic. Could you share how it went on Google? https://g.page/r/abc/review"
        assert ask("ravi").status_code == 201 and len(calls) == 1  # the link is kept; a person may ask again
        with tenant_context(a.id):
            for k in ("ravi", "meena", "meena"):  # Ravi was asked by hand already; Meena only once
                record(tenant_id=a.id, module="booking", type="attended", contact=people[k])
            assert sorted(Message.objects.filter(direction="out", status="queued").values_list("conversation__contact__name", "sent_by_user_id")) == [
                ("Meena", None), ("Ravi", ua), ("Ravi", ua)]
            g = ChannelAccount.objects.get(channel="google_business")
            g.settings = {**g.settings, "autopilot": {"reviews": False}}
            g.save()
            record(tenant_id=a.id, module="booking", type="attended", contact=people["anil"])
            assert not Message.objects.filter(conversation__contact=people["anil"]).exists()
            a.industry = "clinic"
            a.save()
        assert "Clinics do not ask" in str(ask("anil").json())


def test_setup_health_reads_billing_and_extras_and_adds_call_and_location(two_tenants):
    a, ua, _, _ = two_tenants
    connect(a)
    with tenant_context(a.id):
        conn = Connection.objects.get(provider="google")
        conn.secret_enc = seal({"access_token": "tok", "refresh_token": "r", "email": "owner@example.com",
                                "expires_at": (datetime.now(UTC) + timedelta(hours=1)).isoformat()})
        conn.save()
    c, calls = client_for(ua, a), []

    def http(url, *, method="GET", headers=None, json_body=None, **kw):
        calls.append((url, json_body))
        q = (json_body or {}).get("query", "")
        if "billing_setup" in q:
            return [{"results": [{"billingSetup": {"status": "CANCELLED"}}, {"billingSetup": {"status": "PENDING"}}]}]
        if "customer_asset" in q:
            return [{"results": []}]
        if "asset_set" in q:
            return [{"results": [{"assetSet": {"resourceName": "customers/222/assetSets/5"}}]}]
        if "VoiceOfMerchantState" in url:
            return {"hasVoiceOfMerchant": True}
        if url.endswith("googleAds:mutate"):
            ops = json_body["mutateOperations"]
            return {"mutateOperationResponses": [{"assetSetResult": {"resourceName": "customers/222/assetSets/6"}}] if "assetSetOperation" in ops[0] else []}
        return {}

    with patch.object(gc, "_http_json", http):
        assert c.get("/api/marketing/google/health").json() == {"billing": "pending", "call": "", "location": True, "errors": [],
                                                               "verification": {"state": "verified", "text": "Verified: you control this profile on Google."}}
        n = len(calls)
        for bad in [{"add": "call", "phone": "12345"}, {"add": "sms"}]:
            assert c.post("/api/marketing/google/health", bad, format="json").status_code == 400
        assert len(calls) == n  # nothing sent for the bad ones
        assert c.post("/api/marketing/google/health", {"add": "call", "phone": "+91 98765 43210"}, format="json").status_code == 200
        assert c.post("/api/marketing/google/health", {"add": "location"}, format="json").status_code == 200
    mutates = [(u, b) for u, b in calls if u.endswith(":mutate")]
    assert mutates[0][1]["mutateOperations"] == [
        {"assetOperation": {"create": {"resourceName": "customers/222/assets/-1", "callAsset": {"countryCode": "IN", "phoneNumber": "9876543210"}}}},
        {"customerAssetOperation": {"create": {"asset": "customers/222/assets/-1", "fieldType": "CALL"}}}]
    assert mutates[1][1]["mutateOperations"][0]["assetSetOperation"]["create"]["locationSet"] == {"locationOwnershipType": "BUSINESS_OWNER",
        "businessProfileLocationSet": {"httpAuthorizationToken": "tok", "emailAddress": "owner@example.com", "listingIdFilters": ["9"]}}
    assert mutates[2] == ("https://googleads.googleapis.com/v26/customers/222/customerAssetSets:mutate",
                          {"operations": [{"create": {"assetSet": "customers/222/assetSets/6"}}]})
    from modules.marketing.google_health import listing_id
    assert listing_id("locations/18446744073709551615") == "-1"  # uint64 to int64


def test_finished_bookings_from_ad_clicks_go_to_google_only_when_switched_on(two_tenants, settings):
    from core import jobs
    from core.models import Contact

    a, ua, _, _ = two_tenants
    connect(a)
    now = datetime(2026, 12, 24, 10, tzinfo=UTC)
    with tenant_context(a.id):
        p = {k: Contact.objects.create(tenant=a, name=k, phone=f"+9198765400{i:02}") for i, k in enumerate(["clicker", "walkin", "old"])}
        ev = lambda module, type, k, ago, **payload: TimelineEvent.objects.create(  # noqa: E731
            tenant=a, module=module, type=type, contact=p[k], payload=payload, occurred_at=now - ago)
        ev("sites", "form_submitted", "clicker", timedelta(days=10), utm={"gclid": "G-1"})
        ev("sites", "form_submitted", "old", timedelta(days=100), utm={"gclid": "G-OLD"})  # click too long ago
        done = [ev("booking", "attended", k, timedelta(hours=1)) for k in p]
    calls = []

    def http(url, *, method="GET", headers=None, json_body=None, **kw):
        calls.append((url, json_body))
        if url.endswith("googleAds:mutate"):
            return {"mutateOperationResponses": [{"conversionActionResult": {"resourceName": "customers/222/conversionActions/77"}}]}
        return {"requestId": "r1"}

    with patch.object(gc, "_http_json", http):
        settings.GOOGLE_SEND_CONVERSIONS = False
        jobs.run(now=now, only=["marketing.google_conversions"], tenants=[a.id])
        assert calls == []
        settings.GOOGLE_SEND_CONVERSIONS = True
        assert jobs.run(now=now, only=["marketing.google_conversions"], tenants=[a.id]) == 0
        jobs.run(now=now + timedelta(minutes=5), only=["marketing.google_conversions"], tenants=[a.id])  # nothing new: no call
    assert calls[0][1]["mutateOperations"][0]["conversionActionOperation"]["create"]["type"] == "UPLOAD_CLICKS"
    assert calls[1][0] == "https://datamanager.googleapis.com/v1/events:ingest"
    assert calls[1][1] == {"destinations": [{"operatingAccount": {"accountType": "GOOGLE_ADS", "accountId": "222"},
                                             "loginAccount": {"accountType": "GOOGLE_ADS", "accountId": "111"}, "productDestinationId": "77"}],
                           "events": [{"transactionId": str(done[0].id), "eventTimestamp": (now - timedelta(hours=1)).isoformat(),
                                       "eventSource": "IN_STORE", "adIdentifiers": {"gclid": "G-1"}}]}
    assert len(calls) == 2
    assert "datamanager" in gc.build_auth_url("s")
