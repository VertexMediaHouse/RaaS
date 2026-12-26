import pytest

from core.models import Contact, Result, Tenant, TimelineEvent
from core.tenancy import tenant_context
from modules.crm.models import Deal
from modules.marketing.models import ChannelAccount, Conversation, Message
from modules.marketing.services import ingest_inbound, normalize_phone

from .conftest import client_for


@pytest.mark.parametrize(
    "raw,expected",
    [("98123 45678", "+919812345678"), ("09812345678", "+919812345678"), ("+91-98123-45678", "+919812345678"),
     ("919812345678", "+919812345678"), ("+14155550123", "+14155550123"), ("abc", ""), ("", "")],
)
def test_normalize_phone(raw, expected):
    assert normalize_phone(raw) == expected


@pytest.fixture
def wa(two_tenants):
    a, ua, b, ub = two_tenants
    with tenant_context(a.id):
        account = ChannelAccount.objects.create(tenant=a, channel="whatsapp", external_id="pn-a", display_name="A Traders")
    return a, ua, account


def test_inbound_creates_contact_conversation_message_lead_event(wa):
    a, _, account = wa
    with tenant_context(a.id):
        ingest_inbound(account, from_phone="9812345678", text="Price of 50 bags?", external_id="m1", profile_name="Ravi")
        contact = Contact.objects.get()
        assert (contact.name, contact.phone) == ("Ravi", "+919812345678")
        conv = Conversation.objects.get()
        assert (conv.unread_count, conv.last_preview) == (1, "Price of 50 bags?")
        assert Message.objects.get().direction == "in"
        deal = Deal.objects.get()
        assert (deal.contact_id, deal.stage.key, deal.source) == (contact.id, "new", "marketing:whatsapp")
        assert sorted(TimelineEvent.objects.values_list("type", flat=True)) == ["inbound_message", "lead_created"]


def test_duplicate_and_repeat_messages_do_not_duplicate(wa):
    a, _, account = wa
    with tenant_context(a.id):
        ingest_inbound(account, from_phone="9812345678", text="hi", external_id="m1")
        assert ingest_inbound(account, from_phone="9812345678", text="hi", external_id="m1") is None
        ingest_inbound(account, from_phone="+91 98123 45678", text="still there?", external_id="m2")
        assert (Contact.objects.count(), Conversation.objects.count(), Message.objects.count(), Deal.objects.count()) == (1, 1, 2, 1)
        assert Conversation.objects.get().unread_count == 2


def test_qualified_lead_result_counted_once(wa):
    a, ua, account = wa
    with tenant_context(a.id):
        ingest_inbound(account, from_phone="9812345678", text="hi", external_id="m1")
        deal_id = Deal.objects.get().id
    c = client_for(ua, a)
    for stage in ["qualified", "contacted", "qualified", "won"]:
        assert c.patch(f"/api/crm/deals/{deal_id}", {"stage": stage}, format="json").status_code == 200
    with tenant_context(a.id):
        result = Result.objects.get()
        assert (result.module, result.metric, result.source_event.type) == ("marketing", "qualified_lead", "deal_stage_changed")
        assert Contact.objects.get().lifecycle_stage == "qualified"
    assert c.get("/api/results/summary").json() == [
        {"module": "marketing", "metric": "qualified_lead", "unit": "lead", "total": 1.0, "last_30d": 1.0, "events": 1}
    ]


def test_lost_deal_then_new_message_opens_new_lead(wa):
    a, ua, account = wa
    with tenant_context(a.id):
        ingest_inbound(account, from_phone="9812345678", text="hi", external_id="m1")
    deal_id = client_for(ua, a).get("/api/crm/deals").json()["results"][0]["id"]
    client_for(ua, a).patch(f"/api/crm/deals/{deal_id}", {"stage": "lost"}, format="json")
    with tenant_context(a.id):
        ingest_inbound(account, from_phone="9812345678", text="back again", external_id="m2")
        assert Deal.objects.filter(stage__key="new").count() == 1


