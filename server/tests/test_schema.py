"""Rules the database enforces on its own: tenant-bound FKs, read-only and append-only tables, enum checks,
books rules, booking overlap, marketplace sharing, webhook routing, audit log. docs/DATABASE.md section 3."""

import datetime
import uuid

import pytest
from django.db import DatabaseError, IntegrityError, connection, transaction
from django.utils import timezone

from core.models import AuditLog, Contact, InboundRoute, Item
from core.tenancy import tenant_context
from modules.accounting.models import Account, JournalEntry, JournalLine, Settings
from modules.booking.models import Resource, Service, Session
from modules.crm.models import Deal, Pipeline
from modules.marketplace.models import Message, Requirement, Response

from .conftest import make_tenant, set_role


def sql(q, params=None):
    with connection.cursor() as cur:
        cur.execute(q, params)
        return cur.fetchall() if cur.description else None


def as_app():
    sql("set local role raas_app")


def check_now():
    """Deferred constraints (composite FKs, balanced entries) fire at commit; tests never commit."""
    sql("set constraints all immediate")
    sql("set constraints all deferred")


def denied():
    return pytest.raises(DatabaseError)


def test_every_tenant_fk_has_composite_twin(db):
    missing = sql(r"""
        select con.conrelid::regclass::text || '.' || a.attname
        from pg_constraint con
        join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1]
        where con.contype = 'f' and cardinality(con.conkey) = 1 and a.attname <> 'tenant_id'
          and exists (select 1 from pg_attribute t where t.attrelid = con.conrelid and t.attname = 'tenant_id')
          and exists (select 1 from pg_attribute t where t.attrelid = con.confrelid and t.attname = 'tenant_id')
          and not exists (select 1 from pg_constraint tw where tw.conrelid = con.conrelid and tw.contype = 'f'
                          and tw.conname like '%\_tfk' and cardinality(tw.conkey) = 2 and a.attnum = any(tw.conkey))""")
    assert sorted(r[0] for r in missing) == ["marketplace_message.response_id", "marketplace_response.requirement_id"]


def test_fk_cannot_point_into_another_tenant(two_tenants):
    a, _, b, _ = two_tenants
    with tenant_context(a.id):
        asha = Contact.objects.create(tenant=a, name="Asha")
    as_app()
    with tenant_context(b.id):
        pipeline = Pipeline.default_for(b.id)
        stage = pipeline.stages.first()
        with denied(), transaction.atomic():
            Deal.objects.create(tenant=b, contact_id=asha.id, title="x", pipeline=pipeline, stage=stage)
            check_now()


def test_global_tables_are_read_only_for_app(db):
    as_app()
    assert sql("select count(*) from core_state")[0][0] > 0  # readable (loaded by core 0006)
    for q in ["insert into core_state (code, name) values ('27', 'Maharashtra')", "delete from platform_plan", "update events_listing set title = ''"]:
        with denied(), transaction.atomic():
            sql(q)


def test_ledgers_are_append_only_for_app(db):
    as_app()
    for q in ["delete from core_timelineevent", "update core_timelineevent set type = ''", "delete from core_result",
              "update core_result set value = 0", "delete from core_auditlog", "delete from inventory_stockmove",
              "update marketing_consent set status = 'opted_out'", "update platform_creditentry set credits = 0",
              "delete from platform_creditentry"]:
        with denied(), transaction.atomic():
            sql(q)
    sql("update core_result set status = status")  # status is the one correctable column


def test_enum_check_rejects_unknown_value(two_tenants):
    a, *_ = two_tenants
    with tenant_context(a.id), denied(), transaction.atomic():
        Pipeline.default_for(a.id).stages.update(kind="bogus")


def test_route_tenant_is_the_only_way_to_read_routes(two_tenants):
    a, *_ = two_tenants
    set_role("raas_owner")
    InboundRoute.objects.create(provider="whatsapp", external_id="pn-1", target_tenant=a)
    as_app()
    assert sql("select route_tenant('whatsapp', 'pn-1'), route_tenant('whatsapp', 'nope')") == [(a.id, None)]
    with denied(), transaction.atomic():
        sql("select * from core_inboundroute")


# ---------------------------------------------------------------- accounting


@pytest.fixture
def books(two_tenants):
    a, ua, *_ = two_tenants
    as_app()
    with tenant_context(a.id, ua):
        bank = Account.objects.create(tenant=a, code="1000", name="Bank", type="asset")
        sales = Account.objects.create(tenant=a, code="4000", name="Sales", type="income")
    return a, ua, bank, sales


def entry(a, bank, sales, debit, credit, day=datetime.date(2026, 12, 1)):
    e = JournalEntry.objects.create(tenant=a, number=f"J-{uuid.uuid4().hex[:6]}", entry_date=day)
    JournalLine.objects.create(tenant=a, entry=e, account=bank, debit_paise=debit)
    JournalLine.objects.create(tenant=a, entry=e, account=sales, credit_paise=credit)
    return e


