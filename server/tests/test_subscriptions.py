"""L3 Subscriptions: recurring billing, fee plan installments, packages with sessions, renew/expire, pause, invoices."""

import datetime

import pytest
from django.utils import timezone

from core import jobs
from core.models import Contact
from core.tenancy import tenant_context
from modules.accounting.models import Document
from modules.subscriptions.services import add_months

from .conftest import client_for

SUB = "/api/subscriptions"


@pytest.fixture
def gym(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        member = Contact.objects.create(tenant=a, name="Member")
    c = client_for(ua, a)
    item = c.post("/api/items", {"name": "Membership", "kind": "service", "gst_rate_bp": 1800}, format="json").json()
    plan = lambda **kw: c.post(f"{SUB}/plans", {"name": kw.pop("name", "Plan"), "item": item["id"], **kw}, format="json").json()  # noqa: E731
    return a, c, member, plan


def subscribe(c, member, plan, **kw):
    resp = c.post(f"{SUB}/subscriptions", {"contact": str(member.id), "plan": plan["id"], **kw}, format="json")
    assert resp.status_code == 201, resp.content
    return resp.json()


def tick(a, day):
    now = timezone.make_aware(datetime.datetime.combine(day, datetime.time(9)))
    assert jobs.run(now, only=["subscriptions.billing"], tenants=[a.id]) == 0


@pytest.mark.django_db
def test_monthly_billing_invoices_and_payment(gym):
    a, c, member, plan = gym
    monthly = plan(kind="membership", interval="month", price_paise=100000)
    today = timezone.localdate()
    sub = subscribe(c, member, monthly)
    assert sub["next_bill_on"] == str(add_months(today, 1))
    [inst] = sub["installments"]
    assert inst["status"] == "invoiced" and inst["amount_paise"] == 100000
    with tenant_context(a.id):
        doc = Document.objects.get(ref_type="subscriptions.installment", ref_id=inst["id"])
        assert (doc.status, doc.total_paise, doc.supply_type) == ("posted", 118000, "b2c")

    tick(a, today)  # idempotent
    tick(a, add_months(today, 2))  # two more months billed
    assert len(c.get(f"{SUB}/installments?subscription={sub['id']}").json()["results"]) == 3

    assert c.post(f"{SUB}/installments/{inst['id']}/pay", {"mode": "upi", "amount_paise": 118000}, format="json").json()["status"] == "paid"
    assert c.post(f"{SUB}/installments/{inst['id']}/pay", {"mode": "upi", "amount_paise": 1}, format="json").status_code == 400
    with tenant_context(a.id):
        doc.refresh_from_db()
        assert doc.amount_paid_paise == 118000

    assert c.post(f"{SUB}/subscriptions/{sub['id']}/cancel").json()["status"] == "cancelled"
    tick(a, add_months(today, 5))
    assert len(c.get(f"{SUB}/installments?subscription={sub['id']}").json()["results"]) == 3


@pytest.mark.django_db
def test_fee_plan_installments(gym):
    a, c, member, plan = gym
    fees = plan(kind="fee_plan", interval="month", price_paise=100000, installments=3)
    sub = subscribe(c, member, fees)
    rows = c.get(f"{SUB}/installments?subscription={sub['id']}").json()["results"]
    assert [x["amount_paise"] for x in rows] == [33334, 33333, 33333]
    assert [x["status"] for x in rows] == ["invoiced", "due", "due"]
    assert c.post(f"{SUB}/installments/{rows[1]['id']}/pay", {"mode": "cash", "amount_paise": 1}, format="json").status_code == 400
    assert c.post(f"{SUB}/installments/{rows[2]['id']}/waive").json()["status"] == "waived"
    assert c.post(f"{SUB}/installments", {}, format="json").status_code == 400


@pytest.mark.django_db
def test_package_sessions_renew_and_expire(gym):
    a, c, member, plan = gym
    pack = plan(kind="package", interval="none", price_paise=50000, sessions_included=2, duration_days=30)
    today = timezone.localdate()
    sub = subscribe(c, member, pack)
    assert sub["ends_on"] == str(today + datetime.timedelta(days=29)) and sub["sessions_left"] == 2
    use = lambda: c.post(f"{SUB}/subscriptions/{sub['id']}/use", {"kind": "session"}, format="json")  # noqa: E731
    assert use().json()["sessions_left"] == 1 and use().json()["sessions_left"] == 0
    assert use().status_code == 400
    assert c.post(f"{SUB}/subscriptions/{sub['id']}/use", {"kind": "visit"}, format="json").status_code == 400  # no visit limit

    tick(a, today + datetime.timedelta(days=31))  # renewed: fresh sessions, a new installment billed
    renewed = c.get(f"{SUB}/subscriptions/{sub['id']}").json()
    assert renewed["sessions_left"] == 2 and renewed["starts_on"] == str(today + datetime.timedelta(days=30))
    assert [x["status"] for x in renewed["installments"]] == ["invoiced", "invoiced"]

    assert c.patch(f"{SUB}/subscriptions/{sub['id']}", {"auto_renew": False}, format="json").status_code == 200
    assert c.patch(f"{SUB}/subscriptions/{sub['id']}", {"plan": pack["id"]}, format="json").status_code == 400
    tick(a, today + datetime.timedelta(days=61))
    assert c.get(f"{SUB}/subscriptions/{sub['id']}").json()["status"] == "expired"


@pytest.mark.django_db
def test_pause_skips_billing_and_resumes(gym):
    a, c, member, plan = gym
    monthly = plan(kind="membership", interval="month", price_paise=100000)
    today = timezone.localdate()
    sub = subscribe(c, member, monthly)
    until = add_months(today, 2)
    assert c.post(f"{SUB}/subscriptions/{sub['id']}/pause", {"until": str(until)}, format="json").json()["status"] == "paused"
    tick(a, add_months(today, 1))  # paused: nothing billed
    assert len(c.get(f"{SUB}/installments?subscription={sub['id']}").json()["results"]) == 1
    tick(a, until)  # pause over: resumes and bills from that day
    after = c.get(f"{SUB}/subscriptions/{sub['id']}").json()
    assert after["status"] == "active" and len(after["installments"]) == 2 and after["next_bill_on"] == str(add_months(until, 1))
