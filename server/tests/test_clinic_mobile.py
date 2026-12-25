"""Backend pieces behind the clinic mobile app: urgent/staff handover, ad drafts, campaign send with consent."""

import datetime

from django.utils import timezone

from core.models import Contact, Notification
from core.tenancy import tenant_context
from modules.marketing.ads import clean
from modules.marketing.models import ChannelAccount, Consent, Conversation
from modules.marketing.services import handover_for, ingest_inbound

from .conftest import client_for


def test_handover_words():
    assert handover_for("my gum has swelling since night") == "urgent"
    assert handover_for("How much for a root canal?") == "staff"
    assert handover_for("Can I come Saturday?") == ""


def test_agent_handover_words_and_toggle(two_tenants):
    assert handover_for("is the tooth loose", {"urgent_words": ["loose"]}) == "urgent"
    assert handover_for("how much?", {"staff_words": ["discount"]}) == ""
    assert handover_for("what is the price", {"handover": False}) == ""
    assert handover_for("bleeding badly", {"handover": False}) == "urgent"  # urgent always stops the AI
    a, ua, _, _ = two_tenants
    c = client_for(ua, a)
    assert c.post("/api/marketing/agents", {"kind": "chat", "name": "x", "handover_rules": {"staff_words": "price"}},
                  format="json").status_code == 400
    with tenant_context(a.id):
        account = ChannelAccount.objects.create(tenant=a, channel="whatsapp", external_id="pn-a", display_name="Clinic")
    out = c.post("/api/marketing/agents", {"kind": "chat", "name": "WhatsApp agent", "channel_account": str(account.id),
                                           "handover_rules": {"staff_words": [" Discount "]}}, format="json")
    assert out.status_code == 201 and out.json()["handover_rules"] == {"staff_words": ["discount"]}
    with tenant_context(a.id):
        ingest_inbound(account, from_phone="9812345678", text="what is the price", external_id="m1")
        assert Conversation.objects.get().handover_reason == ""
        ingest_inbound(account, from_phone="9812345678", text="any discount?", external_id="m2")
        assert Conversation.objects.get().handover_reason == "staff"


def test_clean_drops_blocked_words():
    assert clean("Best dentist, guaranteed free check") == "dentist, check"
    assert clean("Freedom smile") == "Freedom smile"


