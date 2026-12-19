"""Memberships, packages, fee plans, retainers and AMC contracts that customers pay for repeatedly."""

from django.db import models

from core.models import Contact, Item, Ref, TenantModel, Updated, enum, paise


class Plan(TenantModel):
    name = models.CharField(max_length=100)
    item = models.ForeignKey(Item, on_delete=models.RESTRICT, related_name="+")
    kind = enum("membership package fee_plan retainer amc")
    interval = enum("month quarter year none", default="month")
    interval_count = models.PositiveSmallIntegerField(default=1)
    price_paise = paise()
    sessions_included = models.PositiveIntegerField(null=True, blank=True)
    visits_included = models.PositiveIntegerField(null=True, blank=True, help_text="AMC visits")
    duration_days = models.PositiveIntegerField(null=True, blank=True, help_text="Fixed-length packages")
    installments = models.PositiveSmallIntegerField(null=True, blank=True, help_text="Fee plans")
    archived_at = models.DateTimeField(null=True, blank=True)


class Subscription(TenantModel, Updated):
    contact = models.ForeignKey(Contact, on_delete=models.RESTRICT, related_name="+")
    plan = models.ForeignKey(Plan, on_delete=models.RESTRICT, related_name="subscriptions")
    starts_on = models.DateField()
    ends_on = models.DateField(null=True, blank=True)
    status = enum("active paused cancelled expired", default="active")
    next_bill_on = models.DateField(null=True, blank=True)
    sessions_left = models.IntegerField(null=True, blank=True)
    visits_left = models.IntegerField(null=True, blank=True)
    auto_renew = models.BooleanField(default=True)
    paused_until = models.DateField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["status", "next_bill_on"], name="subscription_billing_idx")]


class Installment(TenantModel, Ref, Updated):
    subscription = models.ForeignKey(Subscription, on_delete=models.CASCADE, related_name="installments")
    due_on = models.DateField()
    amount_paise = paise()
    status = enum("due invoiced paid waived", default="due")
