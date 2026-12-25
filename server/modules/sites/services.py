"""Form definitions and submissions.

A form field: {key, label, type, required?, options?, maps_to?}. maps_to sends the answer to contact.name/phone/email,
contact.custom.<key>, deal.title or deal.custom.<key>; unmapped answers stay on the submission."""

import datetime
import re

from django.core.validators import validate_email
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework.exceptions import ValidationError

from core.contacts import find_or_create_contact, normalize_phone, validate_custom
from core.events import record
from core.models import CustomField
from core.notify import notify

from .models import Submission

TYPES = ("text", "textarea", "email", "phone", "number", "date", "select", "checkbox")
PLAIN_TARGETS = ("contact.name", "contact.phone", "contact.email", "deal.title")
UTM = ("utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid")


def check_fields(fields):
    """Validate a form definition; returns it with only the known keys."""
    if not isinstance(fields, list) or not fields or not all(isinstance(f, dict) for f in fields):
        raise ValidationError("A list of fields, at least one")
    custom = {f"{'contact' if e == 'core.contact' else 'deal'}.custom.{k}"
              for e, k in CustomField.objects.filter(entity__in=["core.contact", "crm.deal"]).values_list("entity", "key")}
    out, seen = [], set()
    for f in fields:
        key, target = f.get("key"), f.get("maps_to") or ""
        if not isinstance(key, str) or not re.fullmatch(r"[a-z][a-z0-9_]{0,39}", key) or key in seen:
            raise ValidationError(f"Field key {key!r}: lower case letters, digits and _, each used once")
        if not isinstance(f.get("label"), str) or not f["label"] or f.get("type") not in TYPES:
            raise ValidationError(f"{key}: needs a label and a type ({', '.join(TYPES)})")
        options = f.get("options") or []
        if not isinstance(options, list) or not all(isinstance(o, str) for o in options) or (f["type"] == "select") != bool(options):
            raise ValidationError(f"{key}: a select needs text options, other types have none")
        if target and (target in {o["maps_to"] for o in out} or target not in PLAIN_TARGETS and target not in custom):
            raise ValidationError(f"{key}: maps_to {target!r} is unknown or used twice")
        if (need := {"contact.phone": "phone", "contact.email": "email"}.get(target)) and f["type"] != need:
            raise ValidationError(f"{key}: {target} needs type {need}")
        seen.add(key)
        out.append({"key": key, "label": f["label"], "type": f["type"], "required": f.get("required") is True, "options": options,
                    "maps_to": target})
    return out


HOST = re.compile(r"(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}")


def check_content(c):
    """A page's content: {headline?, tagline?, offer?, sections?: [{id, title, body, on}], domain?: {name, status}}. Other keys
    are kept. The domain is always "pending": nothing checks DNS yet (to verify), so no one can mark it connected."""
    if not isinstance(c, dict):
        raise ValidationError("An object")
    c = dict(c)
    for k in ("headline", "tagline", "offer"):
        if k in c and (not isinstance(c[k], str) or len(c[k]) > 300):
            raise ValidationError(f"{k}: text, at most 300 letters")
    if "sections" in c:
        s = c["sections"]
        if not isinstance(s, list) or len(s) > 30 or not all(
                isinstance(x, dict) and isinstance(x.get("title"), str) and x["title"].strip() and isinstance(x.get("body", ""), str) for x in s):
            raise ValidationError("sections: up to 30, each with a title and text")
        c["sections"] = [{"id": str(x.get("id") or i)[:40], "title": x["title"].strip()[:120], "body": x.get("body", "")[:2000],
                          "on": x.get("on") is not False} for i, x in enumerate(s)]
    if "domain" in c:
        d = c["domain"]
        if not d:
            del c["domain"]
        else:
            name = str(d.get("name", "") if isinstance(d, dict) else "").strip().lower()
            name = re.sub(r"^(https?://)?(www\.)?", "", name).rstrip("/")
            if not HOST.fullmatch(name):
                raise ValidationError("domain: a name like yourshop.in")
            c["domain"] = {"name": name, "status": "pending"}
    return c


def _clean(f, v):
    t = f["type"]
    if t == "checkbox":
        return v if isinstance(v, bool) else None
    if t == "number":
        return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None
    if not isinstance(v, str) or len(v) > 5000:
        return None
    v = v.strip()
    try:
        if t == "email":
            validate_email(v)
            return v.lower()
        if t == "date":
            return str(datetime.date.fromisoformat(v))
    except (DjangoValidationError, ValueError):
        return None
    if t == "phone":
        return normalize_phone(v) or None
    if t == "select":
        return v if v in f["options"] else None
    return v


def answers(form, data):
    """Check a public submission against the form. Unknown keys are dropped."""
    if not isinstance(data, dict):
        raise ValidationError({"data": "An object of answers"})
    out, errors = {}, {}
    for f in form.fields:
        v = data.get(f["key"])
        if v in (None, "") or (f["type"] == "checkbox" and v is False and f["required"]):
            if f["required"]:
                errors[f["key"]] = "Required"
            continue
        out[f["key"]] = _clean(f, v)
        if out[f["key"]] is None:
            errors[f["key"]] = f"Not a valid {f['type']}"
    if errors:
        raise ValidationError({"data": errors})
    return out


def submit(form, data, *, utm=None, consent=False):
    """Store the answers, find or create the contact, announce `sites.form_submitted` (CRM opens a lead).
    An existing contact is never changed: anyone can type anyone's phone number. Their answers stay on the submission."""
    if form.consent_text and consent is not True:
        raise ValidationError({"consent": "Please accept to continue"})
    data, page, tid = answers(form, data), form.page, form.tenant_id
    utm = {k: utm[k][:200] for k in UTM if isinstance(utm.get(k), str) and utm[k]} if isinstance(utm, dict) else {}
    mapped = {f["maps_to"]: data[f["key"]] for f in form.fields if f.get("maps_to") and f["key"] in data}
    custom = {side: {t.split(".", 2)[2]: v for t, v in mapped.items() if t.startswith(f"{side}.custom.")} for side in ("contact", "deal")}
    validate_custom("core.contact", custom["contact"], partial=True)
    validate_custom("crm.deal", custom["deal"], partial=True)
    phone, email = mapped.get("contact.phone", ""), mapped.get("contact.email", "")
    contact = None
    if phone or email:
        contact, _ = find_or_create_contact(tid, phone=phone, email=email, name=str(mapped.get("contact.name", ""))[:200],
                                            source=f"site:{page.slug}"[:60], custom=custom["contact"])
    sub = Submission.objects.create(tenant_id=tid, form=form, contact=contact, data=data, utm=utm)
    event = record(tenant_id=tid, module="sites", type="form_submitted", contact=contact, payload={
        "submission_id": str(sub.id), "form_id": str(form.id), "slug": page.slug, "page": page.title, "utm": utm,
        "pipeline_id": str(form.pipeline_id) if form.pipeline_id else None, "stage_key": form.stage_key,
        "deal_title": str(mapped.get("deal.title", "")), "deal_custom": custom["deal"], "consent_text": form.consent_text})
    notify(tid, form.notify_user_ids, kind="form_submitted", title=f"{page.title}: {contact.name if contact else 'new submission'}"[:200],
           ref_type="sites.submission", ref_id=sub.id, event=event)
    return sub
