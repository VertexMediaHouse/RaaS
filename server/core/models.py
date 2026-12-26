import uuid

from django.contrib.postgres.fields import ArrayField
from django.contrib.postgres.indexes import GinIndex
from django.db import models
from django.db.models import Q
from django.db.models.signals import class_prepared
from django.utils import timezone

# ---------------------------------------------------------------- helpers (see docs/DATABASE.md section 2)


def _choice_checks(sender, **kwargs):
    """Every choices field in core/modules gets a DB check constraint: Django choices alone are not enforced."""
    if sender.__module__ == "__fake__" or not sender.__module__.startswith(("core.", "modules.")) or sender._meta.abstract:
        return
    checks = []
    for f in sender._meta.local_fields:
        if f.choices and isinstance(f, models.CharField):
            values = [c[0] for c in f.flatchoices]
            if f.blank and "" not in values:
                values.append("")
            cond = Q(**{f"{f.name}__in": values})
            if f.null:
                cond |= Q(**{f"{f.name}__isnull": True})
            checks.append(models.CheckConstraint(condition=cond, name=f"{sender._meta.db_table}_{f.name}_valid"[:63]))
    if checks:
        sender._meta.constraints = [*sender._meta.constraints, *checks]
        sender._meta.original_attrs["constraints"] = sender._meta.constraints  # so makemigrations sees them


class_prepared.connect(_choice_checks)


def enum(values, default=None, **kw):
    """Text column limited to space-separated values, e.g. enum("draft posted void", default="draft")."""
    vals = values.split()
    if default is not None:
        kw["default"] = default
    return models.CharField(max_length=max(20, *map(len, vals)), choices=[(v, v.replace("_", " ").capitalize()) for v in vals], **kw)


def paise(**kw):
    """Money: integer paise, INR."""
    kw.setdefault("default", 0)
    return models.BigIntegerField(**kw)


def qty(**kw):
    return models.DecimalField(max_digits=14, decimal_places=3, **kw)


def text_list():
    return ArrayField(models.CharField(max_length=120), default=list, blank=True)


# ---------------------------------------------------------------- base classes


class Tenant(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=200)
    legal_name = models.CharField(max_length=200, blank=True)
    gstin = models.CharField(max_length=15, blank=True)
    pan = models.CharField(max_length=10, blank=True)
    state_code = models.CharField(max_length=2, blank=True)
    industry = models.CharField(max_length=40, blank=True)
    address_line = models.CharField(max_length=300, blank=True)
    city = models.CharField(max_length=100, blank=True)
    pincode = models.CharField(max_length=6, blank=True)
    languages = ArrayField(models.CharField(max_length=10, choices=[("en", "English"), ("hi", "Hindi"), ("gu", "Gujarati")]),
                           default=list, blank=True, help_text="Languages to talk to customers in, preferred first")
    logo_file_id = models.UUIDField(null=True, blank=True)
    fy_start_month = models.PositiveSmallIntegerField(default=4)
    status = enum("active closing", default="active")
    closing_requested_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class User(models.Model):
    """A person who signs in with Google. Phone users live in Supabase Auth; Membership.user_id points at either."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    google_id = models.CharField(max_length=255, unique=True)
    email = models.TextField(blank=True)
    name = models.TextField(blank=True)
    avatar = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class TenantModel(models.Model):
    """Base for every tenant-owned table. Each subclass table needs tenant_rls() and tenant_fks() in a migration."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    tenant = models.ForeignKey(Tenant, on_delete=models.CASCADE, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True


class Updated(models.Model):
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Ref(models.Model):
    """Generic pointer to a row in another module, e.g. ('crm.deal', <id>). No FK by design (core never imports modules)."""

    ref_type = models.CharField(max_length=60, blank=True)
    ref_id = models.UUIDField(null=True, blank=True)

    class Meta:
        abstract = True