def test_inbox_api_and_reply(wa):
    a, ua, account = wa
    with tenant_context(a.id):
        ingest_inbound(account, from_phone="9812345678", text="hi", external_id="m1", profile_name="Ravi")
    c = client_for(ua, a)
    [conv] = c.get("/api/marketing/conversations").json()
    assert (conv["contact_name"], conv["unread_count"], conv["channel"]) == ("Ravi", 1, "whatsapp")
    assert c.post(f"/api/marketing/conversations/{conv['id']}/read").status_code == 204
    reply = c.post(f"/api/marketing/conversations/{conv['id']}/messages", {"body": "₹420 per bag"}, format="json").json()
    assert (reply["direction"], reply["status"]) == ("out", "queued")
    msgs = c.get(f"/api/marketing/conversations/{conv['id']}/messages").json()
    assert [m["direction"] for m in msgs] == ["in", "out"]
    assert c.get("/api/marketing/conversations").json()[0]["unread_count"] == 0


def test_inbox_triage(wa, two_tenants):
    """Close, reopen on a new message, assign to a member only, pause and resume the AI."""
    a, ua, account = wa
    _, _, _, ub = two_tenants
    with tenant_context(a.id):
        ingest_inbound(account, from_phone="9812345678", text="severe pain since morning", external_id="m1")
    c = client_for(ua, a)
    [conv] = c.get("/api/marketing/conversations").json()
    assert (conv["handover_reason"], conv["ai_enabled"], bool(conv["urgent_at"])) == ("urgent", False, True)
    url = f"/api/marketing/conversations/{conv['id']}"
    assert c.patch(url, {"assignee_user_id": str(ub)}, format="json").status_code == 400  # not a member here
    done = c.patch(url, {"assignee_user_id": str(ua), "status": "closed"}, format="json").json()
    assert (done["assignee_user_id"], done["status"]) == (str(ua), "closed")
    assert c.patch(url, {"status": "nope"}, format="json").status_code == 400
    assert c.patch(url, {"ai_enabled": True}, format="json").json()["handover_reason"] == ""
    assert c.patch(url, {"assignee_user_id": None}, format="json").json()["assignee_user_id"] is None
    with tenant_context(a.id):
        ingest_inbound(account, from_phone="9812345678", text="hello?", external_id="m2")
    assert c.get(url).json()["status"] == "open"


def test_other_tenant_cannot_see_inbox(wa, two_tenants):
    _, _, b, ub = two_tenants
    a, _, account = wa
    with tenant_context(a.id):
        ingest_inbound(account, from_phone="9812345678", text="hi", external_id="m1")
    c = client_for(ub, b)
    assert c.get("/api/marketing/conversations").json() == []
    assert c.get("/api/crm/deals").json()["results"] == []


def test_seed_demo_is_idempotent(db):
    from django.core.management import call_command

    from core.management.commands.seed_demo import DEMO_TENANT_ID

    from core.views import DEMO_USER_ID

    call_command("seed_demo")
    call_command("seed_demo")
    call_command("seed_demo", reset=True)
    with tenant_context(DEMO_TENANT_ID):
        assert (Contact.objects.count(), Conversation.objects.count(), Deal.objects.count()) == (27, 13, 20)  # + walk-in, two suppliers, the CA, six expo cards, a marketplace buyer and three marketplace sellers
        from modules.booking.models import Attendee

        assert Attendee.objects.count() == 12  # the sales meetings
        assert Result.objects.count() == 6  # every story that reached qualified or won (expo leads are not marketing results)
    c = client_for(DEMO_USER_ID, Tenant(id=DEMO_TENANT_ID))
    daily = c.get("/api/results/daily?days=30").json()
    assert len(daily) == 30 and sum(d["value"] for d in daily) == 6
    assert sum(1 for d in daily if d["value"]) > 1  # spread over several days, not one spike
    recent = c.get("/api/results").json()
    assert len(recent) == 6 and recent[0]["source"]["type"] == "deal_stage_changed" and recent[0]["contact_name"]
    assert any(a["contact_name"] for a in c.get("/api/activity").json())  # HR events have no contact


