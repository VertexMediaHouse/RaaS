"""WhatsApp Cloud API: webhook, routing, statuses, templates on Meta, bulk messages, chatbot, connect. Meta is never called:
the Graph client functions are replaced in each test."""

import base64
import hashlib
import hmac
import json
from datetime import timedelta

import pytest
from django.test import Client
from django.utils import timezone

from core.models import Connection, Contact, ContactIdentity, Notification
from core.secrets import seal
from core.tenancy import tenant_context
from modules.marketing import bot, whatsapp as wa
from modules.marketing.jobs import whatsapp_outbox
from modules.marketing.models import (Agent, BotReply, Campaign, CampaignRecipient, ChannelAccount, Consent, Conversation, Message,
                                      Template)

from .conftest import client_for

SECRET, M = "app-secret", "/api/marketing"


@pytest.fixture(autouse=True)
def meta_app(settings):
    settings.WHATSAPP_APP_SECRET, settings.WHATSAPP_VERIFY_TOKEN = SECRET, "verify-me"


@pytest.fixture
def acct(two_tenants):
    a, ua, b, ub = two_tenants
    with tenant_context(a.id):
        account = ChannelAccount.objects.create(tenant=a, channel="whatsapp", external_id="111", display_name="A Traders")
    return a, ua, b, ub, account


@pytest.fixture
def sent(monkeypatch):
    """Messages 'sent' to Meta: (to, payload). Each gets wamid.<n>."""
    out = []

    def send(pnid, token, to, payload):
        assert (pnid, token) == ("111", "tok")
        out.append((to, payload))
        return f"wamid.{len(out)}"

    monkeypatch.setattr(wa, "send", send)
    return out


def go_live(account, waba="999"):
    with tenant_context(account.tenant_id):
        account.connection = Connection.objects.create(tenant_id=account.tenant_id, provider="whatsapp", secret_enc=seal({"access_token": "tok"}))
        account.settings = {"waba_id": waba}
        account.save()


def post(body):
    raw = json.dumps(body).encode()
    sig = "sha256=" + hmac.new(SECRET.encode(), raw, hashlib.sha256).hexdigest()
    return Client().post(f"{M}/whatsapp/webhook", raw, content_type="application/json", HTTP_X_HUB_SIGNATURE_256=sig)


def inbound(number="111", **msg):
    m = {"from": "919812345678", "id": "wamid.in1", "timestamp": "1766700000", "type": "text", "text": {"body": "hello"}, **msg}
    return {"object": "whatsapp_business_account", "entry": [{"id": "999", "changes": [{"field": "messages", "value": {
        "messaging_product": "whatsapp", "metadata": {"phone_number_id": number},
        "contacts": [{"profile": {"name": "Ravi"}, "wa_id": m.get("from", ""), "user_id": m.get("from_user_id", "")}], "messages": [m]}}]}]}


def statuses(*items, number="111"):
    return {"entry": [{"id": "999", "changes": [{"field": "messages", "value": {"metadata": {"phone_number_id": number},
                                                                                "statuses": [dict(s) for s in items]}}]}]}


def test_webhook_verify_and_signature(acct):
    c = Client()
    ok = c.get(f"{M}/whatsapp/webhook", {"hub.mode": "subscribe", "hub.verify_token": "verify-me", "hub.challenge": "42"})
    assert (ok.status_code, ok.content) == (200, b"42")
    assert c.get(f"{M}/whatsapp/webhook", {"hub.mode": "subscribe", "hub.verify_token": "no", "hub.challenge": "42"}).status_code == 403
    assert c.post(f"{M}/whatsapp/webhook", b"{}", content_type="application/json", HTTP_X_HUB_SIGNATURE_256="sha256=00").status_code == 403
    assert c.post(f"{M}/whatsapp/webhook", b"{}", content_type="application/json").status_code == 403


