from django.db import models

from core.models import Contact, Item, TenantModel, Updated, enum, paise, qty

DEFAULT_STAGES = [  # (key, name, kind, colour); seeded lazily per tenant by Pipeline.default_for()
    ("new", "New", "open", "slate"),
    ("contacted", "Contacted", "open", "blue"),
    ("qualified", "Qualified", "qualified", "violet"),
    ("won", "Won", "won", "green"),
    ("lost", "Lost", "lost", "red"),
]


class Pipeline(TenantModel):
    name = models.CharField(max_length=100)
    is_default = models.BooleanField(default=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant"], condition=models.Q(is_default=True), name="pipeline_one_default")]

    @classmethod
    def default_for(cls, tenant_id):
        pipeline = cls.objects.filter(tenant_id=tenant_id, is_default=True).first()
        if pipeline is None:
            pipeline = cls.objects.create(tenant_id=tenant_id, name="Sales", is_default=True)
            Stage.objects.bulk_create(
                Stage(tenant_id=tenant_id, pipeline=pipeline, key=k, name=n, kind=kind, colour=c, position=i)
                for i, (k, n, kind, c) in enumerate(DEFAULT_STAGES)
            )
        return pipeline


class Stage(TenantModel):
    """Tenants rename and add stages; results key on `kind`, so "qualified lead" keeps one meaning."""

    OPEN_KINDS = ["open", "qualified"]

    pipeline = models.ForeignKey(Pipeline, on_delete=models.CASCADE, related_name="stages")
    key = models.SlugField(max_length=40)
    name = models.CharField(max_length=60)
    kind = enum("open qualified won lost", default="open")
    colour = models.CharField(max_length=20, blank=True)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["pipeline", "key"], name="stage_key_unique")]
        ordering = ["position"]


class Deal(TenantModel, Updated):
    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="deals")
    title = models.CharField(max_length=200)
    pipeline = models.ForeignKey(Pipeline, on_delete=models.RESTRICT, related_name="deals")
    stage = models.ForeignKey(Stage, on_delete=models.RESTRICT, related_name="deals")
    source = models.CharField(max_length=60, blank=True, help_text="e.g. marketing:whatsapp")
    owner_user_id = models.UUIDField(null=True, blank=True)
    value_paise = paise()
    expected_close_on = models.DateField(null=True, blank=True)
    qualified_at = models.DateTimeField(null=True, blank=True, help_text="Set once; guards the qualified_lead result")
    closed_at = models.DateTimeField(null=True, blank=True)
    lost_reason = models.CharField(max_length=200, blank=True)
    score = enum("hot warm cold", blank=True, default="", help_text="AI lead score")
    custom = models.JSONField(default=dict, blank=True)


class Quote(TenantModel, Updated):
    deal = models.ForeignKey(Deal, null=True, blank=True, on_delete=models.SET_NULL, related_name="quotes")
    contact = models.ForeignKey(Contact, on_delete=models.RESTRICT, related_name="+")
    number = models.CharField(max_length=30)
    status = enum("draft sent accepted declined expired", default="draft")
    issued_on = models.DateField(null=True, blank=True)
    valid_until = models.DateField(null=True, blank=True)
    place_of_supply = models.CharField(max_length=2, blank=True)
    subtotal_paise = paise()
    discount_paise = paise()
    tax_paise = paise()
    total_paise = paise()
    terms = models.TextField(blank=True)
    file_id = models.UUIDField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "number"], name="quote_number_unique")]


class QuoteLine(TenantModel):
    quote = models.ForeignKey(Quote, on_delete=models.CASCADE, related_name="lines")
    item = models.ForeignKey(Item, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    description = models.CharField(max_length=300)
    hsn_sac = models.CharField(max_length=8, blank=True)
    qty = qty(default=1)
    unit = models.CharField(max_length=10, blank=True)
    rate_paise = paise()
    discount_paise = paise()
    gst_rate_bp = models.PositiveIntegerField(default=0)
    taxable_paise = paise()
    tax_paise = paise()
    position = models.PositiveIntegerField(default=0)
