"""Postings from other modules' events. Every document posted here waits for the owner's review ("post, owner reviews")."""

import datetime
from decimal import Decimal

from django.utils import timezone

from core.events import on
from core.models import Contact, Item

from .models import Document
from .services import account, ensure_chart, post_document, post_entry, receive_or_pay, save_lines


@on("core.tenant_created")
def chart_of_accounts(event):
    ensure_chart(event.tenant_id)


def walk_in(tenant_id):
    """Documents need a party: counter sales without a customer go to one shared walk-in contact."""
    return (Contact.objects.filter(tenant_id=tenant_id, source="walk_in").first()
            or Contact.objects.create(tenant_id=tenant_id, name="Walk-in customer", source="walk_in"))


def _invoice(event, on, lines, ref_type, ref_id):
    """lines: [{item_id, description, qty, rate_paise, discount_paise?, gst_rate_bp}] -> posted sales invoice."""
    contact = event.contact or walk_in(event.tenant_id)
    doc = Document.objects.create(tenant_id=event.tenant_id, kind="sales_invoice", contact=contact, issued_on=on,
                                  supply_type="b2b" if contact.gstin else "b2c", ref_type=ref_type, ref_id=ref_id)
    items = {str(k): v for k, v in Item.objects.in_bulk([ln["item_id"] for ln in lines]).items()}
    save_lines(doc, [{"item": items[ln["item_id"]], "description": ln["description"], "qty": Decimal(str(ln["qty"])),
                      "rate_paise": ln["rate_paise"], "discount_paise": ln.get("discount_paise", 0), "gst_rate_bp": ln["gst_rate_bp"]}
                     for ln in lines])
    return post_document(doc)


def _receive(doc, p, on, ref_type, ref_id):
    """Money in: cash to the Cash account, anything else to the Bank account; allocated to the invoice up to what is due,
    any excess stays unallocated (an advance)."""
    due = doc.total_paise - Document.objects.get(id=doc.id).amount_paid_paise
    applied = min(p["amount_paise"], due)
    receive_or_pay(doc.tenant_id, direction="in", contact=doc.contact, paid_on=on, amount_paise=p["amount_paise"], mode=p["mode"],
                   account_obj=account(doc.tenant_id, "cash" if p["mode"] == "cash" else "bank"), reference=p.get("reference", ""),
                   allocations=[(doc, applied)] if applied > 0 else [], ref_type=ref_type, ref_id=ref_id)


def _day(event):
    return timezone.localdate(event.occurred_at)


@on("sales.order_completed")
def invoice_completed_order(event):
    """Completed order -> posted sales invoice and the payments taken so far."""
    p = event.payload
    on = datetime.date.fromisoformat(p["on"])
    doc = _invoice(event, on, p["lines"], "sales.order", p["order_id"])
    for pay in p["payments"]:
        _receive(doc, pay, on, "sales.payment", pay["payment_id"])


@on("sales.payment_received")
def receive_order_payment(event):
    """Payments after completion; earlier ones are received with the invoice."""
    p = event.payload
    if p.get("order_status") != "completed":
        return
    doc = Document.objects.filter(kind="sales_invoice", ref_type="sales.order", ref_id=p["order_id"], status="posted").first()
    if doc:
        _receive(doc, p, _day(event), "sales.payment", p["payment_id"])


@on("subscriptions.installment_due")
def invoice_installment(event):
    p = event.payload
    _invoice(event, datetime.date.fromisoformat(p["due_on"]),
             [{"item_id": p["item_id"], "description": p["description"], "qty": 1, "rate_paise": p["rate_paise"],
               "gst_rate_bp": Item.objects.get(id=p["item_id"]).gst_rate_bp}], "subscriptions.installment", p["installment_id"])


@on("subscriptions.installment_paid")
def receive_installment(event):
    p = event.payload
    doc = Document.objects.filter(kind="sales_invoice", ref_type="subscriptions.installment", ref_id=p["installment_id"],
                                  status="posted").first()
    if doc:
        _receive(doc, p, _day(event), "subscriptions.installment", p["installment_id"])


@on("service.job_completed")
def invoice_job(event):
    """Billable parts and services used on the job. Nothing billable (or priced at zero): no invoice."""
    p = event.payload
    lines = [ln for ln in p["lines"] if ln["billable"] and ln["rate_paise"]]
    if lines:
        _invoice(event, _day(event), lines, "service.job", p["job_id"])


@on("hrms.payroll_approved")
def salary_journal(event):
    """Gross is an expense; the net is owed to staff, the deductions to whoever they are for."""
    p, tid = event.payload, event.tenant_id
    post_entry(tid, entry_date=datetime.date.fromisoformat(p["on"]), narration=f"Salaries {p['month'][:7]}",
               ref_type="hrms.payrollrun", ref_id=p["run_id"],
               lines=[(account(tid, "salaries"), p["gross_paise"], 0, None, "Gross salaries"),
                      (account(tid, "salaries_payable"), 0, p["net_paise"], None, "Net salaries"),
                      (account(tid, "payroll_deductions"), 0, p["deductions_paise"], None, "Deductions")])


@on("hrms.payroll_paid")
def salaries_paid(event):
    p, tid = event.payload, event.tenant_id
    if p["net_paise"]:
        post_entry(tid, entry_date=datetime.date.fromisoformat(p["on"]), narration=f"Salaries {p['month'][:7]} paid",
                   ref_type="hrms.payrollrun", ref_id=p["run_id"],
                   lines=[(account(tid, "salaries_payable"), p["net_paise"], 0, None, "Net salaries"),
                          (account(tid, "cash" if p["mode"] == "cash" else "bank"), 0, p["net_paise"], None, p["mode"])])