class GlobalModel(models.Model):
    """No tenant_id: platform-written reference data. raas_app may only read (global_table() in a migration)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True


# ---------------------------------------------------------------- people and access


class Role(TenantModel):
    name = models.CharField(max_length=100)
    permissions = text_list()
    record_scope = enum("all team own", default="all")
    is_system = models.BooleanField(default=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "name"], name="role_unique")]


class Membership(TenantModel):
    class Role(models.TextChoices):
        OWNER = "owner"
        ADMIN = "admin"
        MEMBER = "member"
        ACCOUNTANT = "accountant"

    user_id = models.UUIDField(help_text="Supabase auth.users id (JWT sub)")
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.MEMBER)
    custom_role = models.ForeignKey("core.Role", null=True, blank=True, on_delete=models.SET_NULL, related_name="+",
                                    help_text="Fine-grained permissions and record scope; base role still applies")
    display_name = models.CharField(max_length=200, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=16, blank=True)
    status = enum("invited active disabled", default="active")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "user_id"], name="membership_unique")]


class Team(TenantModel):
    name = models.CharField(max_length=100)
    lead_user_id = models.UUIDField(null=True, blank=True)


class TeamMember(TenantModel):
    team = models.ForeignKey(Team, on_delete=models.CASCADE, related_name="members")
    user_id = models.UUIDField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=["team", "user_id"], name="teammember_unique")]


# ---------------------------------------------------------------- contacts, custom fields, custom objects


class Contact(TenantModel, Updated):
    """The only customer and vendor record. Every module links here; none copies these fields."""

    class Kind(models.TextChoices):
        PERSON = "person"
        ORGANISATION = "organisation"

    class Stage(models.TextChoices):
        SUBSCRIBER = "subscriber"
        LEAD = "lead"
        QUALIFIED = "qualified"
        CUSTOMER = "customer"

    kind = models.CharField(max_length=12, choices=Kind.choices, default=Kind.PERSON)
    name = models.CharField(max_length=200)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=16, blank=True, help_text="E.164, e.g. +919812345678")
    gstin = models.CharField(max_length=15, blank=True)
    pan = models.CharField(max_length=10, blank=True)
    lifecycle_stage = models.CharField(max_length=10, choices=Stage.choices, default=Stage.LEAD)
    is_vendor = models.BooleanField(default=False)
    organisation = models.ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL, related_name="people")
    owner_user_id = models.UUIDField(null=True, blank=True)
    language = models.CharField(max_length=10, blank=True, help_text="Preferred language for messages, e.g. hi, gu")
    source = models.CharField(max_length=60, blank=True, help_text="First touch, e.g. marketing:whatsapp")
    pricelist = models.ForeignKey("core.PriceList", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    tags = models.JSONField(default=list, blank=True)
    custom = models.JSONField(default=dict, blank=True)
    archived_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [GinIndex(fields=["custom"], name="contact_custom_gin")]


class ContactIdentity(TenantModel):
    """Dedupe keys: one phone/email/handle maps to one contact per tenant."""

    class Kind(models.TextChoices):
        PHONE = "phone"
        EMAIL = "email"
        INSTAGRAM = "instagram"
        FACEBOOK = "facebook"
        LINKEDIN = "linkedin"
        GOOGLE = "google"
        WHATSAPP = "whatsapp"  # business-scoped user id, for customers who hide their number

    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="identities")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    value = models.CharField(max_length=254)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "kind", "value"], name="identity_unique")]


class Address(TenantModel):
    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="addresses")
    kind = enum("billing shipping", default="billing")
    line1 = models.CharField(max_length=200)
    line2 = models.CharField(max_length=200, blank=True)
    city = models.CharField(max_length=100)
    state_code = models.CharField(max_length=2, help_text="GST state code; decides place of supply")
    pincode = models.CharField(max_length=6, blank=True)
    country = models.CharField(max_length=2, default="IN")
    is_default = models.BooleanField(default=False)


class CustomField(TenantModel):
    """Tenant-defined field. entity: 'core.contact', 'crm.deal', 'object.<key>'. Values live in the record's `custom`."""

    entity = models.CharField(max_length=60)
    key = models.SlugField(max_length=60)
    label = models.CharField(max_length=100)
    type = enum("text number money date select multiselect bool file contact record")
    options = models.JSONField(default=list, blank=True)
    required = models.BooleanField(default=False)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "entity", "key"], name="customfield_unique")]


class ObjectType(TenantModel):
    """Custom object: a record type the business defines (Vehicle, Machine, Pet). People stay contacts."""

    key = models.SlugField(max_length=60)
    label = models.CharField(max_length=100)
    plural_label = models.CharField(max_length=100)
    icon = models.CharField(max_length=40, blank=True)
    title_field = models.CharField(max_length=60, blank=True)
    archived_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "key"], name="objecttype_unique")]


