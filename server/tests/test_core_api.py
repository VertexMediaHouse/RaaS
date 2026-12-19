"""L2 core APIs: signup, members, contacts, custom fields and objects, catalog, approvals, notifications, reference data."""

import uuid

import pytest

from core import approvals
from core.models import (ApprovalRule, Connection, Contact, IndustryTemplate, Membership, Notification, Role,
                         TimelineEvent)
from core.secrets import seal
from core.tenancy import tenant_context

from .conftest import client_for


def results(resp):
    assert resp.status_code == 200, resp.content
    return resp.json()["results"]


def add_member(tenant, role="member", custom_role=None):
    uid = uuid.uuid4()
    with tenant_context(tenant.id):
        Membership.objects.create(tenant=tenant, user_id=uid, role=role, custom_role=custom_role)
    return uid


@pytest.mark.django_db
def test_signup_creates_owner_and_applies_template():
    IndustryTemplate.objects.create(key="test-garage", name="Test garage", definition={
        "object_types": [{"key": "vehicle", "label": "Vehicle", "plural_label": "Vehicles"}],
        "custom_fields": [{"entity": "object.vehicle", "key": "reg_no", "label": "Reg no", "type": "text", "required": True}],
    })
    user = uuid.uuid4()
    resp = client_for(user).post("/api/tenants", {"name": "Garage", "industry": "test-garage"}, format="json")
    assert resp.status_code == 201, resp.content
    tid = resp.json()["id"]
    me = client_for(user).get("/api/me").json()
    assert me["tenants"] == [{"id": tid, "name": "Garage", "role": "owner"}]

    class T:
        id = tid
    c = client_for(user, T)
    assert c.get("/api/tenant").json()["name"] == "Garage"
    vehicle = results(c.get("/api/object-types"))[0]
    assert c.post("/api/records", {"object_type": vehicle["id"], "title": "Car"}, format="json").status_code == 400
    assert c.post("/api/records", {"object_type": vehicle["id"], "title": "Car", "custom": {"reg_no": "GJ01AB1234"}},
                  format="json").status_code == 201
    with tenant_context(tid):
        assert TimelineEvent.objects.filter(type="tenant_created").count() == 1


def test_members_keep_one_owner_and_only_owner_grants_owner(two_tenants):
    a, ua, _, _ = two_tenants
    admin = add_member(a, "admin")
    owner_row = results(client_for(ua, a).get(f"/api/members?user_id={ua}"))[0]
    assert len(results(client_for(ua, a).get("/api/members"))) == 2  # not the other tenant's members
    assert client_for(ua, a).patch(f"/api/members/{owner_row['id']}", {"role": "admin"}, format="json").status_code == 400
    assert client_for(admin, a).post("/api/members", {"user_id": str(uuid.uuid4()), "role": "owner"}, format="json").status_code == 403
    assert client_for(ua, a).post("/api/members", {"user_id": str(uuid.uuid4()), "role": "owner"}, format="json").status_code == 201


def test_contact_phone_normalised_and_deduped(two_tenants):
    a, ua, _, _ = two_tenants
    c = client_for(ua, a)
    first = c.post("/api/contacts", {"name": "Asha", "phone": "98123 45678"}, format="json")
    assert first.json()["phone"] == "+919812345678"
    assert c.post("/api/contacts", {"name": "Copy", "phone": "+91 98123 45678"}, format="json").status_code == 400
    assert c.post("/api/contacts", {"name": "Bad", "phone": "12"}, format="json").status_code == 400


def test_contact_custom_fields_validated(two_tenants):
    a, ua, _, _ = two_tenants
    c = client_for(ua, a)
    field = {"entity": "core.contact", "key": "birthday", "label": "Birthday", "type": "date"}
    assert c.post("/api/custom-fields", field, format="json").status_code == 201
    assert c.post("/api/custom-fields", field, format="json").status_code == 409  # unique (tenant, entity, key)
    assert c.post("/api/contacts", {"name": "X", "custom": {"birthday": "not a date"}}, format="json").status_code == 400
    assert c.post("/api/contacts", {"name": "X", "custom": {"nope": 1}}, format="json").status_code == 400
    assert c.post("/api/contacts", {"name": "X", "custom": {"birthday": "1990-05-01"}}, format="json").status_code == 201


def test_contact_merge_moves_history(two_tenants):
    a, ua, _, _ = two_tenants
    c = client_for(ua, a)
    win = c.post("/api/contacts", {"name": "Asha", "tags": ["vip"]}, format="json").json()
    lose = c.post("/api/contacts", {"name": "Asha P", "email": "asha@example.com", "tags": ["gym"]}, format="json").json()
    with tenant_context(a.id):
        TimelineEvent.objects.create(tenant=a, contact_id=lose["id"], module="test", type="visit")
    merged = c.post(f"/api/contacts/{win['id']}/merge", {"other": lose["id"]}, format="json").json()
    assert merged["email"] == "asha@example.com" and merged["tags"] == ["gym", "vip"]
    assert c.get(f"/api/contacts/{lose['id']}").status_code == 404
    assert [e["type"] for e in c.get(f"/api/contacts/{win['id']}/timeline").json()] == ["contact_merged", "visit"]
    assert c.post("/api/contacts", {"name": "Again", "email": "asha@example.com"}, format="json").status_code == 400


