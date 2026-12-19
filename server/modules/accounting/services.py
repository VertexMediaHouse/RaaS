"""Posting engine. Documents and payments post balanced journal entries; corrections are reversals, never edits
(database triggers enforce it, migration 0002). GST treatment: to verify with a CA (docs/DECISIONS.md)."""

from django.db.models import F, Sum
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core import gst
from core.catalog import price_for
from core.contacts import billing_state
from core.events import record
from core.models import Tenant
from core.numbering import next_number

from .models import Account, Allocation, BankLine, Document, DocumentLine, JournalEntry, JournalLine, Payment

# System accounts the posting engine needs. Codes and names are a starting point to review with the business's CA;
# tenants add their own accounts beside them.
CHART = [
    ("1100", "Cash", "asset", "cash", "cash"),
    ("1200", "Bank", "asset", "bank", "bank"),
    ("1300", "Accounts receivable", "asset", "receivable", "receivable"),
    ("1410", "Input CGST", "asset", "gst_input", "gst_input_cgst"),
    ("1420", "Input SGST", "asset", "gst_input", "gst_input_sgst"),
    ("1430", "Input IGST", "asset", "gst_input", "gst_input_igst"),
    ("1440", "Input cess", "asset", "gst_input", "gst_input_cess"),
    ("2100", "Accounts payable", "liability", "payable", "payable"),
    ("2210", "Output CGST", "liability", "gst_output", "gst_output_cgst"),
    ("2220", "Output SGST", "liability", "gst_output", "gst_output_sgst"),
    ("2230", "Output IGST", "liability", "gst_output", "gst_output_igst"),
    ("2240", "Output cess", "liability", "gst_output", "gst_output_cess"),
    ("2300", "Salaries payable", "liability", "payroll", "salaries_payable"),
    ("2310", "Payroll deductions payable", "liability", "payroll", "payroll_deductions"),
    ("3100", "Owner's capital", "equity", "capital", "capital"),
    ("4100", "Sales", "income", "sales", "sales"),
    ("5100", "Purchases", "expense", "purchases", "purchases"),
    ("5200", "General expenses", "expense", "expenses", "expenses"),
    ("5300", "Salaries", "expense", "payroll", "salaries"),
    ("5900", "Round off", "expense", "round_off", "round_off"),
]
TAXES = ("cgst", "sgst", "igst", "cess")
SALES_KINDS = ("sales_invoice", "credit_note")
PREFIX = {"sales_invoice": "INV", "credit_note": "CN", "purchase_bill": "BILL", "debit_note": "DN", "expense": "EXP"}
DEFAULT_LINE_ACCOUNT = {"sales_invoice": "sales", "credit_note": "sales", "purchase_bill": "purchases",
                        "debit_note": "purchases", "expense": "expenses"}
# sign: +1 posts like an invoice/bill, -1 reverses (credit and debit notes)
SIGN = {"sales_invoice": 1, "credit_note": -1, "purchase_bill": 1, "debit_note": -1, "expense": 1}
ADJUSTS = {"credit_note": "sales_invoice", "debit_note": "purchase_bill"}


def ensure_chart(tenant_id):
    have = set(Account.objects.filter(tenant_id=tenant_id).exclude(system_key="").values_list("system_key", flat=True))
    Account.objects.bulk_create(
        Account(tenant_id=tenant_id, code=code, name=name, type=type_, subtype=sub, system_key=key)
        for code, name, type_, sub, key in CHART if key not in have
    )


def account(tenant_id, key):
    acc = Account.objects.filter(tenant_id=tenant_id, system_key=key).first()
    if acc is None:
        ensure_chart(tenant_id)
        acc = Account.objects.get(tenant_id=tenant_id, system_key=key)
    return acc


# ---------------------------------------------------------------- journal entries


