import uuid

import pytest
from django.db import DatabaseError, connection, transaction

from core.models import Contact, Membership
from core.tenancy import tenant_context

from .conftest import client_for


def test_health(client, db):
    assert client.get("/api/health").json() == {"status": "ok", "db": True}


def test_every_tenant_table_has_forced_rls(db):
    with connection.cursor() as cur:
        cur.execute(
            """select c.relname, c.relrowsecurity, c.relforcerowsecurity
               from pg_class c join pg_namespace n on n.oid = c.relnamespace
               where n.nspname = 'public' and c.relkind = 'r'
                 and (exists (select 1 from information_schema.columns
                              where table_schema = 'public' and table_name = c.relname and column_name = 'tenant_id')
                      or c.relname = 'core_tenant')"""
        )
        rows = cur.fetchall()
    assert rows
    assert [r[0] for r in rows if not (r[1] and r[2])] == []


def test_rls_isolates_tenants_as_app_role(two_tenants):
    a, _, b, _ = two_tenants
    with tenant_context(a.id):
        Contact.objects.create(tenant=a, name="Asha")
    with tenant_context(b.id):
        Contact.objects.create(tenant=b, name="Bala")

    with connection.cursor() as cur:
        cur.execute("set local role raas_app")
    assert Contact.objects.count() == 0  # no context, no rows
    with tenant_context(a.id):
        assert list(Contact.objects.values_list("name", flat=True)) == ["Asha"]
        with pytest.raises(DatabaseError), transaction.atomic():
            Contact.objects.create(tenant=b, name="Sneaky")


def test_api_requires_auth(client, db):
    assert client.get("/api/contacts").status_code == 401


def test_api_rejects_non_member_tenant(two_tenants):
    _, ua, b, _ = two_tenants
    assert client_for(ua, b).get("/api/contacts").status_code == 403


def test_api_member_sees_only_own_contacts(two_tenants):
    a, ua, b, ub = two_tenants
    assert client_for(ua, a).post("/api/contacts", {"name": "Asha", "phone": "+919812345678"}, format="json").status_code == 201
    assert client_for(ub, b).post("/api/contacts", {"name": "Bala"}, format="json").status_code == 201
    assert [c["name"] for c in client_for(ua, a).get("/api/contacts").json()["results"]] == ["Asha"]
    assert client_for(ua, a).get("/api/contacts?q=bala").json()["results"] == []


def test_me_lists_memberships_without_tenant_header(two_tenants):
    a, ua, _, _ = two_tenants
    body = client_for(ua).get("/api/me").json()
    assert body["tenants"] == [{"id": str(a.id), "name": "A Traders", "city": "", "industry": "", "role": "owner", "display_name": ""}]


def test_me_hides_disabled_memberships(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        Membership.objects.filter(user_id=ua).update(status="disabled")
    assert client_for(ua).get("/api/me").json()["tenants"] == []


def test_timeline_of_other_tenant_contact_is_404(two_tenants):
    a, ua, b, _ = two_tenants
    with tenant_context(b.id):
        other = Contact.objects.create(tenant=b, name="Bala")
    assert client_for(ua, a).get(f"/api/contacts/{other.id}/timeline").status_code == 404
    assert client_for(ua, a).get(f"/api/contacts/{uuid.uuid4()}/timeline").status_code == 404