def post(e):
    JournalEntry.objects.filter(id=e.id).update(status="posted", posted_at=timezone.now())


def test_posted_entry_must_balance(books):
    a, ua, bank, sales = books
    with tenant_context(a.id, ua):
        post(entry(a, bank, sales, 100_00, 100_00))
        check_now()
        with pytest.raises(IntegrityError, match="not balanced"), transaction.atomic():
            post(entry(a, bank, sales, 100_00, 90_00))
            check_now()


def test_posted_entry_is_immutable_except_review(books):
    a, ua, bank, sales = books
    with tenant_context(a.id, ua):
        e = entry(a, bank, sales, 500_00, 500_00)
        post(e)
        JournalEntry.objects.filter(id=e.id).update(reviewed_at=timezone.now(), reviewed_by=ua)
        for change in [lambda: JournalEntry.objects.filter(id=e.id).update(narration="edited"),
                       lambda: JournalEntry.objects.filter(id=e.id).delete(),
                       lambda: JournalLine.objects.filter(entry=e).update(debit_paise=1),
                       lambda: JournalLine.objects.create(tenant=a, entry=e, account=bank, debit_paise=1)]:
            with pytest.raises(DatabaseError, match="posted"), transaction.atomic():
                change()


def test_books_lock_blocks_old_dates(books):
    a, ua, bank, sales = books
    with tenant_context(a.id, ua):
        Settings.objects.create(tenant=a, books_locked_until=datetime.date(2026, 3, 31))
        entry(a, bank, sales, 1, 1, day=datetime.date(2026, 4, 1))
        with pytest.raises(DatabaseError, match="locked"), transaction.atomic():
            entry(a, bank, sales, 1, 1, day=datetime.date(2026, 3, 31))


def test_audit_log_records_changes_with_user(books):
    a, ua, bank, _ = books
    with tenant_context(a.id, ua):
        Account.objects.filter(id=bank.id).update(name="HDFC Bank")
        log = AuditLog.objects.filter(table_name="accounting_account", row_id=bank.id).order_by("created_at")
        assert [r.action for r in log] == ["insert", "update"]
        assert log.last().changes == {"name": ["Bank", "HDFC Bank"]} and log.last().user_id == ua


# ---------------------------------------------------------------- booking


def test_resource_cannot_be_double_booked(two_tenants):
    a, *_ = two_tenants
    as_app()
    with tenant_context(a.id):
        item = Item.objects.create(tenant=a, kind="service", name="Haircut")
        stylist = Resource.objects.create(tenant=a, name="Meena")
        svc = Service.objects.create(tenant=a, item=item, duration_min=30)
        start = timezone.now().replace(microsecond=0)
        slot = dict(tenant=a, service=svc, resource=stylist)
        first = Session.objects.create(**slot, starts_at=start, ends_at=start + datetime.timedelta(minutes=30))
        Session.objects.create(**slot, starts_at=start + datetime.timedelta(minutes=30), ends_at=start + datetime.timedelta(minutes=60))
        with pytest.raises(IntegrityError), transaction.atomic():
            Session.objects.create(**slot, starts_at=start + datetime.timedelta(minutes=15), ends_at=start + datetime.timedelta(minutes=45))
        Session.objects.filter(id=first.id).update(status="cancelled")
        Session.objects.create(**slot, starts_at=start, ends_at=start + datetime.timedelta(minutes=30))


# ---------------------------------------------------------------- marketplace


def test_marketplace_sharing_across_three_tenants(db):
    buyer, seller, other = (make_tenant(n) for n in ("Buyer", "Seller", "Other"))
    as_app()
    with tenant_context(buyer.id):
        req = Requirement.objects.create(tenant=buyer, posted_by=uuid.uuid4(), title="500 bags cement")
        Requirement.objects.create(tenant=buyer, posted_by=uuid.uuid4(), title="closed one", status="closed")
    with tenant_context(seller.id):
        assert list(Requirement.objects.values_list("title", flat=True)) == ["500 bags cement"]
        resp = Response.objects.create(tenant=seller, requirement=req, message="Can supply at 380/bag")
        Message.objects.create(tenant=seller, response=resp, sender_user_id=uuid.uuid4(), body="Delivery in 3 days")
    with tenant_context(other.id):
        assert Requirement.objects.count() == 1
        assert Response.objects.count() == 0 and Message.objects.count() == 0
        with denied(), transaction.atomic():
            Message.objects.create(tenant=other, response=resp, sender_user_id=uuid.uuid4(), body="spam")
    with tenant_context(buyer.id):
        assert Requirement.objects.count() == 2
        assert Response.objects.get().id == resp.id and Message.objects.count() == 1
        assert Response.objects.filter(id=resp.id).update(status="shortlisted") == 1
        Message.objects.create(tenant=buyer, response=resp, sender_user_id=uuid.uuid4(), body="Send a sample")
    with tenant_context(seller.id):
        assert Message.objects.count() == 2