def post_entry(tenant_id, *, entry_date, narration, lines, ref_type="", ref_id=None, user=None, reverses=None):
    """lines: [(account, debit_paise, credit_paise, contact, description)]; zero lines are dropped.
    Posted by the owner = already reviewed; anything else waits in the owner's review queue."""
    rows = [ln for ln in lines if ln[1] or ln[2]]
    entry = JournalEntry.objects.create(
        tenant_id=tenant_id, number=next_number(tenant_id, "accounting.journal", prefix="JV", day=entry_date),
        entry_date=entry_date, narration=narration[:500], ref_type=ref_type, ref_id=ref_id, reverses=reverses)
    JournalLine.objects.bulk_create(
        JournalLine(tenant_id=tenant_id, entry=entry, account=acc, debit_paise=d, credit_paise=c, contact=contact,
                    description=desc[:300])
        for acc, d, c, contact, desc in _one_side(rows))
    return post_draft_entry(entry, user=user)


def _one_side(rows):
    """A negative debit is a credit (and back): the line check allows one positive side only."""
    for acc, d, c, contact, desc in rows:
        net = d - c
        yield acc, max(net, 0), max(-net, 0), contact, desc


def post_draft_entry(entry, *, user=None):
    lines = list(entry.lines.all())
    if len(lines) < 2 or sum(ln.debit_paise for ln in lines) != sum(ln.credit_paise for ln in lines):
        raise ValidationError("Journal entry must have two or more lines and balance")
    entry.status, entry.posted_at, entry.posted_by = "posted", timezone.now(), user.id if user else None
    if user and user.role == "owner":
        entry.reviewed_at, entry.reviewed_by = entry.posted_at, user.id
    entry.save()
    return entry


def reverse_entry(entry, *, on=None, user=None, narration=None):
    if entry.status != "posted":
        raise ValidationError("Only a posted entry can be reversed")
    if entry.reversals.exists():
        raise ValidationError("Entry is already reversed")
    return post_entry(entry.tenant_id, entry_date=on or timezone.localdate(), narration=narration or f"Reversal of {entry.number}",
                      ref_type=entry.ref_type, ref_id=entry.ref_id, user=user, reverses=entry,
                      lines=[(ln.account, ln.credit_paise, ln.debit_paise, ln.contact, ln.description)
                             for ln in entry.lines.select_related("account", "contact")])


# ---------------------------------------------------------------- documents


def save_lines(doc, lines):
    """Replace a draft document's lines and recompute GST and totals.
    Sales: place of supply = buyer's state. Purchases: our state; IGST when the vendor is in another state."""
    if doc.status != "draft":
        raise ValidationError("Only a draft document can change")
    tenant = Tenant.objects.get(id=doc.tenant_id)
    other = billing_state(doc.contact, tenant)
    if doc.kind in SALES_KINDS:
        doc.place_of_supply = doc.place_of_supply or other
        interstate = gst.inter_state(tenant.state_code, doc.place_of_supply, doc.supply_type)
    else:
        doc.place_of_supply = doc.place_of_supply or tenant.state_code
        interstate = gst.inter_state(other, doc.place_of_supply, doc.supply_type)
    DocumentLine.objects.filter(document=doc).delete()
    doc._prefetched_objects_cache = {}  # views prefetch lines: drop the stale copy
    rows, computed = [], []
    for i, ln in enumerate(lines):
        ln, item = dict(ln), ln.get("item")
        if item:
            ln.setdefault("description", item.name)
            ln.setdefault("hsn_sac", item.hsn_sac)
            ln.setdefault("unit", item.unit)
            ln.setdefault("gst_rate_bp", item.gst_rate_bp)
            ln.setdefault("rate_paise", price_for(item, contact=doc.contact, qty=ln.get("qty", 1)) if doc.kind in SALES_KINDS
                          else item.purchase_price_paise)
        if not ln.get("description"):
            raise ValidationError({"lines": f"Line {i + 1}: description or item required"})
        t = gst.line(qty=ln.get("qty", 1), rate_paise=ln.get("rate_paise", 0), discount_paise=ln.get("discount_paise", 0),
                     gst_rate_bp=ln.get("gst_rate_bp", 0), cess_rate_bp=item.cess_rate_bp if item else 0, interstate=interstate)
        if t["taxable_paise"] < 0:
            raise ValidationError({"lines": f"Line {i + 1}: discount is more than the amount"})
        computed.append(t)
        rows.append(DocumentLine(tenant_id=doc.tenant_id, document=doc, position=i, **{k: v for k, v in t.items()}, **ln))
    DocumentLine.objects.bulk_create(rows)
    totals = gst.totals(computed)
    doc.subtotal_paise = totals["subtotal_paise"]
    doc.discount_paise = sum(r.discount_paise for r in rows)
    for tax in TAXES:
        setattr(doc, f"{tax}_paise", totals[f"{tax}_paise"])
    if abs(doc.round_off_paise) >= 100:
        raise ValidationError({"round_off_paise": "Round off must be under one rupee"})
    doc.total_paise = totals["total_paise"] + doc.round_off_paise
    doc.save()
    return doc


