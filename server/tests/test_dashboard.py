"""L4 dashboard: one call, a section per module, attention items, permissions and record scope, tenant isolation."""

import datetime
import uuid

import pytest
from django.utils import timezone

from core.models import Approval, Role
from core.tenancy import tenant_context
from modules.crm.models import Deal

from .conftest import client_for
from .test_accounting import books, invoice, post  # noqa: F401  (books is a fixture)
from .test_core_api import add_member


def kinds(body):
    return [a["kind"] for a in body["attention"]]


@pytest.mark.django_db
def test_dashboard_sections_and_attention(books):
    a, ua, c, buyer, vendor, _, item = books
    today = timezone.localdate()
    span = f"?from={today - datetime.timedelta(days=6)}&to={today}"

    # CRM: a WhatsApp lead left at the first stage for two days, a website lead, a won deal
    old = c.post("/api/crm/deals", {"contact": str(buyer.id), "title": "Old", "source": "marketing:whatsapp"}, format="json").json()
    c.post("/api/crm/deals", {"contact": str(buyer.id), "title": "Form", "source": "site:home"}, format="json")
    won = c.post("/api/crm/deals", {"contact": str(vendor.id), "title": "Big", "value_paise": 500000}, format="json").json()
    assert c.patch(f"/api/crm/deals/{won['id']}", {"stage": "won"}, format="json").status_code == 200
    with tenant_context(a.id):
        Deal.objects.filter(id=old["id"]).update(created_at=timezone.now() - datetime.timedelta(days=2))

    # Accounting: a posted invoice ten days past due, nothing paid
    doc = post(c, invoice(c, buyer, item, due_on=str(today - datetime.timedelta(days=10))))

    # Inventory: a reorder level with no stock at all
    wh = c.post("/api/inventory/warehouses", {"name": "Main"}, format="json").json()
    assert c.post("/api/inventory/item-settings", {"item": item["id"], "warehouse": wh["id"], "reorder_level": "5"},
                  format="json").status_code == 201

    # Tasks: one of mine overdue. Support: a ticket nobody has. Approvals: a request from someone else.
    c.post("/api/tasks/tasks", {"title": "Call back", "assignee_user_id": str(ua),
                                "due_at": (timezone.now() - datetime.timedelta(hours=3)).isoformat()}, format="json")
    c.post("/api/support/tickets", {"contact": str(buyer.id), "subject": "Broken"}, format="json")
    other = add_member(a)
    with tenant_context(a.id):
        Approval.objects.create(tenant=a, kind="expense", title="Taxi", amount_paise=90000, requested_by=other,
                                ref_type="accounting.document", ref_id=uuid.uuid4())

    resp = c.get(f"/api/dashboard{span}")
    assert resp.status_code == 200, resp.content
    d = resp.json()
    assert d["crm"]["leads"] == {"total": 3, "previous": 0, "by_channel": {"whatsapp": 1, "website": 1, "manual": 1}}
    assert d["crm"]["won"] == {"count": 1, "value_paise": 500000, "average_paise": 500000}
    assert (d["crm"]["open"]["count"], d["crm"]["waiting"]) == (2, 1)
    assert {s["key"]: s["count"] for s in d["crm"]["by_stage"]} == {"new": 2, "won": 1}
    assert [x["title"] for x in d["crm"]["latest"]] == ["Big", "Form", "Old"]
    assert d["accounting"]["receivable"] == {"open": 1, "due_paise": doc["total_paise"], "overdue": 1,
                                             "overdue_paise": doc["total_paise"]}
    assert d["inventory"]["low_stock"]["count"] == 1
    assert d["tasks"]["mine"] == {"open": 1, "overdue": 1, "today": 0}
    assert d["support"]["tickets"] == {"open": 1, "unassigned": 1, "overdue": 0}
    assert (d["approvals"]["waiting"], d["approvals"]["amount_paise"]) == (1, 90000)
    assert kinds(d) == ["approvals", "crm.waiting", "tasks.overdue", "support.tickets", "accounting.overdue",
                        "inventory.low_stock"]  # app order (settings.INSTALLED_APPS)
    overdue = next(x for x in d["attention"] if x["kind"] == "accounting.overdue")
    assert (overdue["ref_id"], overdue["body"]) == (doc["id"], "10 days overdue")

    # The days before the period: the old lead is outside a period that starts today
    d = c.get(f"/api/dashboard?from={today}&to={today}").json()
    assert (d["crm"]["leads"]["total"], d["previous"]["from"]) == (2, str(today - datetime.timedelta(days=1)))


@pytest.mark.django_db
def test_dashboard_permissions_scope_and_tenants(two_tenants):
    a, ua, b, ub = two_tenants
    c = client_for(ua, a)
    with tenant_context(a.id):
        from core.models import Contact
        buyer = Contact.objects.create(tenant=a, name="Buyer")
        role = Role.objects.create(tenant=a, name="Rep", permissions=["crm.deal.*"], record_scope="own")
    rep = add_member(a, custom_role=role)
    c.post("/api/crm/deals", {"contact": str(buyer.id), "title": "Owner's"}, format="json")
    c.post("/api/crm/deals", {"contact": str(buyer.id), "title": "Rep's", "owner_user_id": str(rep)}, format="json")

    d = client_for(rep, a).get("/api/dashboard").json()
    assert set(d) == {"from", "to", "previous", "attention", "crm"}  # no money, stock, tickets or approvals
    assert [x["title"] for x in d["crm"]["latest"]] == ["Rep's"]

    d = client_for(ub, b).get("/api/dashboard").json()
    assert (d["crm"]["leads"]["total"], d["crm"]["latest"], d["attention"]) == (0, [], [])

    assert c.get("/api/dashboard?from=2026-12-10&to=2026-12-01").status_code == 400
    assert c.get("/api/dashboard?from=2020-01-01&to=2026-12-01").status_code == 400
    assert c.get("/api/dashboard?from=junk").status_code == 400
