"""L3 CRM: deals over the API, quotes with GST, discount approval, expiry job."""

import datetime
import uuid

import pytest

from core import jobs
from core.models import Address, ApprovalRule, Contact, Membership, Tenant, TimelineEvent
from core.tenancy import tenant_context

from .conftest import client_for


@pytest.fixture
def crm(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        Tenant.objects.filter(id=a.id).update(state_code="24")
        local = Contact.objects.create(tenant=a, name="Local buyer")
        Address.objects.create(tenant=a, contact=local, line1="1 Road", city="Ahmedabad", state_code="24")
        far = Contact.objects.create(tenant=a, name="Mumbai buyer")
        Address.objects.create(tenant=a, contact=far, line1="2 Road", city="Mumbai", state_code="27")
    return a, ua, client_for(ua, a), local, far


def test_deal_create_move_and_win(crm):
    a, ua, c, local, _ = crm
    deal = c.post("/api/crm/deals", {"contact": str(local.id), "title": "Website"}, format="json")
    assert deal.status_code == 201, deal.content
    deal = deal.json()
    assert (deal["stage"], deal["source"]) == ("new", "manual")
    assert c.patch(f"/api/crm/deals/{deal['id']}", {"stage": "nope"}, format="json").status_code == 400
    assert c.patch(f"/api/crm/deals/{deal['id']}", {"stage": "won"}, format="json").json()["stage_kind"] == "won"
    with tenant_context(a.id):
        assert Contact.objects.get(id=local.id).lifecycle_stage == "qualified"
        assert list(TimelineEvent.objects.filter(contact=local).order_by("occurred_at").values_list("type", flat=True)) == [
            "lead_created", "deal_stage_changed"]
    assert [d["title"] for d in c.get("/api/crm/deals?kind=won").json()["results"]] == ["Website"]
    assert c.get("/api/crm/deals?kind=open").json()["results"] == []
    assert len(c.get("/api/crm/stages").json()["results"]) == 5


def test_deal_create_in_a_stage(crm):
    _, _, c, local, _ = crm
    deal = c.post("/api/crm/deals", {"contact": str(local.id), "title": "Hot", "stage": "qualified"}, format="json").json()
    assert deal["stage"] == "qualified" and deal["qualified_at"]


def quote(c, contact, **extra):
    item = c.post("/api/items", {"name": "Chair", "sale_price_paise": 10000, "gst_rate_bp": 1800, "hsn_sac": "9401"}, format="json").json()
    body = {"contact": str(contact.id), "lines": [{"item": item["id"], "qty": "2", "discount_paise": 1000}], **extra}
    resp = c.post("/api/crm/quotes", body, format="json")
    assert resp.status_code == 201, resp.content
    return resp.json()


def test_quote_gst_inside_and_across_states(crm):
    a, _, c, local, far = crm
    q = quote(c, local)
    assert q["number"].startswith("QT/") and q["number"].endswith("/0001")
    line = q["lines"][0]
    assert (line["description"], line["hsn_sac"], line["rate_paise"]) == ("Chair", "9401", 10000)
    assert (q["place_of_supply"], q["subtotal_paise"], q["discount_paise"], q["tax_paise"], q["total_paise"]) == ("24", 19000, 1000, 3420, 22420)
    q2 = quote(c, far)
    assert q2["place_of_supply"] == "27" and q2["tax_paise"] == 3420 and q2["number"].endswith("/0002")


def test_quote_send_locks_and_accept_records_event(crm):
    a, _, c, local, _ = crm
    q = quote(c, local, valid_until="2026-01-01")
    q = c.post(f"/api/crm/quotes/{q['id']}/send").json()
    assert q["status"] == "sent" and q["issued_on"]
    assert c.patch(f"/api/crm/quotes/{q['id']}", {"terms": "x"}, format="json").status_code == 400
    assert c.delete(f"/api/crm/quotes/{q['id']}").status_code == 400
    assert c.post(f"/api/crm/quotes/{q['id']}/accept").json()["status"] == "accepted"
    with tenant_context(a.id):
        assert TimelineEvent.objects.filter(type="quote_accepted", payload__quote_id=q["id"]).exists()


def test_quote_discount_waits_for_approval(crm):
    a, ua, c, local, _ = crm
    staff = uuid.uuid4()
    with tenant_context(a.id):
        Membership.objects.create(tenant=a, user_id=staff, role="member")
        ApprovalRule.objects.create(tenant=a, kind="quote_discount")
    q = quote(client_for(staff, a), local)
    resp = client_for(staff, a).post(f"/api/crm/quotes/{q['id']}/send")
    assert resp.status_code == 202
    assert client_for(staff, a).post(f"/api/crm/quotes/{q['id']}/send").status_code == 400  # still pending
    assert c.post(f"/api/approvals/{resp.json()['approval']}/decide", {"status": "approved"}, format="json").status_code == 200
    assert c.get(f"/api/crm/quotes/{q['id']}").json()["status"] == "sent"


def test_expire_job(crm):
    a, _, c, local, _ = crm
    q = quote(c, local, valid_until="2026-01-01")
    c.post(f"/api/crm/quotes/{q['id']}/send")
    assert jobs.run(now=datetime.datetime(2026, 6, 1, tzinfo=datetime.UTC), only=["crm.expire_quotes"], tenants=[a.id]) == 0
    assert c.get(f"/api/crm/quotes/{q['id']}").json()["status"] == "expired"


def test_sales_summary(crm):
    a, ua, c, local, far = crm
    today = datetime.date.today()
    mk = lambda title, source="manual", **kw: c.post("/api/crm/deals", {"contact": str(local.id), "title": title, "source": source, **kw},
                                                    format="json").json()
    big = mk("Big", "marketing:whatsapp", value_paise=500000)
    small = mk("Small", "site:home", value_paise=100000)
    gone = mk("Gone", "marketing:whatsapp")
    mk("Open", value_paise=70000, expected_close_on=str(today))
    for d, stage in [(big, "won"), (small, "won"), (gone, "lost")]:
        assert c.patch(f"/api/crm/deals/{d['id']}", {"stage": stage, **({"lost_reason": "Price too high"} if stage == "lost" else {}),
                                                    "owner_user_id": str(ua)}, format="json").status_code == 200
    q = quote(c, local, deal=big["id"])
    assert c.post(f"/api/crm/quotes/{q['id']}/send").status_code == 200

    s = c.get("/api/crm/summary").json()
    assert s["leads"] == {"total": 4, "previous": 0}
    assert s["closed"] == {"won": 2, "won_paise": 600000, "lost": 1, "win_rate": 67, "days_to_close": 0.0}
    assert s["closed_before"]["win_rate"] is None
    assert s["open"] == {"count": 1, "value_paise": 70000, "due_this_month_paise": 70000}
    assert s["quotes_sent"] == 1
    assert s["by_owner"] == [{"owner_user_id": str(ua), "leads": 3, "quotes": 1, "won": 2, "won_paise": 600000},
                             {"owner_user_id": None, "leads": 1, "quotes": 0, "won": 0, "won_paise": 0}]
    assert {x["channel"]: (x["leads"], x["won"], x["won_paise"]) for x in s["by_source"]} == {
        "whatsapp": (2, 1, 500000), "website": (1, 1, 100000), "manual": (1, 0, 0)}
    assert [x["title"] for x in s["closing_soon"]] == ["Open"]
    assert s["lost_reasons"] == [{"reason": "Price too high", "count": 1}]

    assert c.get("/api/crm/summary?from=2026-02-01&to=2026-01-01").status_code == 400
