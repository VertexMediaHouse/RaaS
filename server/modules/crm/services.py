import datetime

from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core import approvals, gst
from core.catalog import price_for
from core.contacts import billing_state
from core.events import record
from core.models import Approval, Contact, Result, Tenant
from core.numbering import next_number

from .models import Deal, Pipeline, Quote, QuoteLine, Stage


def create_lead(contact, *, source, title=None, actor_user_id=None, pipeline=None, value_paise=0, custom=None):
    pipeline = pipeline or Pipeline.default_for(contact.tenant_id)
    deal = Deal.objects.create(tenant_id=contact.tenant_id, contact=contact, title=(title or contact.name)[:200], source=source[:60],
                               pipeline=pipeline, stage=pipeline.stages.first(), value_paise=value_paise, custom=custom or {})
    record(
        tenant_id=contact.tenant_id, module="crm", type="lead_created", contact=contact,
        payload={"deal_id": str(deal.id), "source": source}, actor_user_id=actor_user_id,
    )
    return deal


def move_stage(deal, stage_key, *, actor_user_id=None):
    """Change stage (by key, within the deal's pipeline) and log it.
    First reach of a qualified/won stage on a marketing lead = one qualified_lead result."""
    if stage_key == deal.stage.key:
        return deal
    stage = Stage.objects.get(pipeline_id=deal.pipeline_id, key=stage_key)
    previous, deal.stage = deal.stage.key, stage
    if stage.kind in ("won", "lost"):
        deal.closed_at = deal.closed_at or timezone.now()
    else:
        deal.closed_at = None
    event = record(
        tenant_id=deal.tenant_id, module="crm", type="deal_stage_changed", contact=deal.contact,
        payload={"deal_id": str(deal.id), "from": previous, "to": stage_key, "kind": stage.kind}, actor_user_id=actor_user_id,
    )
    if stage.kind in ("qualified", "won") and deal.qualified_at is None:
        deal.qualified_at = timezone.now()
        Contact.objects.filter(id=deal.contact_id, lifecycle_stage__in=["subscriber", "lead"]).update(lifecycle_stage="qualified")
        if deal.source.startswith("marketing:"):
            Result.objects.create(
                tenant_id=deal.tenant_id, module="marketing", metric="qualified_lead", unit="lead",
                contact_id=deal.contact_id, source_event=event,
            )
    deal.save()
    return deal


# ---------------------------------------------------------------- quotes


def save_lines(quote, lines):
    """Replace a draft quote's lines and recompute totals. Items fill blanks: description, HSN, unit, GST rate, price
    (contact's price list). Totals: subtotal = taxable after line discounts; discount = sum of line discounts."""
    if quote.status != "draft":
        raise ValidationError("Only a draft quote can change")
    tenant = Tenant.objects.get(id=quote.tenant_id)
    quote.place_of_supply = quote.place_of_supply or billing_state(quote.contact, tenant)
    interstate = gst.inter_state(tenant.state_code, quote.place_of_supply)
    QuoteLine.objects.filter(quote=quote).delete()
    quote._prefetched_objects_cache = {}  # views prefetch lines: drop the stale copy
    rows, computed = [], []
    for i, ln in enumerate(lines):
        ln, item = dict(ln), ln.get("item")
        if item:
            ln.setdefault("description", item.name)
            ln.setdefault("hsn_sac", item.hsn_sac)
            ln.setdefault("unit", item.unit)
            ln.setdefault("gst_rate_bp", item.gst_rate_bp)
            ln.setdefault("rate_paise", price_for(item, contact=quote.contact, qty=ln.get("qty", 1)))
        if not ln.get("description"):
            raise ValidationError({"lines": f"Line {i + 1}: description or item required"})
        t = gst.line(qty=ln.get("qty", 1), rate_paise=ln.get("rate_paise", 0), discount_paise=ln.get("discount_paise", 0),
                     gst_rate_bp=ln.get("gst_rate_bp", 0), cess_rate_bp=item.cess_rate_bp if item else 0, interstate=interstate)
        if t["taxable_paise"] < 0:
            raise ValidationError({"lines": f"Line {i + 1}: discount is more than the amount"})
        tax = t["cgst_paise"] + t["sgst_paise"] + t["igst_paise"] + t["cess_paise"]
        computed.append(t)
        rows.append(QuoteLine(tenant_id=quote.tenant_id, quote=quote, position=i, taxable_paise=t["taxable_paise"], tax_paise=tax, **ln))
    QuoteLine.objects.bulk_create(rows)
    totals = gst.totals(computed)
    quote.subtotal_paise = totals["subtotal_paise"]
    quote.discount_paise = sum(r.discount_paise for r in rows)
    quote.tax_paise = totals["total_paise"] - totals["subtotal_paise"]
    quote.total_paise = totals["total_paise"]
    quote.save()
    return quote


def new_quote_number(tenant_id, day=None):
    return next_number(tenant_id, "crm.quote", prefix="QT", day=day)


def send_quote(quote, *, actor_user_id=None):
    """Draft -> sent. A discount may need approval (core.approvals rules, kind quote_discount): then the quote stays
    draft and is sent when the approval is granted (handlers.quote_discount_decided). Returns the approval or None."""
    if quote.status != "draft":
        raise ValidationError(f"Quote is {quote.status}")
    if not quote.lines.exists():
        raise ValidationError("Add at least one line")
    if quote.discount_paise:
        if Approval.objects.filter(ref_type="crm.quote", ref_id=quote.id, status="pending").exists():
            raise ValidationError("Discount is waiting for approval")
        approval = approvals.request(quote.tenant_id, kind="quote_discount", title=f"Discount on quote {quote.number}",
                                     ref_type="crm.quote", ref_id=quote.id, amount_paise=quote.discount_paise,
                                     requested_by=actor_user_id)
        if approval:
            return approval
    mark_sent(quote, actor_user_id=actor_user_id)
    return None


def mark_sent(quote, *, actor_user_id=None):
    quote.status = "sent"
    quote.issued_on = quote.issued_on or timezone.localdate()
    quote.save(update_fields=["status", "issued_on", "updated_at"])
    record(tenant_id=quote.tenant_id, module="crm", type="quote_sent", contact=quote.contact, actor_user_id=actor_user_id,
           payload={"quote_id": str(quote.id), "number": quote.number, "total_paise": quote.total_paise})


def close_quote(quote, status, *, actor_user_id=None):
    """Sent -> accepted / declined. Accepted quotes are what accounting can turn into an invoice (event crm.quote_accepted)."""
    if quote.status != "sent":
        raise ValidationError(f"Quote is {quote.status}")
    quote.status = status
    quote.save(update_fields=["status", "updated_at"])
    record(tenant_id=quote.tenant_id, module="crm", type=f"quote_{status}", contact=quote.contact, actor_user_id=actor_user_id,
           payload={"quote_id": str(quote.id), "number": quote.number, "deal_id": str(quote.deal_id) if quote.deal_id else None,
                    "total_paise": quote.total_paise})
    return quote


def expire_quotes(today: datetime.date):
    return Quote.objects.filter(status="sent", valid_until__lt=today).update(status="expired", updated_at=timezone.now())
