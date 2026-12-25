"""Contact services shared by every module: phone normalising, dedupe by identity, merge, custom field checks."""

import datetime
import re

from django.db import connection, transaction
from rest_framework.exceptions import ValidationError

from .events import record
from .models import Address, Contact, ContactIdentity, CustomField


def normalize_phone(raw, default_cc="91"):
    """E.164. Bare 10-digit numbers are taken as Indian mobiles. Returns '' if it can't be a phone."""
    digits = re.sub(r"\D", "", raw or "")
    if not raw or not digits:
        return ""
    if raw.strip().startswith("+"):
        e164 = "+" + digits
    elif len(digits) == 10:
        e164 = f"+{default_cc}{digits}"
    elif len(digits) == 11 and digits.startswith("0"):
        e164 = f"+{default_cc}{digits[1:]}"
    else:
        e164 = "+" + digits
    return e164 if 8 <= len(e164) <= 16 else ""


def source_channel(source):
    """A lead or contact source -> its channel: marketing:whatsapp -> whatsapp, site:<slug> -> website, else the kind."""
    kind, _, rest = (source or "unknown").partition(":")
    return {"marketing": rest, "site": "website"}.get(kind, kind)


def find_contact(*, phone="", email="", handle=None):
    """Existing contact by phone, email or (kind, value) handle, via identities."""
    keys = [("phone", phone), ("email", (email or "").lower())] + ([handle] if handle else [])
    for kind, value in keys:
        if value:
            identity = ContactIdentity.objects.select_related("contact").filter(kind=kind, value=value).first()
            if identity:
                return identity.contact
    return None


def find_or_create_contact(tenant_id, *, phone="", email="", name="", handle=None, source="", **fields):
    contact = find_contact(phone=phone, email=email, handle=handle)
    if contact:
        return contact, False
    contact = Contact.objects.create(tenant_id=tenant_id, name=name or phone or email or (handle or ("", ""))[1],
                                     phone=phone, email=(email or "").lower(), source=source, **fields)
    sync_identities(contact)
    if handle:
        ContactIdentity.objects.get_or_create(tenant_id=tenant_id, kind=handle[0], value=handle[1], defaults={"contact": contact})
    return contact, True


def sync_identities(contact):
    """Phone and email identities follow the contact's fields. Raises ValidationError if another contact owns one."""
    for kind, value in (("phone", contact.phone), ("email", (contact.email or "").lower())):
        if not value:
            continue
        other = ContactIdentity.objects.filter(kind=kind, value=value).exclude(contact=contact).values_list("contact_id", flat=True).first()
        if other:
            raise ValidationError({kind: f"Already used by contact {other}"})
        ContactIdentity.objects.get_or_create(tenant_id=contact.tenant_id, contact=contact, kind=kind, value=value)


@transaction.atomic
def merge(winner, loser, *, actor_user_id=None):
    """Move everything that points at `loser` to `winner`, then delete `loser`. Works for every module's FKs
    without importing them (Django model metadata)."""
    if winner.id == loser.id:
        raise ValidationError("Cannot merge a contact into itself")
    for rel in Contact._meta.get_fields(include_hidden=True):
        if rel.auto_created and not rel.concrete and (rel.one_to_many or rel.one_to_one):
            rel.related_model._base_manager.filter(**{rel.field.name: loser}).update(**{rel.field.name: winner})
    for f in ("email", "phone", "gstin", "pan", "language"):
        if not getattr(winner, f) and getattr(loser, f):
            setattr(winner, f, getattr(loser, f))
    winner.tags = sorted(set(winner.tags) | set(loser.tags))
    winner.custom = {**loser.custom, **winner.custom}
    winner.save()
    record(tenant_id=winner.tenant_id, module="core", type="contact_merged", contact=winner,
           payload={"merged_id": str(loser.id), "merged_name": loser.name}, actor_user_id=actor_user_id)
    with connection.cursor() as cur:  # not loser.delete(): its cascade runs DELETE on append-only ledgers, which raas_app may not
        cur.execute("delete from core_contact where id = %s", [loser.id])
    return winner


def _check(field, value):
    t = field.type
    ok = {
        "text": lambda v: isinstance(v, str),
        "number": lambda v: isinstance(v, (int, float)) and not isinstance(v, bool),
        "money": lambda v: isinstance(v, int) and not isinstance(v, bool),
        "bool": lambda v: isinstance(v, bool),
        "select": lambda v: v in field.options,
        "multiselect": lambda v: isinstance(v, list) and all(x in field.options for x in v),
        "date": lambda v: isinstance(v, str) and bool(datetime.date.fromisoformat(v)),
        "file": lambda v: isinstance(v, str),
        "contact": lambda v: isinstance(v, str),
        "record": lambda v: isinstance(v, str),
    }[t]
    try:
        return ok(value)
    except ValueError:
        return False


def validate_custom(entity, data, partial=False):
    """Check `custom` values against the tenant's custom fields for `entity` (e.g. 'core.contact', 'object.vehicle')."""
    fields = {f.key: f for f in CustomField.objects.filter(entity=entity)}
    errors = {}
    for key, value in (data or {}).items():
        f = fields.get(key)
        if f is None:
            errors[key] = "Unknown field"
        elif value is not None and not _check(f, value):
            errors[key] = f"Expected {f.type}" + (f" from {f.options}" if f.type in ("select", "multiselect") else "")
    if not partial:
        errors.update({k: "Required" for k, f in fields.items() if f.required and (data or {}).get(k) in (None, "", [])})
    if errors:
        raise ValidationError({"custom": errors})
    return data


def billing_state(contact, tenant):
    """GST state of the contact's default billing address, else the business's own state (walk-in, no address)."""
    addr = Address.objects.filter(contact=contact, kind="billing").order_by("-is_default", "created_at").first() if contact else None
    return addr.state_code if addr else tenant.state_code