def test_inbound_routes_to_the_numbers_business_once(acct):
    a, _, b, _, account = acct
    assert post(inbound()).status_code == 200
    assert post(inbound()).status_code == 200  # Meta retries: same id, one message
    assert post(inbound(id="wamid.in2", type="interactive", interactive={"type": "button_reply", "button_reply": {"id": "Yes", "title": "Yes"}})).status_code == 200
    assert post(inbound(number="nobody", id="wamid.x")).status_code == 200  # unknown number: ignored
    with tenant_context(a.id):
        assert list(Message.objects.order_by("created_at").values_list("body", flat=True)) == ["hello", "Yes"]
        assert Contact.objects.get().name == "Ravi" and Contact.objects.get().phone == "+919812345678"
        assert Conversation.objects.get().last_inbound_at
    with tenant_context(b.id):
        assert not Message.objects.exists()


def test_customer_without_a_visible_number(acct):
    a, *_ = acct
    msg = inbound(id="wamid.u1", from_user_id="IN.123456")
    del msg["entry"][0]["changes"][0]["value"]["messages"][0]["from"]
    assert post(msg).status_code == 200
    with tenant_context(a.id):
        contact = Contact.objects.get()
        assert contact.phone in ("", None)
        assert ContactIdentity.objects.get(contact=contact, kind="whatsapp").value == "IN.123456"


def test_statuses_only_move_forward(acct, sent):
    a, _, _, _, account = acct
    go_live(account)
    with tenant_context(a.id):
        ravi = Contact.objects.create(tenant=a, name="Ravi", phone="+919812345678")
        conv = Conversation.objects.create(tenant=a, channel_account=account, contact=ravi, last_inbound_at=timezone.now())
        from modules.marketing.services import send_message
        m1, m2 = send_message(conv, body="one"), send_message(conv, body="two")
    assert (m1.status, m1.external_id, sent[0][0]) == ("sent", "wamid.1", "+919812345678")
    post(statuses({"id": "wamid.1", "status": "read", "timestamp": "1766700100"}, {"id": "wamid.1", "status": "delivered", "timestamp": "1766700050"},
                  {"id": "wamid.2", "status": "failed", "errors": [{"code": 131047, "title": "Re-engagement message", "error_data": {"details": "24h"}}]}))
    with tenant_context(a.id):
        m1.refresh_from_db(), m2.refresh_from_db()
    assert m1.status == "read" and m1.delivered_at and m1.read_at
    assert (m2.status, m2.error) == ("failed", "131047: Re-engagement message (24h)")


def test_template_news_from_meta(acct):
    a, _, _, _, account = acct
    go_live(account, waba="999")
    with tenant_context(a.id):
        t = Template.objects.create(tenant=a, channel_account=account, name="Diwali Offer", body="Hi {{1}}", provider_status="pending", external_id="77")
    post({"entry": [{"id": "999", "changes": [{"field": "message_template_status_update", "value": {
        "event": "REJECTED", "message_template_id": 77, "message_template_name": "diwali_offer", "message_template_language": "en",
        "reason": "INVALID_FORMAT", "rejection_info": {"reason": "Too many fill-ins", "recommendation": "Add more words"}}}]}]})
    with tenant_context(a.id):
        t.refresh_from_db()
        assert (t.provider_status, t.rejection_reason) == ("rejected", "Too many fill-ins Add more words")
        assert Notification.objects.filter(kind="marketing.template").exists()


def test_stop_and_start(acct):
    a, *_ = acct
    post(inbound(text={"body": "stop"}))
    with tenant_context(a.id):
        assert Consent.objects.get().status == "opted_out"
        reply = bot.respond(Message.objects.get())
        assert "Send START" in reply.body
    post(inbound(id="wamid.in2", text={"body": "START"}))
    with tenant_context(a.id):
        assert Consent.objects.order_by("-captured_at").first().status == "opted_in"