class Record(TenantModel, Updated):
    object_type = models.ForeignKey(ObjectType, on_delete=models.RESTRICT, related_name="records")
    title = models.CharField(max_length=200)
    contact = models.ForeignKey(Contact, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    owner_user_id = models.UUIDField(null=True, blank=True)
    status = models.CharField(max_length=40, blank=True)
    custom = models.JSONField(default=dict, blank=True)
    archived_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [GinIndex(fields=["custom"], name="record_custom_gin"), models.Index(fields=["tenant", "object_type"], name="record_type_idx")]


class RecordLink(TenantModel, Ref):
    record = models.ForeignKey(Record, on_delete=models.CASCADE, related_name="links")
    role = models.CharField(max_length=60, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["record", "ref_type", "ref_id", "role"], name="recordlink_unique")]


# ---------------------------------------------------------------- catalog


class PriceList(TenantModel):
    name = models.CharField(max_length=100)
    archived_at = models.DateTimeField(null=True, blank=True)


class Item(TenantModel, Updated):
    """Product or service shared by quotes, orders, invoices, stock, bookable services and plans."""

    kind = enum("goods service", default="goods")
    name = models.CharField(max_length=200)
    sku = models.CharField(max_length=60, blank=True)
    hsn_sac = models.CharField(max_length=8, blank=True)
    unit = models.CharField(max_length=10, blank=True)
    gst_rate_bp = models.PositiveIntegerField(default=0)
    cess_rate_bp = models.PositiveIntegerField(default=0)
    sale_price_paise = paise()
    purchase_price_paise = paise()
    track_stock = models.BooleanField(default=False)
    tracking = enum("none batch serial", default="none")
    has_expiry = models.BooleanField(default=False)
    category = models.CharField(max_length=100, blank=True)
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.CASCADE, related_name="variants")
    attributes = models.JSONField(default=dict, blank=True, help_text="Variant values, e.g. {'size': 'L'}")
    custom = models.JSONField(default=dict, blank=True)
    archived_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["tenant", "sku"], condition=~Q(sku=""), name="item_sku_unique"),
            models.CheckConstraint(condition=Q(sale_price_paise__gte=0, purchase_price_paise__gte=0), name="item_prices_non_negative"),
        ]


class ItemOption(TenantModel):
    """Add-on chosen at sale: restaurant extras, salon upgrades."""

    item = models.ForeignKey(Item, on_delete=models.CASCADE, related_name="options")
    group_name = models.CharField(max_length=60)
    name = models.CharField(max_length=100)
    price_delta_paise = paise()
    max_per_group = models.PositiveSmallIntegerField(null=True, blank=True)


class PriceListItem(TenantModel):
    pricelist = models.ForeignKey(PriceList, on_delete=models.CASCADE, related_name="entries")
    item = models.ForeignKey(Item, on_delete=models.CASCADE, related_name="+")
    min_qty = qty(default=1)
    price_paise = paise()

    class Meta:
        constraints = [models.UniqueConstraint(fields=["pricelist", "item", "min_qty"], name="pricelistitem_unique")]


# ---------------------------------------------------------------- shared services


class File(TenantModel, Ref):
    """A Supabase Storage object."""

    storage_path = models.CharField(max_length=500)
    name = models.CharField(max_length=255)
    mime = models.CharField(max_length=100, blank=True)
    size_bytes = models.BigIntegerField(default=0)
    category = models.CharField(max_length=60, blank=True)
    uploaded_by = models.UUIDField(null=True, blank=True)


class TimelineEvent(TenantModel):
    """Append-only. Every module writes here; the contact page shows one merged timeline."""

    contact = models.ForeignKey(Contact, null=True, blank=True, on_delete=models.CASCADE, related_name="events")
    module = models.CharField(max_length=30)
    type = models.CharField(max_length=60)
    payload = models.JSONField(default=dict, blank=True)
    actor_user_id = models.UUIDField(null=True, blank=True)
    occurred_at = models.DateTimeField(default=timezone.now)

    class Meta:
        indexes = [models.Index(fields=["tenant", "contact", "-occurred_at"], name="timeline_contact_idx")]