def post_document(doc, *, user=None):
    """Draft -> posted: number, journal entry, link credit/debit notes to their original."""
    if doc.status != "draft":
        raise ValidationError(f"Document is {doc.status}")
    lines = list(doc.lines.select_related("account"))
    if not lines:
        raise ValidationError("Add at least one line")
    if doc.reverse_charge:
        raise ValidationError("Reverse charge posting is not supported yet (GST treatment to verify with a CA)")
    original = doc.original_document
    if doc.kind in ADJUSTS:
        if not original or original.kind != ADJUSTS[doc.kind] or original.status != "posted" or original.contact_id != doc.contact_id:
            raise ValidationError({"original_document": f"A posted {ADJUSTS[doc.kind].replace('_', ' ')} of the same contact"})
    tid, sign, sales = doc.tenant_id, SIGN[doc.kind], doc.kind in SALES_KINDS
    party = account(tid, "receivable" if sales else "payable")
    side = (lambda amt: (0, amt)) if sales else (lambda amt: (amt, 0))  # income/tax lines: credit for sales, debit for purchases
    jl = [(party, *(reversed(side(sign * doc.total_paise))), doc.contact, f"{doc.kind} {doc.contact.name}")]
    for ln in lines:
        jl.append((ln.account or account(tid, DEFAULT_LINE_ACCOUNT[doc.kind]), *side(sign * ln.taxable_paise), None, ln.description))
    for tax in TAXES:
        amt = getattr(doc, f"{tax}_paise")
        if amt:
            jl.append((account(tid, f"gst_{'output' if sales else 'input'}_{tax}"), *side(sign * amt), None, tax.upper()))
    if doc.round_off_paise:  # round off sits on the income/expense side
        jl.append((account(tid, "round_off"), *side(sign * doc.round_off_paise), None, "Round off"))
    doc.number = doc.number or next_number(tid, f"accounting.{doc.kind}", prefix=PREFIX[doc.kind], day=doc.issued_on)
    entry = post_entry(tid, entry_date=doc.issued_on, narration=f"{doc.number} {doc.contact.name}", lines=jl,
                       ref_type="accounting.document", ref_id=doc.id, user=user)
    doc.status, doc.journal_entry = "posted", entry
    doc.save()
    if original:  # a note settles its original first
        applied = min(doc.total_paise, original.total_paise - original.amount_paid_paise)
        if applied > 0:
            Document.objects.filter(id=original.id).update(amount_paid_paise=F("amount_paid_paise") + applied)
            Document.objects.filter(id=doc.id).update(amount_paid_paise=applied)
    record(tenant_id=tid, module="accounting", type="document_posted", contact=doc.contact, actor_user_id=user.id if user else None,
           payload={"document_id": str(doc.id), "kind": doc.kind, "number": doc.number, "total_paise": doc.total_paise})
    doc.refresh_from_db()
    return doc


