"""RaaS billing: subscription + result fees. Plans are global; a tenant reads its own subscription."""

from django.db import models

from core.models import GlobalModel, Ref, TenantModel, Updated, enum, paise


class Plan(GlobalModel):
    name = models.CharField(max_length=100)
    monthly_price_paise = paise()
    is_active = models.BooleanField(default=True)


class PlanFee(GlobalModel):
    """Fee per counted core_result of one metric, e.g. marketing.qualified_lead."""

    plan = models.ForeignKey(Plan, on_delete=models.CASCADE, related_name="fees")
    metric = models.CharField(max_length=90)
    fee_paise = paise()

    class Meta:
        constraints = [models.UniqueConstraint(fields=["plan", "metric"], name="planfee_unique")]


class Subscription(TenantModel, Updated):
    plan = models.ForeignKey(Plan, on_delete=models.RESTRICT, related_name="+")
    status = enum("trial active past_due cancelled", default="trial")
    period_start = models.DateField()
    period_end = models.DateField()
    gateway = models.CharField(max_length=40, blank=True, help_text="Gateway to decide")
    gateway_ref = models.CharField(max_length=200, blank=True)


class CreditEntry(TenantModel, Ref):
    """AI and provider credits ledger. 1 credit = Rs 1 of provider cost before GST. Append-only: balance = sum(credits)."""

    kind = enum("grant usage adjustment")
    credits = models.IntegerField(help_text="Positive for grants, negative for usage")
    need = models.CharField(max_length=40, blank=True, help_text="e.g. whatsapp_marketing, ai_text, sms, email")
    provider = models.CharField(max_length=40, blank=True)
    note = models.CharField(max_length=200, blank=True)

    class Meta:
        indexes = [models.Index(fields=["tenant", "created_at"], name="creditentry_tenant_idx")]