def test_replies_need_the_24_hour_window_else_a_template(acct, sent):
    a, ua, _, _, account = acct
    go_live(account)
    post(inbound())
    c = client_for(ua, a)
    with tenant_context(a.id):
        conv = Conversation.objects.get()
        t = Template.objects.create(tenant=a, channel_account=account, name="follow_up", body="Hi {{1}}, still keen?", language="en")
    url = f"{M}/conversations/{conv.id}/messages"
    r = c.post(url, {"body": "Thanks!"}, format="json")
    assert r.status_code in (200, 201) and (sent[-1][1]["type"], sent[-1][1]["text"]["body"]) == ("text", "Thanks!")
    with tenant_context(a.id):
        Conversation.objects.filter(id=conv.id).update(last_inbound_at=timezone.now() - timedelta(hours=25))
    assert c.post(url, {"body": "Hello?"}, format="json").status_code == 400
    assert c.post(url, {"template": str(t.id), "params": ["{name}"]}, format="json").status_code == 400  # not approved
    with tenant_context(a.id):
        Template.objects.filter(id=t.id).update(provider_status="approved")
    r = c.post(url, {"template": str(t.id), "params": ["{name}"]}, format="json")
    assert r.status_code in (200, 201), r.json()
    assert sent[-1][1] == {"type": "template", "template": {"name": "follow_up", "language": {"code": "en"},
                                                            "components": [{"type": "body", "parameters": [{"type": "text", "text": "Ravi"}]}]}}
    with tenant_context(a.id):
        assert Message.objects.filter(direction="out").order_by("-created_at").first().body == "Hi Ravi, still keen?"


def test_templates_go_to_meta_sync_back_and_delete(acct, monkeypatch):
    a, ua, _, _, account = acct
    go_live(account, waba="999")
    calls = []
    monkeypatch.setattr(wa, "create_template", lambda waba, tok, **kw: calls.append(("create", waba, kw)) or {"id": "55", "status": "PENDING"})
    monkeypatch.setattr(wa, "delete_template", lambda waba, tok, **kw: calls.append(("delete", waba, kw)))
    monkeypatch.setattr(wa, "list_templates", lambda waba, tok: [
        {"id": "55", "name": "visit_reminder", "language": "en", "status": "APPROVED"},
        {"id": "56", "name": "new_offer", "language": "hi", "status": "APPROVED", "category": "MARKETING",
         "components": [{"type": "BODY", "text": "Namaste {{1}}, {{2}} off"}]},
        {"id": "57", "name": "named", "language": "en", "status": "APPROVED", "components": [{"type": "BODY", "text": "Hi {{first_name}}"}]},
    ])
    c = client_for(ua, a)
    r = c.post(f"{M}/templates", {"channel_account": str(account.id), "name": "Visit reminder", "category": "utility", "body": "Hi {{1}}, see you on {{2}}",
                                  "variables": ["Name", "Date"], "provider_status": "pending"}, format="json")
    assert r.status_code == 201, r.json()
    assert (r.json()["external_id"], r.json()["provider_status"]) == ("55", "pending")
    assert calls[0] == ("create", "999", {"name": "visit_reminder", "language": "en", "category": "utility", "body": "Hi {{1}}, see you on {{2}}",
                                          "examples": ["Ravi", "28 Dec"]})
    assert c.post(f"{M}/whatsapp/templates/sync").json() == {"updated": 1, "added": 1}
    with tenant_context(a.id):
        assert Template.objects.get(external_id="55").provider_status == "approved"
        assert Template.objects.get(external_id="56").variables == ["Fill-in 1", "Fill-in 2"]
    with tenant_context(a.id):
        Template.objects.filter(external_id="55").update(provider_status="rejected")
    url = f"{M}/templates/{r.json()['id']}"
    assert c.patch(url, {"provider_status": "pending"}, format="json").status_code == 400  # Meta keeps the name
    assert c.patch(url, {"name": "Visit reminder 2", "provider_status": "pending"}, format="json").status_code == 200
    assert calls[-1][2]["name"] == "visit_reminder_2"
    assert c.delete(url).status_code == 204
    assert calls[-1] == ("delete", "999", {"name": "visit_reminder_2", "template_id": "55"})