def void_document(doc, *, user=None):
    if doc.status != "posted":
        raise ValidationError(f"Document is {doc.status}")
    if doc.amount_paid_paise and not doc.original_document_id:
        raise ValidationError("Remove payments and notes against this document first")
    if doc.adjustments.filter(status="posted").exists():
        raise ValidationError("Void its credit/debit notes first")
    reverse_entry(doc.journal_entry, user=user, narration=f"Void {doc.number}")
    if doc.original_document_id and doc.amount_paid_paise:
        orig = doc.original_document
        Document.objects.filter(id=orig.id).update(amount_paid_paise=F("amount_paid_paise") - doc.amount_paid_paise)
    Document.objects.filter(id=doc.id).update(status="void", amount_paid_paise=0, updated_at=timezone.now())
    record(tenant_id=doc.tenant_id, module="accounting", type="document_voided", contact=doc.contact,
           actor_user_id=user.id if user else None, payload={"document_id": str(doc.id), "kind": doc.kind, "number": doc.number})
    doc.refresh_from_db()
    return doc


# ---------------------------------------------------------------- payments


def receive_or_pay(tenant_id, *, direction, contact, paid_on, amount_paise, mode, account_obj, reference="", allocations=(),
                   user=None, ref_type="", ref_id=None):
    if account_obj.subtype not in ("bank", "cash"):
        raise ValidationError({"account": "Choose a bank or cash account"})
    payment = Payment.objects.create(tenant_id=tenant_id, direction=direction, contact=contact, paid_on=paid_on,
                                     amount_paise=amount_paise, mode=mode, account=account_obj, reference=reference,
                                     ref_type=ref_type, ref_id=ref_id)
    party = account(tenant_id, "receivable" if direction == "in" else "payable")
    money = (account_obj, amount_paise, 0) if direction == "in" else (account_obj, 0, amount_paise)
    other = (party, 0, amount_paise) if direction == "in" else (party, amount_paise, 0)
    payment.journal_entry = post_entry(
        tenant_id, entry_date=paid_on, narration=f"Payment {'from' if direction == 'in' else 'to'} {contact.name} {reference}".strip(),
        lines=[(*money, None, mode), (*other, contact, reference)], ref_type="accounting.payment", ref_id=payment.id, user=user)
    payment.save(update_fields=["journal_entry"])
    allocate(payment, allocations)
    record(tenant_id=tenant_id, module="accounting", type="payment_received" if direction == "in" else "payment_made",
           contact=contact, actor_user_id=user.id if user else None,
           payload={"payment_id": str(payment.id), "amount_paise": amount_paise, "mode": mode})
    return payment


def unallocated(payment):
    return payment.amount_paise - (payment.allocations.aggregate(s=Sum("amount_paise"))["s"] or 0)


def allocate(payment, allocations):
    """allocations: [(document, amount_paise)]. In: posted sales invoices; out: posted bills and expenses; same contact."""
    kinds = ("sales_invoice",) if payment.direction == "in" else ("purchase_bill", "expense")
    left = unallocated(payment)
    for doc, amount in allocations:
        doc = Document.objects.select_for_update().get(id=doc.id)
        if doc.kind not in kinds or doc.status != "posted" or doc.contact_id != payment.contact_id:
            raise ValidationError({"allocations": f"{doc.number or doc.id}: not an open {' or '.join(kinds)} of this contact"})
        if amount <= 0 or amount > doc.total_paise - doc.amount_paid_paise or amount > left:
            raise ValidationError({"allocations": f"{doc.number}: amount is more than what is due or left on the payment"})
        Allocation.objects.create(tenant_id=payment.tenant_id, payment=payment, document=doc, amount_paise=amount)
        Document.objects.filter(id=doc.id).update(amount_paid_paise=F("amount_paid_paise") + amount)
        left -= amount


def delete_payment(payment, *, user=None):
    """Undo: reverse its entry, take its allocations off the documents, then remove it."""
    for a in payment.allocations.all():
        Document.objects.filter(id=a.document_id).update(amount_paid_paise=F("amount_paid_paise") - a.amount_paise)
    BankLine.objects.filter(payment=payment).update(status="unmatched", payment=None)
    reverse_entry(payment.journal_entry, user=user, narration=f"Payment removed ({payment.reference or payment.id})")
    payment.delete()