def test_urgent_message_stops_ai_and_notifies(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        account = ChannelAccount.objects.create(tenant=a, channel="whatsapp", external_id="pn-a", display_name="Clinic")
        ingest_inbound(account, from_phone="9812345678", text="hi", external_id="m1")
        Conversation.objects.update(ai_enabled=True)
        ingest_inbound(account, from_phone="9812345678", text="Bleeding a lot after extraction", external_id="m2")
        ingest_inbound(account, from_phone="9812345678", text="and what is the price", external_id="m3")
        conv = Conversation.objects.get()
        assert (conv.ai_enabled, conv.handover_reason, conv.urgent_at is not None) == (False, "urgent", True)
        assert Notification.objects.filter(kind="marketing.urgent").exists()
    c = client_for(ua, a)
    out = c.patch(f"/api/marketing/conversations/{conv.id}", {"ai_enabled": True}, format="json").json()
    assert (out["ai_enabled"], out["handover_reason"], out["urgent_at"]) == (True, "", None)


def test_ad_draft_approve_start_pause_stats(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        ChannelAccount.objects.create(tenant=a, channel="google_ads", external_id="ads-a", display_name="Ads")
    c = client_for(ua, a)
    ad = c.post("/api/marketing/ad-campaigns", {"platform": "google_ads", "goal": "checkups", "radius_km": 5,
                                                "services": ["Best root canal", "Cleaning"], "city": "Pune"}, format="json").json()
    assert ad["status"] == "draft" and "best" not in " ".join(ad["spec"]["headlines"]).lower()
    assert c.post(f"/api/marketing/ad-campaigns/{ad['id']}/start", {"monthly_budget_paise": 600000}, format="json").status_code == 400
    assert c.post(f"/api/marketing/ad-campaigns/{ad['id']}/approve", {}, format="json").json()["status"] == "approved"
    assert c.post(f"/api/marketing/ad-campaigns/{ad['id']}/start", {"monthly_budget_paise": 500000}, format="json").status_code == 400
    live = c.post(f"/api/marketing/ad-campaigns/{ad['id']}/start", {"monthly_budget_paise": 1000000}, format="json").json()
    assert (live["status"], live["daily_budget_paise"]) == ("live", 33333)
    with tenant_context(a.id):
        Contact.objects.create(tenant=a, name="Lead", phone="+919800000001", source="marketing:google_ads")
    stats = c.get(f"/api/marketing/ad-campaigns/{ad['id']}/stats").json()
    assert (stats["leads"], stats["booked"], stats["fee_paise"]) == (1, 0, 150000)
    assert c.post(f"/api/marketing/ad-campaigns/{ad['id']}/pause").json()["status"] == "paused"
    assert c.post("/api/marketing/ad-campaigns", {"platform": "instagram"}, format="json").status_code == 400  # not connected


def test_campaign_send_only_to_opted_in(two_tenants):
    a, ua, _, _ = two_tenants
    now = timezone.now()
    with tenant_context(a.id):
        account = ChannelAccount.objects.create(tenant=a, channel="whatsapp", external_id="pn-a", display_name="Clinic")
        yes, flip, none = (Contact.objects.create(tenant=a, name=n, phone=f"+91980000000{i}") for i, n in enumerate("YFN"))
        Consent.objects.create(tenant=a, contact=yes, channel="whatsapp", status="opted_in", source="walk_in", captured_at=now)
        Consent.objects.create(tenant=a, contact=flip, channel="whatsapp", status="opted_in", source="walk_in",
                               captured_at=now - datetime.timedelta(days=2))
        Consent.objects.create(tenant=a, contact=flip, channel="whatsapp", status="opted_out", source="STOP", captured_at=now)
    c = client_for(ua, a)
    camp = c.post("/api/marketing/campaigns", {"kind": "broadcast", "name": "Check-up", "channel_account": str(account.id),
                                               "body": "Due for a check-up"}, format="json").json()
    sent = c.post(f"/api/marketing/campaigns/{camp['id']}/send").json()
    assert sent["status"] == "done"
    assert sent["counts"] == {"recipients": 1, "skipped_no_consent": 2, "opted_out": 1, "demo": True}
    assert c.post(f"/api/marketing/campaigns/{camp['id']}/send").status_code == 400


def test_segment_audience_and_send(two_tenants):
    """A segment narrows a campaign; the count before sending matches what send does."""
    a, ua, _, _ = two_tenants
    now = timezone.now()
    with tenant_context(a.id):
        account = ChannelAccount.objects.create(tenant=a, channel="whatsapp", external_id="pn-a", display_name="Clinic")
        buyer = Contact.objects.create(tenant=a, name="B", phone="+919800000001", lifecycle_stage="customer", tags=["vip"])
        lead = Contact.objects.create(tenant=a, name="L", phone="+919800000002", source="marketing:instagram")
        for who in (buyer, lead):
            Consent.objects.create(tenant=a, contact=who, channel="whatsapp", status="opted_in", source="form", captured_at=now)
    c, M = client_for(ua, a), "/api/marketing"
    assert c.post(f"{M}/segments", {"name": "x", "filter": {"city": "Surat"}}, format="json").status_code == 400
    assert c.post(f"{M}/segments", {"name": "x", "filter": {"tags": "vip"}}, format="json").status_code == 400
    vip = c.post(f"{M}/segments", {"name": "VIP buyers", "filter": {"lifecycle_stage": ["customer"], "tags": ["vip"]}}, format="json").json()
    insta = c.post(f"{M}/segments", {"name": "From Instagram", "filter": {"source": ["instagram"]}}, format="json").json()
    assert c.get(f"{M}/segments/audience?channel=whatsapp").json() == {"contacts": 2, "agreed": 2, "opted_out": 0}
    assert c.get(f"{M}/segments/audience?channel=whatsapp&segment={vip['id']}").json()["agreed"] == 1
    assert c.get(f"{M}/segments/audience?channel=sms&segment={insta['id']}").json() == {"contacts": 1, "agreed": 0, "opted_out": 0}
    camp = c.post(f"{M}/campaigns", {"kind": "broadcast", "name": "VIP", "channel_account": str(account.id), "body": "Hi",
                                     "segment": vip["id"]}, format="json").json()
    assert c.post(f"{M}/campaigns/{camp['id']}/send").json()["counts"]["recipients"] == 1