def test_marketing_records_and_summary(wa, two_tenants):
    """The marketing screens: sequences, calendar, call log, reviews, ads, and one summary of the period."""
    import datetime

    from django.utils import timezone

    from modules.marketing.models import AdCampaign, AdMetric, Call, MessageEvent, Review
    from modules.marketing.services import send_message

    from .test_core_api import results

    a, ua, wa_account = wa
    _, _, b, ub = two_tenants
    today = timezone.localdate()
    with tenant_context(a.id):
        ingest_inbound(wa_account, from_phone="9812345678", text="price?", external_id="s1", profile_name="Ravi")
        ravi = Contact.objects.get(phone="+919812345678")
        mail = ChannelAccount.objects.create(tenant=a, channel="email", external_id="mail-a", display_name="sales@a.in")
        ads = ChannelAccount.objects.create(tenant=a, channel="google_ads", external_id="ads-a", display_name="Ads")
        gbp = ChannelAccount.objects.create(tenant=a, channel="google_business", external_id="gbp-a", display_name="A Traders")
        camp = AdCampaign.objects.create(tenant=a, channel_account=ads, external_id="c1", name="Bottles")
        AdMetric.objects.create(tenant=a, ad_campaign=camp, day=today, clicks=40, spend_paise=150000)
        AdMetric.objects.create(tenant=a, ad_campaign=camp, day=today - datetime.timedelta(days=400), spend_paise=999)  # out of range
        Call.objects.create(tenant=a, contact=ravi, direction="out", status="completed", duration_s=161, outcome="meeting_booked")
        Call.objects.create(tenant=a, contact=ravi, direction="out", status="missed")
        thread = Conversation.objects.create(tenant=a, contact=ravi, channel_account=mail, kind="email_thread")
        for n in range(2):
            m = send_message(thread, body=f"mail {n}", user_id=ua)
        MessageEvent.objects.create(tenant=a, message=m, type="opened", occurred_at=timezone.now())
        Review.objects.create(tenant=a, channel_account=gbp, external_id="r1", rating=5, posted_at=timezone.now())
        from core.events import record
        record(tenant_id=a.id, module="accounting", type="payment_received", contact=ravi, payload={"amount_paise": 450000})
        Review.objects.create(tenant=a, channel_account=gbp, external_id="r2", rating=4, posted_at=timezone.now(), reply_body="Thanks",
                              replied_at=timezone.now())
    c, M = client_for(ua, a), "/api/marketing"

    seq = c.post(f"{M}/sequences", {"name": "New enquiry follow-up", "trigger": "crm.lead_created"}, format="json").json()
    assert c.post(f"{M}/sequence-steps", {"sequence": seq["id"], "position": 1, "delay_minutes": 0, "channel_account": str(mail.id),
                                         "subject": "Thanks", "body": "Catalogue attached"}, format="json").status_code == 201
    [row] = results(c.get(f"{M}/sequences"))
    assert (row["enrolled"], row["active"], [s["subject"] for s in row["steps"]]) == (0, 0, ["Thanks"])

    post = c.post(f"{M}/posts", {"body": "3 gifting ideas", "scheduled_at": timezone.now().isoformat(), "ai_generated": True},
                  format="json").json()
    assert (post["status"], post["created_by"]) == ("draft", str(ua))
    c.post(f"{M}/post-targets", {"post": post["id"], "channel_account": str(gbp.id)}, format="json")
    assert results(c.get(f"{M}/posts?status=draft"))[0]["targets"][0]["channel"] == "google_business"
    s = c.get(f"{M}/summary").json()
    assert s["waiting_approval"] == {"campaigns": 0, "posts": 1, "reviews": 1, "ads": 0}
    assert s["needs_you"] == 2  # Ravi asked a price; the email thread has no AI on
    assert c.patch(f"{M}/posts/{post['id']}", {"status": "scheduled"}, format="json").json()["status"] == "scheduled"  # approved

    calls = results(c.get(f"{M}/calls?outcome=meeting_booked"))
    assert [x["contact_name"] for x in calls] == ["Ravi"]
    assert c.post(f"{M}/calls", {}, format="json").status_code == 405  # calls come from the voice provider

    [unreplied] = results(c.get(f"{M}/reviews?replied=false"))
    done = c.patch(f"{M}/reviews/{unreplied['id']}", {"reply_body": " Thank you! ", "rating": 1}, format="json").json()
    assert (done["reply_body"], done["rating"], bool(done["replied_at"])) == ("Thank you!", 5, True)

    s = c.get(f"{M}/summary").json()
    assert s["leads"] == {"total": 1, "by_channel": {"whatsapp": 1}}
    assert s["spend_paise"] == {"total": 150000, "by_channel": {"google_ads": 150000}} and s["cost_per_lead_paise"] == 150000
    assert s["revenue_paise"] == {"total": 450000, "by_channel": {"whatsapp": 450000}}  # Ravi came on WhatsApp
    assert s["calls"] == {"made": 2, "received": 0, "connected": 1, "meetings": 1, "minutes": 3}
    assert s["email"] == {"sent": 2, "open_rate": 50.0, "reply_rate": 0.0}
    assert s["social"] == {"posts": {"scheduled": 1}}
    assert s["reviews"] == {"count": 2, "avg_rating": 4.5, "unreplied": 0}
    assert c.get(f"{M}/summary?from=2020-01-01&to=2020-01-31").json()["leads"]["total"] == 0
    assert c.get(f"{M}/summary?from=nope").status_code == 400

    draft = c.post(f"{M}/campaigns", {"kind": "broadcast", "name": "Diwali", "channel_account": str(wa_account.id), "body": "Hi"},
                   format="json").json()
    assert (draft["status"], draft["channel"]) == ("draft", "whatsapp")
    assert c.patch(f"{M}/campaigns/{draft['id']}", {"status": "cancelled"}, format="json").json()["status"] == "cancelled"  # discarded

    other = client_for(ub, b)
    assert results(other.get(f"{M}/calls")) == [] and results(other.get(f"{M}/sequences")) == []
    assert other.get(f"{M}/summary").json()["spend_paise"]["total"] == 0