class Result(TenantModel):
    """Measured outcome ledger. Rows come only from timeline events, so they can be audited and recomputed."""

    class Status(models.TextChoices):
        COUNTED = "counted"
        DISPUTED = "disputed"
        VOID = "void"

    module = models.CharField(max_length=30)
    metric = models.CharField(max_length=60)
    value = models.DecimalField(max_digits=14, decimal_places=2, default=1)
    unit = models.CharField(max_length=20)
    contact = models.ForeignKey(Contact, null=True, blank=True, on_delete=models.SET_NULL)
    source_event = models.OneToOneField(TimelineEvent, on_delete=models.RESTRICT)
    occurred_at = models.DateTimeField(default=timezone.now)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.COUNTED)


APPROVAL_KINDS = "leave payroll_run purchase_order expense quote_discount"


class Approval(TenantModel, Ref):
    kind = enum(APPROVAL_KINDS)
    title = models.CharField(max_length=200)
    amount_paise = paise(null=True, blank=True, default=None)
    requested_by = models.UUIDField(null=True, blank=True)
    approver_user_id = models.UUIDField(null=True, blank=True)
    status = enum("pending approved rejected cancelled", default="pending")
    decided_by = models.UUIDField(null=True, blank=True)
    decided_at = models.DateTimeField(null=True, blank=True)
    note = models.TextField(blank=True)

    class Meta:
        indexes = [models.Index(fields=["tenant", "status", "approver_user_id"], name="approval_inbox_idx")]


class ApprovalRule(TenantModel):
    kind = enum(APPROVAL_KINDS)
    min_amount_paise = paise(null=True, blank=True, default=None, help_text="Null = always needs approval")
    approver_role = models.ForeignKey(Role, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")


class Notification(TenantModel, Ref):
    user_id = models.UUIDField()
    kind = models.CharField(max_length=60)
    title = models.CharField(max_length=200)
    body = models.TextField(blank=True)
    event = models.ForeignKey(TimelineEvent, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["tenant", "user_id", "read_at"], name="notification_inbox_idx")]


class Device(TenantModel):
    user_id = models.UUIDField()
    platform = enum("android ios web")
    push_token = models.CharField(max_length=300)
    last_seen_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "push_token"], name="device_token_unique")]


class Sequence(TenantModel):
    """Document numbering, e.g. key 'accounting.sales_invoice.2026-27'. Take the next value with select ... for update."""

    key = models.CharField(max_length=80)
    prefix = models.CharField(max_length=20, blank=True)
    next_value = models.BigIntegerField(default=1)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "key"], name="sequence_unique")]


class Connection(TenantModel, Updated):
    """Integrations hub. Tokens and API keys only in secret_enc (encrypted by Django), never in JSON or logs."""

    provider = models.CharField(max_length=40)
    external_account_id = models.CharField(max_length=200, blank=True)
    status = enum("active expired revoked error", default="active")
    scopes = text_list()
    secret_enc = models.BinaryField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    connected_by = models.UUIDField(null=True, blank=True)


class AuditLog(TenantModel):
    """Append-only field-level history, written by the core_audit() trigger (accounting and HRMS tables)."""

    table_name = models.CharField(max_length=63)
    row_id = models.UUIDField()
    action = enum("insert update delete")
    changes = models.JSONField(default=dict)
    user_id = models.UUIDField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["tenant", "table_name", "row_id"], name="auditlog_row_idx")]


# ---------------------------------------------------------------- global tables (no tenant_id)


class InboundRoute(GlobalModel):
    """Webhook routing: provider sender id -> tenant. raas_app has no grant; it calls route_tenant() (security definer)."""

    provider = models.CharField(max_length=40)
    external_id = models.CharField(max_length=200)
    target_tenant = models.ForeignKey(Tenant, on_delete=models.CASCADE, related_name="+")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["provider", "external_id"], name="inboundroute_unique")]


class IndustryTemplate(GlobalModel):
    """Object types, custom fields, pipelines, item categories, booking services and roles applied at signup."""

    key = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=100)
    definition = models.JSONField(default=dict)


class State(models.Model):
    code = models.CharField(max_length=2, primary_key=True, help_text="GST state code")
    name = models.CharField(max_length=100)


class Hsn(models.Model):
    code = models.CharField(max_length=8, primary_key=True)
    description = models.TextField()
    kind = enum("goods service")
    gst_rate_bp = models.PositiveIntegerField(null=True, blank=True)


class Unit(models.Model):
    code = models.CharField(max_length=10, primary_key=True, help_text="GST unit quantity code")
    name = models.CharField(max_length=100)


class Industry(models.Model):
    key = models.SlugField(max_length=40, primary_key=True)
    name = models.CharField(max_length=100)