def test_bulk_message_queues_then_outbox_sends(acct, sent):
    a, ua, _, _, account = acct
    go_live(account)
    with tenant_context(a.id):
        t = Template.objects.create(tenant=a, channel_account=account, name="offer", body="Hi {{1}}, {{2}}", provider_status="approved")
        yes = [Contact.objects.create(tenant=a, name=n, phone=p) for n, p in (("Ravi", "+919812345678"), ("Asha", "+919812345679"))]
        Contact.objects.create(tenant=a, name="No consent", phone="+919812345670")
        for x in yes:
            Consent.objects.create(tenant=a, contact=x, channel="whatsapp", status="opted_in", source="staff", captured_at=timezone.now())
        camp = Campaign.objects.create(tenant=a, kind="broadcast", name="Diwali", channel_account=account, template=t, variables=["{name}"])
    c = client_for(ua, a)
    assert c.post(f"{M}/campaigns/{camp.id}/send", {}, format="json").status_code == 400  # second gap empty
    c.patch(f"{M}/campaigns/{camp.id}", {"variables": ["{name}", "20% off"]}, format="json")
    r = c.post(f"{M}/campaigns/{camp.id}/send", {}, format="json")
    assert r.status_code == 200, r.json()
    assert (r.json()["status"], r.json()["counts"]["recipients"], r.json()["counts"]["skipped_no_consent"]) == ("sending", 2, 1)
    assert sent == []  # queued for the outbox
    with tenant_context(a.id):
        whatsapp_outbox(a.id, timezone.now())
        assert sorted(p["template"]["components"][0]["parameters"][0]["text"] for _, p in sent) == ["Asha", "Ravi"]
        assert set(CampaignRecipient.objects.values_list("status", flat=True)) == {"sent"}
        assert Campaign.objects.get(id=camp.id).status == "done"
    post(statuses({"id": "wamid.1", "status": "delivered", "timestamp": "1766700100"}))
    with tenant_context(a.id):
        assert sorted(CampaignRecipient.objects.values_list("status", flat=True)) == ["delivered", "sent"]


def test_scheduled_bulk_message_starts_when_due(acct, sent):
    a, ua, _, _, account = acct
    go_live(account)
    with tenant_context(a.id):
        t = Template.objects.create(tenant=a, channel_account=account, name="offer", body="Hello", provider_status="approved")
        ravi = Contact.objects.create(tenant=a, name="Ravi", phone="+919812345678")
        Consent.objects.create(tenant=a, contact=ravi, channel="whatsapp", status="opted_in", source="staff", captured_at=timezone.now())
        camp = Campaign.objects.create(tenant=a, kind="broadcast", name="Later", channel_account=account, template=t,
                                       scheduled_at=timezone.now() + timedelta(hours=1))
    assert client_for(ua, a).post(f"{M}/campaigns/{camp.id}/send", {}, format="json").json()["status"] == "scheduled"
    with tenant_context(a.id):
        whatsapp_outbox(a.id, timezone.now())
        assert sent == []
        whatsapp_outbox(a.id, timezone.now() + timedelta(hours=2))
        assert len(sent) == 1 and Campaign.objects.get(id=camp.id).status == "done"


def test_bot_rules_welcome_keyword_handover_fallback(acct):
    a, *_, account = acct
    with tenant_context(a.id):
        BotReply.objects.create(tenant=a, channel_account=account, trigger="welcome", body="Welcome to A Traders!", buttons=["Prices", "Talk to staff"])
        BotReply.objects.create(tenant=a, channel_account=account, trigger="keyword", keywords=["talk to staff"], body="Connecting you.", handover=True)
        BotReply.objects.create(tenant=a, channel_account=account, trigger="keyword", keywords=["timings", "open"], body="10 am to 8 pm.")
        BotReply.objects.create(tenant=a, channel_account=account, trigger="fallback", body="Reply Timings or Talk to staff.")

    def say(text, n):
        post(inbound(id=f"wamid.{n}", text={"body": text}))
        with tenant_context(a.id):
            r = bot.respond(Message.objects.get(external_id=f"wamid.{n}"))
            return r and r.body

    assert say("hi", 1) == "Welcome to A Traders!"
    assert say("Are you open today?", 2) == "10 am to 8 pm."
    assert say("hmm", 3) == "Reply Timings or Talk to staff."
    assert say("ok", 4) is None  # fallback at most once a day
    assert say("Talk to staff", 5) == "Connecting you."
    with tenant_context(a.id):
        assert not Conversation.objects.get().ai_enabled
    assert say("timings", 6) is None  # staff has it now


