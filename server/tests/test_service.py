"""L3 Field service: assignment, technician's own jobs, completion moves stock, invoices and uses an AMC visit."""

import uuid

import pytest

from core.models import Address, Contact, Notification, Role
from core.tenancy import tenant_context

from .conftest import client_for
from .test_core_api import add_member, results

S = "/api/service"


@pytest.mark.django_db
def test_job_from_assignment_to_invoice(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        role = Role.objects.create(tenant=a, name="Technician", record_scope="own",
                                   permissions=["service.job.view", "service.job.edit", "service.job.complete", "service.part.*"])
        customer, other = Contact.objects.create(tenant=a, name="Cust"), Contact.objects.create(tenant=a, name="Other")
        addr = Address.objects.create(tenant=a, contact=other, line1="1", city="Surat", state_code="24")
    tech = add_member(a, custom_role=role)
    c, t = client_for(ua, a), client_for(tech, a)
    gas = c.post("/api/items", {"name": "Gas", "kind": "goods", "track_stock": True, "sale_price_paise": 80000}, format="json").json()
    labour = c.post("/api/items", {"name": "Labour", "kind": "service", "sale_price_paise": 30000}, format="json").json()
    wh = c.post("/api/inventory/warehouses", {"name": "Main", "is_default": True}, format="json").json()
    moved = c.post("/api/inventory/moves", {"item": gas["id"], "warehouse": wh["id"], "qty": "5", "kind": "adjustment"}, format="json")
    assert moved.status_code == 201, moved.content

    plan = c.post("/api/subscriptions/plans", {"name": "AMC", "item": labour["id"], "kind": "amc", "interval": "none", "price_paise": 100,
                                               "visits_included": 1}, format="json").json()
    sub = c.post("/api/subscriptions/subscriptions", {"contact": str(customer.id), "plan": plan["id"]}, format="json").json()

    body = {"contact": str(customer.id), "kind": "amc_visit", "subscription_id": sub["id"], "technician_user_id": str(tech)}
    assert c.post(f"{S}/jobs", {**body, "address": str(addr.id)}, format="json").status_code == 400  # someone else's address
    assert c.post(f"{S}/jobs", {**body, "technician_user_id": str(uuid.uuid4())}, format="json").status_code == 400
    job = c.post(f"{S}/jobs", body, format="json").json()
    assert job["status"] == "new" and job["number"].startswith("JOB/")
    unassigned = c.post(f"{S}/jobs", {"contact": str(customer.id)}, format="json").json()
    with tenant_context(a.id):
        assert Notification.objects.filter(user_id=tech, kind="job_assigned").count() == 1
    job = c.patch(f"{S}/jobs/{job['id']}", {"scheduled_start": "2027-01-05T10:00:00+05:30", "scheduled_end": "2027-01-05T11:00:00+05:30"},
                  format="json").json()
    assert job["status"] == "scheduled"
    assert [j["id"] for j in results(c.get(f"{S}/jobs?from=2027-01-05&to=2027-01-05"))] == [job["id"]]

    assert [j["id"] for j in results(t.get(f"{S}/jobs"))] == [job["id"]]
    assert t.post(f"{S}/parts", {"job": unassigned["id"], "item": gas["id"]}, format="json").status_code == 400
    assert t.post(f"{S}/parts", {"job": job["id"], "item": gas["id"], "qty": "0"}, format="json").status_code == 400
    assert t.post(f"{S}/parts", {"job": job["id"], "item": gas["id"], "qty": "2", "billable": False}, format="json").status_code == 201
    assert t.post(f"{S}/parts", {"job": job["id"], "item": labour["id"]}, format="json").status_code == 201
    assert t.post(f"{S}/jobs/{job['id']}/complete").status_code == 400  # not started
    assert t.post(f"{S}/jobs/{job['id']}/en-route").json()["status"] == "en_route"
    assert t.post(f"{S}/jobs/{job['id']}/start").json()["status"] == "in_progress"
    done = t.post(f"{S}/jobs/{job['id']}/complete")
    assert done.status_code == 200 and done.json()["status"] == "done", done.content
    assert t.post(f"{S}/jobs/{job['id']}/complete").status_code == 400
    assert t.post(f"{S}/parts", {"job": job["id"], "item": gas["id"]}, format="json").status_code == 400

    level = results(c.get(f"/api/inventory/levels?item={gas['id']}"))[0]
    assert float(level["on_hand"]) == 3
    inv = [d for d in results(c.get("/api/accounting/documents?kind=sales_invoice")) if d["ref_type"] == "service.job"]
    assert [d["total_paise"] for d in inv] == [30000]  # labour only: the gas was not billable
    assert c.get(f"/api/subscriptions/subscriptions/{sub['id']}").json()["visits_left"] == 0