def test_templates_only_provider_approves_and_edits_reset(wa):
    """People draft and submit; approval is the provider's. New words on a submitted template = back to draft."""
    from modules.marketing.models import Consent, Template

    a, ua, account = wa
    c, M = client_for(ua, a), "/api/marketing"
    t = c.post(f"{M}/templates", {"channel_account": str(account.id), "name": "offer", "body": "Hi {{1}}"}, format="json")
    assert t.status_code == 201, t.json()
    tid = t.json()["id"]
    assert c.patch(f"{M}/templates/{tid}", {"provider_status": "approved"}, format="json").status_code == 400
    assert c.patch(f"{M}/templates/{tid}", {"provider_status": "pending"}, format="json").json()["provider_status"] == "pending"
    with tenant_context(a.id):
        Template.objects.filter(id=tid).update(provider_status="approved")  # what the provider webhook would do
    assert c.patch(f"{M}/templates/{tid}", {"category": "marketing"}, format="json").json()["provider_status"] == "draft"  # "" -> marketing
    with tenant_context(a.id):
        Template.objects.filter(id=tid).update(provider_status="approved")
    assert c.patch(f"{M}/templates/{tid}", {"body": "Hi {{1}}"}, format="json").json()["provider_status"] == "approved"  # same words

    with tenant_context(a.id):
        ravi = Contact.objects.create(tenant=a, name="Ravi", phone="+919812345678")
    r = c.post(f"{M}/consents", {"contact": str(ravi.id), "channel": "whatsapp", "status": "opted_in", "source": "staff",
                                 "evidence": "Said yes at the counter"}, format="json")
    assert (r.status_code, r.json()["contact_name"]) == (201, "Ravi")
    with tenant_context(a.id):
        assert Consent.objects.get().captured_at is not None
