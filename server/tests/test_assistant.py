"""L4 assistant: Claude reads the business through the asker's own API access; threads replay exactly; failures store
nothing. The Claude API is faked: no network, no key needed."""

import json

import pytest

from core.models import Contact, Role
from core.tenancy import tenant_context
from modules.assistant import views
from modules.assistant.models import Message

from .conftest import client_for
from .test_core_api import add_member


class Block(dict):
    def to_dict(self):
        return dict(self)


class Resp:
    def __init__(self, stop_reason, *blocks):
        self.stop_reason, self.content = stop_reason, [Block(b) for b in blocks]


def text(t):
    return {"type": "text", "text": t}


def call(id_, path, **params):
    return {"type": "tool_use", "id": id_, "name": "read", "input": {"path": path, "params": params}}


class FakeClaude:
    """Plays the scripted responses in order and keeps every request."""

    def __init__(self, script, api_key="test-key"):
        self.script, self.requests = list(script), []
        self.api_key, self.auth_token, self.credentials = api_key, None, None
        self.beta = self.messages = self

    def create(self, **kw):
        self.requests.append(json.loads(json.dumps(kw)))  # a copy, as sent
        return self.script.pop(0)


@pytest.fixture
def claude(monkeypatch):
    def use(*script, api_key="test-key"):
        fake = FakeClaude(script, api_key)
        monkeypatch.setattr(views.anthropic, "Anthropic", lambda **kw: fake)
        return fake

    return use


def results(request):
    """tool_use_id -> (content, is_error) of the tool results in the last message of a request."""
    return {r["tool_use_id"]: (r["content"], r["is_error"]) for r in request["messages"][-1]["content"]}


@pytest.mark.django_db
def test_reads_as_the_asker_and_replays_exactly(two_tenants, claude):
    a, ua, b, ub = two_tenants
    with tenant_context(a.id):
        Contact.objects.create(tenant=a, name="Asha Mehta")
    with tenant_context(b.id):
        Contact.objects.create(tenant=b, name="Other Business Customer")
    c = client_for(ua, a)
    thread = c.post("/api/assistant/threads", {}, format="json").json()

    fake = claude(
        Resp("tool_use", call("t1", "contacts", q="")),
        Resp("tool_use", call("t2", "hrms/employees"), call("t3", "../dev/token"), call("t4", "dashboard", format="api")),
        Resp("end_turn", text("You have 1 contact: Asha Mehta.")),
    )
    r = c.post(f"/api/assistant/threads/{thread['id']}/messages", {"body": "Who are my customers?"}, format="json")
    assert r.status_code == 200, r.content
    assert (r.json()["reply"], r.json()["answered"]) == ("You have 1 contact: Asha Mehta.", True)
    assert [m["role"] for m in r.json()["messages"]] == ["user", "assistant"]

    first = fake.requests[0]["messages"][0]["content"]
    assert first[0]["text"].startswith("Today is ") and first[1]["text"] == "Who are my customers?"
    out, err = results(fake.requests[1])["t1"]
    assert not err and "Asha Mehta" in out and "Other Business" not in out  # RLS: tenant A only
    second = results(fake.requests[2])
    assert second["t2"][1] and second["t3"][1]  # not on the list: refused before any view runs
    assert not second["t4"][1] and json.loads(second["t4"][0])["from"]  # ?format= dropped: JSON, not the browsable page

    rows = list(Message.objects.order_by("seq").values_list("seq", "role"))
    assert rows == [(0, "user"), (1, "assistant"), (2, "tool"), (3, "assistant"), (4, "tool"), (5, "assistant")]
    assert c.get("/api/assistant/threads").json()["results"][0]["title"] == "Who are my customers?"

    # The next question replays the stored thread byte for byte, with the same system prompt and tools.
    fake2 = claude(Resp("end_turn", text("Still one.")))
    c.post(f"/api/assistant/threads/{thread['id']}/messages", {"body": "And now?"}, format="json")
    sent = fake2.requests[0]
    answer = {"role": "assistant", "content": [text("You have 1 contact: Asha Mehta.")]}
    assert sent["messages"][:6] == fake.requests[2]["messages"] + [answer]
    assert (sent["system"], sent["tools"]) == (fake.requests[0]["system"], fake.requests[0]["tools"])
    assert len(c.get(f"/api/assistant/threads/{thread['id']}/messages").json()) == 4

    # Tenant B cannot open A's thread.
    assert client_for(ub, b).get(f"/api/assistant/threads/{thread['id']}/messages").status_code == 404


@pytest.mark.django_db
def test_scope_privacy_and_failures(two_tenants, claude):
    a, ua, b, ub = two_tenants
    owner = client_for(ua, a)
    with tenant_context(a.id):
        buyer = Contact.objects.create(tenant=a, name="Buyer")
        role = Role.objects.create(tenant=a, name="Rep", permissions=["crm.deal.*", "assistant.*"], record_scope="own")
    rep = add_member(a, custom_role=role)
    owner.post("/api/crm/deals", {"contact": str(buyer.id), "title": "Owner's deal"}, format="json")
    owner.post("/api/crm/deals", {"contact": str(buyer.id), "title": "Rep's deal", "owner_user_id": str(rep)}, format="json")
    c = client_for(rep, a)
    thread = c.post("/api/assistant/threads", {}, format="json").json()
    url = f"/api/assistant/threads/{thread['id']}/messages"

    fake = claude(Resp("tool_use", call("d", "crm/deals"), call("k", "contacts")), Resp("end_turn", text("One deal.")))
    assert c.post(url, {"body": "My deals?"}, format="json").status_code == 200
    got = results(fake.requests[1])
    assert "Rep's deal" in got["d"][0] and "Owner's deal" not in got["d"][0]  # own records only, as on screen
    assert got["k"][1] and got["k"][0].startswith("HTTP 403")  # no contacts permission
    assert Message.objects.count() == 4  # the refused read did not undo the question

    # A chat is private, also from the owner.
    assert owner.get(url).status_code == 404
    assert owner.get("/api/assistant/threads").json()["results"] == []

    # Failures store nothing, so the thread stays valid.
    claude(Resp("refusal", text("")))
    assert c.post(url, {"body": "x"}, format="json").status_code == 502
    claude(Resp("tool_use", call("z", "crm/deals")), api_key=None)
    assert c.post(url, {"body": "x"}, format="json").status_code == 503
    assert Message.objects.count() == 4
    assert c.post(url, {"body": "  "}, format="json").status_code == 400

    # Too many steps: the reads are kept (thread ends on tool results, still valid), the person is told.
    claude(*[Resp("tool_use", call(f"s{i}", "crm/deals")) for i in range(views.MAX_STEPS)])
    r = c.post(url, {"body": "Loop"}, format="json").json()
    assert r["answered"] is False and Message.objects.count() == 4 + 1 + 2 * views.MAX_STEPS
