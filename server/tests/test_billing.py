"""L4 platform billing: plan price plus result fees for the period; read only for the business; owners and admins only."""

import datetime

import pytest
from django.db import DatabaseError, connection, transaction
from django.utils import timezone

from core.events import record
from core.models import Contact, Result
from core.tenancy import tenant_context
from modules.platform.models import Plan, PlanFee, Subscription

from .conftest import client_for, set_role
from .test_core_api import add_member


def counted(tenant, metric="qualified_lead", when=None, status="counted"):
    with tenant_context(tenant.id):
        contact = Contact.objects.create(tenant=tenant, name="Lead")
        event = record(tenant_id=tenant.id, module="crm", type="deal_stage_changed", contact=contact)
        Result.objects.create(tenant=tenant, module="marketing", metric=metric, unit="lead", contact=contact, source_event=event,
                              occurred_at=when or timezone.now(), status=status)


@pytest.mark.django_db
def test_billing_period_usage_and_fees(two_tenants):
    a, ua, b, ub = two_tenants
    today = timezone.localdate()
    start = today - datetime.timedelta(days=3)
    connection.cursor().execute("reset role")  # the operator writes plans and subscriptions
    plan = Plan.objects.create(name="Growth", monthly_price_paise=499900)
    PlanFee.objects.create(plan=plan, metric="marketing.qualified_lead", fee_paise=15000)
    Plan.objects.create(name="Old", monthly_price_paise=1, is_active=False)
    with tenant_context(a.id):
        Subscription.objects.create(tenant=a, plan=plan, status="active", period_start=start, period_end=start + datetime.timedelta(days=29))
    set_role("raas_app")

    counted(a)
    counted(a)
    counted(a, status="void")  # voided results are not charged
    counted(a, when=timezone.now() - datetime.timedelta(days=10))  # before the period
    counted(a, metric="meeting_booked")  # no fee on the plan: listed, free
    counted(b)  # another business

    d = client_for(ua, a).get("/api/billing").json()
    assert d["plan"]["name"] == "Growth" and d["period"] == {"from": str(start), "to": str(start + datetime.timedelta(days=29))}
    assert d["usage"] == [
        {"metric": "marketing.meeting_booked", "count": 1, "fee_paise": 0, "amount_paise": 0},
        {"metric": "marketing.qualified_lead", "count": 2, "fee_paise": 15000, "amount_paise": 30000},
    ]
    assert (d["plan_paise"], d["result_fees_paise"], d["total_paise"]) == (499900, 30000, 529900)
    assert [p["name"] for p in client_for(ua, a).get("/api/billing/plans").json()] == ["Growth"]

    # No subscription: this month's usage, nothing to pay
    d = client_for(ub, b).get("/api/billing").json()
    assert (d["subscription"], d["total_paise"], d["usage"][0]["count"]) == (None, 0, 1)
    assert d["period"]["from"] == str(today.replace(day=1))

    # A plain member does not see what the business pays
    assert client_for(add_member(a), a).get("/api/billing").status_code == 403


@pytest.mark.django_db
def test_business_cannot_change_its_subscription(two_tenants):
    a, ua, _, _ = two_tenants
    connection.cursor().execute("reset role")
    plan = Plan.objects.create(name="Growth", monthly_price_paise=499900)
    with tenant_context(a.id):
        Subscription.objects.create(tenant=a, plan=plan, period_start=timezone.localdate(), period_end=timezone.localdate())
    set_role("raas_app")
    with tenant_context(a.id), pytest.raises(DatabaseError), transaction.atomic():
        Subscription.objects.update(status="active")
