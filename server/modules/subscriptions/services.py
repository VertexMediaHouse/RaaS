"""Subscriptions: installments (the bill schedule), billing job, renewals, pause, sessions.

Open points (docs/DECISIONS.md): plan prices and installment amounts are pre-tax, like item rates (accounting adds GST on
the invoice); a fee plan's price is the total fee, split evenly into its installments (remainder on the first); a paused
subscription is not billed for the paused time."""

import calendar
import datetime

from rest_framework.exceptions import ValidationError

from core.events import record

from .models import Installment, Subscription

MONTHS = {"month": 1, "quarter": 3, "year": 12}


def add_months(day, n):
    y, m = divmod(day.month - 1 + n, 12)
    y, m = day.year + y, m + 1
    return day.replace(year=y, month=m, day=min(day.day, calendar.monthrange(y, m)[1]))


def step(plan, day, times=1):
    return add_months(day, MONTHS[plan.interval] * plan.interval_count * times)


def _event(sub, type, user_id=None, **payload):
    record(tenant_id=sub.tenant_id, module="subscriptions", type=type, contact=sub.contact, actor_user_id=user_id,
           payload={"subscription_id": str(sub.id), "plan": sub.plan.name, **payload})


def _installment(sub, due_on, amount_paise):
    return Installment.objects.create(tenant_id=sub.tenant_id, subscription=sub, due_on=due_on, amount_paise=amount_paise)


def _allowances(sub):
    sub.sessions_left, sub.visits_left = sub.plan.sessions_included, sub.plan.visits_included


def start(sub, today, *, user_id=None):
    """Fill the plan's allowances and dates, lay out the schedule, bill what is due today."""
    plan = sub.plan
    _allowances(sub)
    if plan.duration_days and not sub.ends_on:
        sub.ends_on = sub.starts_on + datetime.timedelta(days=plan.duration_days - 1)
    if plan.kind == "fee_plan" and plan.installments:
        share, rest = divmod(plan.price_paise, plan.installments)
        for i in range(plan.installments):
            _installment(sub, step(plan, sub.starts_on, i) if plan.interval != "none" else sub.starts_on, share + (rest if i == 0 else 0))
    elif plan.interval == "none":
        _installment(sub, sub.starts_on, plan.price_paise)
    else:
        sub.next_bill_on = sub.starts_on
    sub.save()
    _event(sub, "subscription_started", user_id, kind=plan.kind)
    bill(sub, today)
    return sub


def bill(sub, today):
    """Recurring plans: one installment per period up to today (within ends_on). Then every due installment is announced
    as `subscriptions.installment_due` (accounting invoices it) and marked invoiced."""
    plan = sub.plan
    if sub.status == "active" and sub.next_bill_on and plan.interval != "none":
        while sub.next_bill_on <= today and (not sub.ends_on or sub.next_bill_on <= sub.ends_on):
            _installment(sub, sub.next_bill_on, plan.price_paise)
            sub.next_bill_on = step(plan, sub.next_bill_on)
        sub.save(update_fields=["next_bill_on", "updated_at"])
    if sub.status not in ("active", "paused"):
        return
    for inst in sub.installments.filter(status="due", due_on__lte=today).order_by("due_on"):
        inst.status = "invoiced"
        inst.save(update_fields=["status", "updated_at"])
        _event(sub, "installment_due", installment_id=str(inst.id), due_on=str(inst.due_on), rate_paise=inst.amount_paise,
               item_id=str(plan.item_id), description=f"{plan.name}, due {inst.due_on:%d %b %Y}")


def pay(inst, *, mode, amount_paise, reference="", user_id=None):
    """The installment is settled; accounting receives the money against its invoice (any excess stays as an advance)."""
    if inst.status != "invoiced":
        raise ValidationError("Not billed yet" if inst.status == "due" else f"Installment is {inst.status}")
    inst.status = "paid"
    inst.save(update_fields=["status", "updated_at"])
    _event(inst.subscription, "installment_paid", user_id, installment_id=str(inst.id), mode=mode, amount_paise=amount_paise,
           reference=reference)
    return inst


def waive(inst, *, user_id=None):
    if inst.status != "due":
        raise ValidationError("Only an installment not yet billed can be waived")  # credit notes for billed ones: not decided
    inst.status = "waived"
    inst.save(update_fields=["status", "updated_at"])
    _event(inst.subscription, "installment_waived", user_id, installment_id=str(inst.id))
    return inst


def pause(sub, until, today, *, user_id=None):
    if sub.status != "active":
        raise ValidationError(f"Subscription is {sub.status}")
    if until <= today:
        raise ValidationError({"until": "Pick a later date"})
    sub.status, sub.paused_until = "paused", until
    sub.save(update_fields=["status", "paused_until", "updated_at"])
    _event(sub, "subscription_paused", user_id, until=str(until))
    return sub


def resume(sub, today, *, user_id=None):
    """Billing restarts from today. Whether paused days extend a fixed end date is not decided: they do not."""
    if sub.status != "paused":
        raise ValidationError(f"Subscription is {sub.status}")
    if sub.next_bill_on and sub.next_bill_on < today:
        sub.next_bill_on = today
    sub.status, sub.paused_until = "active", None
    sub.save(update_fields=["status", "paused_until", "next_bill_on", "updated_at"])
    _event(sub, "subscription_resumed", user_id)
    return sub


def cancel(sub, *, user_id=None):
    if sub.status in ("cancelled", "expired"):
        raise ValidationError(f"Subscription is {sub.status}")
    sub.status, sub.auto_renew, sub.next_bill_on = "cancelled", False, None
    sub.save(update_fields=["status", "auto_renew", "next_bill_on", "updated_at"])
    sub.installments.filter(status="due").update(status="waived")
    _event(sub, "subscription_cancelled", user_id)
    return sub


def use_session(sub, *, user_id=None, kind="session"):
    sub = Subscription.objects.select_for_update(of=("self",)).select_related("plan", "contact").get(id=sub.id)  # two uses at once
    field = "sessions_left" if kind == "session" else "visits_left"
    left = getattr(sub, field)
    if sub.status != "active":
        raise ValidationError(f"Subscription is {sub.status}")
    if left is None:
        raise ValidationError(f"The plan has no {kind} limit")
    if left <= 0:
        raise ValidationError(f"No {kind}s left")
    Subscription.objects.filter(id=sub.id).update(**{field: left - 1})
    sub.refresh_from_db()
    _event(sub, f"{kind}_used", user_id, left=left - 1)
    return sub


def renew_or_expire(sub, today):
    """A fixed-length subscription past its end: renew for another term (new installment, fresh allowances) or expire."""
    if sub.status != "active" or not sub.ends_on or sub.ends_on >= today:
        return
    plan = sub.plan
    if sub.auto_renew and plan.duration_days and plan.archived_at is None:
        sub.starts_on = sub.ends_on + datetime.timedelta(days=1)
        sub.ends_on = sub.starts_on + datetime.timedelta(days=plan.duration_days - 1)
        _allowances(sub)
        sub.save()
        _installment(sub, sub.starts_on, plan.price_paise)
        _event(sub, "subscription_renewed", ends_on=str(sub.ends_on))
    else:
        sub.status = "expired"
        sub.save(update_fields=["status", "updated_at"])
        _event(sub, "subscription_expired")