def test_ai_agent_reply_and_handover(acct, monkeypatch):
    a, *_, account = acct
    with tenant_context(a.id):
        Agent.objects.create(tenant=a, kind="chat", name="Asha", instructions="We open 10 to 8.", enabled=True)
    answers = iter(["We open at 10 am.", "Someone from the team will reply soon. [HANDOVER]"])
    seen = []
    monkeypatch.setattr(bot, "ask_claude", lambda system, msgs: seen.append((system, msgs)) or next(answers))
    post(inbound(text={"body": "when do you open"}))
    with tenant_context(a.id):
        assert bot.respond(Message.objects.get()).body == "We open at 10 am."
    assert "We open 10 to 8." in seen[0][0] and seen[0][1] == [{"role": "user", "content": "when do you open"}]
    post(inbound(id="wamid.in2", text={"body": "can I get a discount"}))
    with tenant_context(a.id):
        reply = bot.respond(Message.objects.get(external_id="wamid.in2"))
        assert reply.body == "Someone from the team will reply soon."
        assert not Conversation.objects.get().ai_enabled
    assert [m["role"] for m in seen[1][1]] == ["user", "assistant", "user"]


def test_connect_and_disconnect(acct, monkeypatch):
    a, ua, b, ub, account = acct
    monkeypatch.setattr(wa, "phone_info", lambda pn, tok: {"verified_name": "A Traders Pvt", "display_phone_number": "+91 98123 00000", "quality_rating": "GREEN"})
    monkeypatch.setattr(wa, "subscribe_app", lambda waba, tok: None)
    registered = []
    monkeypatch.setattr(wa, "register", lambda pn, tok, pin: registered.append(pin))
    monkeypatch.setattr(wa, "exchange_code", lambda code: "tok-from-code")
    c = client_for(ua, a)
    assert c.post(f"{M}/whatsapp/connect", {"waba_id": "x", "phone_number_id": "222"}, format="json").status_code == 400
    r = c.post(f"{M}/whatsapp/connect", {"waba_id": "999", "phone_number_id": "222", "access_token": "tok", "pin": "123456"}, format="json")
    assert r.status_code == 201, r.json()
    assert (r.json()["id"], r.json()["live"], r.json()["display_name"], registered) == (str(account.id), True, "A Traders Pvt", ["123456"])
    post(inbound(number="222"))  # the route moved with the number
    with tenant_context(a.id):
        assert Message.objects.count() == 1
    nums = c.get(f"{M}/whatsapp/status").json()["numbers"]
    assert [(n["phone_number_id"], n["live"]) for n in nums] == [("222", True)]
    other = client_for(ub, b).post(f"{M}/whatsapp/connect", {"waba_id": "998", "code": "abc", "phone_number_id": "222"}, format="json")
    assert other.status_code == 400  # one business per number
    assert c.post(f"{M}/whatsapp/disconnect", {"id": str(account.id)}, format="json").json()["live"] is False
    with tenant_context(a.id):
        assert not Connection.objects.filter(provider="whatsapp", status="active").exists()


def test_bot_reply_rules_are_checked(acct):
    a, ua, *_, account = acct
    c = client_for(ua, a)
    base = {"channel_account": str(account.id), "body": "Hi"}
    assert c.post(f"{M}/bot-replies", {**base, "trigger": "keyword"}, format="json").status_code == 400
    assert c.post(f"{M}/bot-replies", {**base, "trigger": "welcome", "buttons": ["a", "b", "c", "d"]}, format="json").status_code == 400
    r = c.post(f"{M}/bot-replies", {**base, "trigger": "keyword", "keywords": [" Price "]}, format="json")
    assert (r.status_code, r.json()["keywords"]) == (201, ["price"])


def test_data_deletion_callback(acct):
    payload = base64.urlsafe_b64encode(json.dumps({"user_id": "1", "algorithm": "HMAC-SHA256"}).encode()).decode().rstrip("=")
    sig = base64.urlsafe_b64encode(hmac.new(SECRET.encode(), payload.encode(), hashlib.sha256).digest()).decode().rstrip("=")
    r = Client().post(f"{M}/whatsapp/data-deletion", {"signed_request": f"{sig}.{payload}"})
    assert r.status_code == 200 and len(r.json()["confirmation_code"]) == 16
    assert Client().post(f"{M}/whatsapp/data-deletion", {"signed_request": f"AAAA.{payload}"}).status_code == 403
    assert Client().get(f"{M}/whatsapp/data-deletion", {"code": r.json()["confirmation_code"]}).status_code == 200
