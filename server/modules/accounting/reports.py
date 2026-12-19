"""Reports read posted journal lines (books) or posted documents (GST, outstanding). Amounts in paise."""

import datetime

from django.db.models import F, Q, Sum

from core.exports import csv_text, rupees

from .models import Account, Document, DocumentLine, JournalLine, Payment


def _balances(**entry_filter):
    rows = (JournalLine.objects.filter(entry__status="posted", **{f"entry__{k}": v for k, v in entry_filter.items()})
            .values("account_id").annotate(d=Sum("debit_paise"), c=Sum("credit_paise")))
    return {r["account_id"]: (r["d"], r["c"]) for r in rows}


def _accounts():
    return Account.objects.order_by("code")


def trial_balance(as_of):
    sums = _balances(entry_date__lte=as_of)
    rows = [{"account": a.id, "code": a.code, "name": a.name, "type": a.type, "debit_paise": sums[a.id][0],
             "credit_paise": sums[a.id][1], "balance_paise": sums[a.id][0] - sums[a.id][1]} for a in _accounts() if a.id in sums]
    return {"as_of": as_of, "rows": rows, "debit_paise": sum(r["debit_paise"] for r in rows),
            "credit_paise": sum(r["credit_paise"] for r in rows)}


def profit_and_loss(start, end):
    sums = _balances(entry_date__gte=start, entry_date__lte=end)
    out = {"from": start, "to": end, "income": [], "expense": []}
    for a in _accounts().filter(type__in=["income", "expense"]):
        if a.id in sums:
            d, c = sums[a.id]
            out[a.type].append({"account": a.id, "code": a.code, "name": a.name, "amount_paise": c - d if a.type == "income" else d - c})
    out["income_paise"] = sum(r["amount_paise"] for r in out["income"])
    out["expense_paise"] = sum(r["amount_paise"] for r in out["expense"])
    out["profit_paise"] = out["income_paise"] - out["expense_paise"]
    return out


def balance_sheet(as_of):
    """Assets = liabilities + equity, with profit to date shown as its own equity line."""
    sums = _balances(entry_date__lte=as_of)
    out = {"as_of": as_of, "asset": [], "liability": [], "equity": []}
    profit = 0
    for a in _accounts():
        if a.id not in sums:
            continue
        d, c = sums[a.id]
        if a.type in ("income", "expense"):
            profit += c - d
            continue
        out[a.type].append({"account": a.id, "code": a.code, "name": a.name, "amount_paise": d - c if a.type == "asset" else c - d})
    out["equity"].append({"account": None, "code": "", "name": "Profit to date", "amount_paise": profit})
    for t in ("asset", "liability", "equity"):
        out[f"{t}_paise"] = sum(r["amount_paise"] for r in out[t])
    return out


BUCKETS = [("current", None, 0), ("1_30", 1, 30), ("31_60", 31, 60), ("61_90", 61, 90), ("over_90", 91, None)]


def outstanding(side, as_of):
    """side: receivable (sales invoices) or payable (bills and expenses). Ageing by days past due (issued date if no due date)."""
    kinds = ["sales_invoice"] if side == "receivable" else ["purchase_bill", "expense"]
    docs = (Document.objects.filter(kind__in=kinds, status="posted", issued_on__lte=as_of, amount_paid_paise__lt=F("total_paise"))
            .select_related("contact").order_by("due_on", "issued_on"))
    by_contact = {}
    for doc in docs:
        due = doc.total_paise - doc.amount_paid_paise
        days = (as_of - (doc.due_on or doc.issued_on)).days
        bucket = next(name for name, lo, hi in BUCKETS if (lo is None and days <= 0) or (lo and days >= lo and (hi is None or days <= hi)))
        c = by_contact.setdefault(doc.contact_id, {"contact": doc.contact_id, "name": doc.contact.name, "due_paise": 0,
                                                   **{f"{b[0]}_paise": 0 for b in BUCKETS}, "documents": []})
        c["due_paise"] += due
        c[f"{bucket}_paise"] += due
        c["documents"].append({"id": doc.id, "number": doc.number, "issued_on": doc.issued_on, "due_on": doc.due_on,
                               "due_paise": due, "days_overdue": max(days, 0)})
    advances = (Payment.objects.filter(direction="in" if side == "receivable" else "out", paid_on__lte=as_of)
                .annotate(used=Sum("allocations__amount_paise")).filter(Q(used__isnull=True) | Q(used__lt=F("amount_paise"))))
    rows = sorted(by_contact.values(), key=lambda r: -r["due_paise"])
    return {"as_of": as_of, "side": side, "rows": rows, "due_paise": sum(r["due_paise"] for r in rows),
            "advances": [{"payment": p.id, "contact": p.contact_id, "paid_on": p.paid_on,
                          "unallocated_paise": p.amount_paise - (p.used or 0)} for p in advances]}


def gst_summary(start, end):
    """Output tax (sales invoices minus credit notes) and input tax (bills, expenses minus debit notes) by rate."""
    def by_rate(kinds_plus, kinds_minus):
        rows = {}
        for sign, kinds in ((1, kinds_plus), (-1, kinds_minus)):
            q = (DocumentLine.objects.filter(document__kind__in=kinds, document__status="posted",
                                             document__issued_on__gte=start, document__issued_on__lte=end)
                 .values("gst_rate_bp").annotate(taxable=Sum("taxable_paise"), cgst=Sum("cgst_paise"), sgst=Sum("sgst_paise"),
                                                 igst=Sum("igst_paise"), cess=Sum("cess_paise")))
            for r in q:
                row = rows.setdefault(r["gst_rate_bp"], {"gst_rate_bp": r["gst_rate_bp"], "taxable_paise": 0, "cgst_paise": 0,
                                                         "sgst_paise": 0, "igst_paise": 0, "cess_paise": 0})
                for k in ("taxable", "cgst", "sgst", "igst", "cess"):
                    row[f"{k}_paise"] += sign * r[k]
        return sorted(rows.values(), key=lambda r: r["gst_rate_bp"])

    output = by_rate(["sales_invoice"], ["credit_note"])
    inputs = by_rate(["purchase_bill", "expense"], ["debit_note"])
    tax = lambda rows: sum(r["cgst_paise"] + r["sgst_paise"] + r["igst_paise"] + r["cess_paise"] for r in rows)  # noqa: E731
    return {"from": start, "to": end, "output": output, "input": inputs, "output_tax_paise": tax(output),
            "input_tax_paise": tax(inputs), "net_payable_paise": tax(output) - tax(inputs)}


def journal_csv(start, end):
    """Day book for the CA: one row per posted journal line. Amounts in rupees with two decimals."""
    lines = (JournalLine.objects.filter(entry__status="posted", entry__entry_date__gte=start, entry__entry_date__lte=end)
             .select_related("entry", "account", "contact").order_by("entry__entry_date", "entry__number", "debit_paise"))
    return csv_text(["date", "entry", "narration", "account_code", "account", "contact", "debit", "credit", "description"],
                    ([ln.entry.entry_date, ln.entry.number, ln.entry.narration, ln.account.code, ln.account.name,
                      ln.contact.name if ln.contact else "", rupees(ln.debit_paise), rupees(ln.credit_paise), ln.description]
                     for ln in lines))


def parse_day(value, default=None):
    return datetime.date.fromisoformat(value) if value else default