def test_custom_role_limits_actions_and_records(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        role = Role.objects.create(tenant=a, name="Sales rep", permissions=["core.contact.*"], record_scope="own")
    rep = add_member(a, custom_role=role)
    with tenant_context(a.id):
        Contact.objects.create(tenant=a, name="Mine", owner_user_id=rep)
        Contact.objects.create(tenant=a, name="Theirs", owner_user_id=ua)
    assert [c["name"] for c in results(client_for(rep, a).get("/api/contacts"))] == ["Mine"]
    assert len(results(client_for(ua, a).get("/api/contacts"))) == 2
    assert client_for(rep, a).get("/api/items").status_code == 403


def test_item_price_uses_pricelist(two_tenants):
    a, ua, _, _ = two_tenants
    c = client_for(ua, a)
    item = c.post("/api/items", {"name": "Haircut", "kind": "service", "sale_price_paise": 50000}, format="json").json()
    pl = c.post("/api/pricelists", {"name": "Members"}, format="json").json()
    c.post("/api/pricelist-items", {"pricelist": pl["id"], "item": item["id"], "price_paise": 40000}, format="json")
    c.post("/api/pricelist-items", {"pricelist": pl["id"], "item": item["id"], "min_qty": "5", "price_paise": 35000}, format="json")
    contact = c.post("/api/contacts", {"name": "Member", "pricelist": pl["id"]}, format="json").json()
    price = lambda q: c.get(f"/api/items/{item['id']}/price", q).json()["price_paise"]  # noqa: E731
    assert price({}) == 50000
    assert price({"contact": contact["id"]}) == 40000
    assert price({"contact": contact["id"], "qty": "6"}) == 35000


def test_delete_in_use_is_conflict(two_tenants):
    a, ua, _, _ = two_tenants
    c = client_for(ua, a)
    ot = c.post("/api/object-types", {"key": "pet", "label": "Pet", "plural_label": "Pets"}, format="json").json()
    assert c.post("/api/records", {"object_type": ot["id"], "title": "Tommy"}, format="json").status_code == 201
    assert c.delete(f"/api/object-types/{ot['id']}").status_code == 409


def test_approval_flow(two_tenants):
    a, ua, _, _ = two_tenants
    staff = add_member(a)
    with tenant_context(a.id):
        ApprovalRule.objects.create(tenant=a, kind="expense", min_amount_paise=100000)
        assert approvals.request(a.id, kind="expense", title="Small", ref_type="test", ref_id=uuid.uuid4(),
                                 amount_paise=500, requested_by=staff) is None
        big = approvals.request(a.id, kind="expense", title="Laptop", ref_type="test", ref_id=uuid.uuid4(),
                                amount_paise=5000000, requested_by=staff)
    # the owner is notified, the requester cannot decide, the owner can
    assert [n["title"] for n in results(client_for(ua, a).get("/api/notifications?unread=1"))] == ["Approval needed: Laptop"]
    assert client_for(staff, a).post(f"/api/approvals/{big.id}/decide", {"status": "approved"}, format="json").status_code == 403
    resp = client_for(ua, a).post(f"/api/approvals/{big.id}/decide", {"status": "approved"}, format="json")
    assert resp.json()["status"] == "approved"
    assert client_for(ua, a).post(f"/api/approvals/{big.id}/decide", {"status": "rejected"}, format="json").status_code == 400
    assert client_for(ua, a).post("/api/approvals", {}, format="json").status_code == 405
    with tenant_context(a.id):
        assert Notification.objects.filter(user_id=staff, kind="approval_decided").count() == 1
    assert client_for(staff, a).post("/api/notifications/read-all").json() == {"updated": 1}


def test_connection_secret_never_returned(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        Connection.objects.create(tenant=a, provider="test", secret_enc=seal({"token": "x"}))
    row = results(client_for(ua, a).get("/api/connections"))[0]
    assert "secret_enc" not in row and row["provider"] == "test"
    assert client_for(ua, a).post("/api/connections", {"provider": "x"}, format="json").status_code == 405


def test_reference_data_needs_sign_in_only(db):
    user = uuid.uuid4()
    states = client_for(user).get("/api/ref/states").json()
    assert {"code": "24", "name": "Gujarat"} in states
    assert any(u["code"] == "KGS" for u in client_for(user).get("/api/ref/units").json())


def test_other_tenant_rows_are_404(two_tenants):
    a, ua, b, ub = two_tenants
    theirs = client_for(ub, b).post("/api/contacts", {"name": "B only"}, format="json").json()
    assert client_for(ua, a).get(f"/api/contacts/{theirs['id']}").status_code == 404
    assert client_for(ua, a).patch(f"/api/contacts/{theirs['id']}", {"name": "x"}, format="json").status_code == 404



def test_bad_filter_value_is_400(two_tenants):
    a, ua, _, _ = two_tenants
    assert client_for(ua, a).get("/api/contacts?owner_user_id=nonsense").status_code == 400
