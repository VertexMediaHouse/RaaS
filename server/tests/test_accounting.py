"""L3 Accounting: documents with GST, posting, payments, notes, void, journals, review, books lock, bank, reports."""

import uuid

import pytest
from django.db import DatabaseError, connection, transaction

from core.models import Address, Contact, Membership, Tenant
from core.tenancy import tenant_context
from modules.accounting.models import Document, JournalEntry

from .conftest import client_for

DAY = "2026-12-01"


def check_now():
    with connection.cursor() as cur:
        cur.execute("set constraints all immediate")
        cur.execute("set constraints all deferred")


@pytest.fixture
def books(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        Tenant.objects.filter(id=a.id).update(state_code="24")
        buyer = Contact.objects.create(tenant=a, name="Buyer")
        Address.objects.create(tenant=a, contact=buyer, line1="1", city="Surat", state_code="24")
        vendor = Contact.objects.create(tenant=a, name="Vendor", is_vendor=True)
        Address.objects.create(tenant=a, contact=vendor, line1="2", city="Pune", state_code="27")
    c = client_for(ua, a)
    accounts = {x["system_key"]: x["id"] for x in c.get("/api/accounting/accounts?limit=100").json()["results"]}
    item = c.post("/api/items", {"name": "Chair", "sale_price_paise": 10000, "purchase_price_paise": 6000, "gst_rate_bp": 1800},
                  format="json").json()
    return a, ua, c, buyer, vendor, accounts, item


def invoice(c, contact, item, qty="2", kind="sales_invoice", **extra):
    resp = c.post("/api/accounting/documents", {"kind": kind, "contact": str(contact.id), "issued_on": DAY,
                                                "lines": [{"item": item["id"], "qty": qty}], **extra}, format="json")
    assert resp.status_code == 201, resp.content
    return resp.json()


def post(c, doc):
    resp = c.post(f"/api/accounting/documents/{doc['id']}/post")
    assert resp.status_code == 200, resp.content
    return resp.json()


def due(c, doc):
    return c.get(f"/api/accounting/documents/{doc['id']}").json()["due_paise"]


@pytest.mark.django_db
def test_signup_seeds_chart_of_accounts():
    from modules.accounting.models import Account

    tid = client_for(uuid.uuid4()).post("/api/tenants", {"name": "New"}, format="json").json()["id"]
    with tenant_context(tid):
        assert Account.objects.filter(system_key="receivable").exists()


def test_sales_invoice_posts_balanced_gst_entry(books):
    a, ua, c, buyer, _, acc, item = books
    doc = invoice(c, buyer, item)
    assert (doc["subtotal_paise"], doc["cgst_paise"], doc["sgst_paise"], doc["igst_paise"], doc["total_paise"]) == (20000, 1800, 1800, 0, 23600)
    edited = c.patch(f"/api/accounting/documents/{doc['id']}", {"lines": [{"item": item["id"], "qty": "2"}]}, format="json").json()
    assert [ln["id"] for ln in edited["lines"]] != [ln["id"] for ln in doc["lines"]]  # the response shows the new lines
    doc = post(c, edited)
    check_now()
    assert doc["number"] == "INV/26-27/0001" and doc["status"] == "posted" and doc["due_paise"] == 23600
    tb = c.get("/api/accounting/reports/trial-balance?as_of=2026-12-31").json()
    assert tb["debit_paise"] == tb["credit_paise"] == 23600
    assert {r["code"]: r["balance_paise"] for r in tb["rows"]} == {"1300": 23600, "2210": -1800, "2220": -1800, "4100": -20000}
    assert c.get("/api/accounting/reports/profit-and-loss?from=2026-12-01&to=2026-12-31").json()["profit_paise"] == 20000
    bs = c.get("/api/accounting/reports/balance-sheet?as_of=2026-12-31").json()
    assert bs["asset_paise"] == bs["liability_paise"] + bs["equity_paise"] == 23600
    # posted: the API refuses edits, and so does the database
    assert c.patch(f"/api/accounting/documents/{doc['id']}", {"due_on": "2027-01-01"}, format="json").status_code == 400
    with tenant_context(a.id), pytest.raises(DatabaseError), transaction.atomic():
        Document.objects.filter(id=doc["id"]).update(total_paise=1)
    # an owner's posting is already reviewed
    assert c.get("/api/accounting/journal-entries?review=1").json()["results"] == []


def test_payments_notes_void(books):
    a, ua, c, buyer, _, acc, item = books
    inv = post(c, invoice(c, buyer, item))
    pay = c.post("/api/accounting/payments", {"direction": "in", "contact": str(buyer.id), "paid_on": DAY, "amount_paise": 10000,
                                              "mode": "upi", "account": acc["bank"], "reference": "UTR1",
                                              "allocations": [{"document": inv["id"], "amount_paise": 10000}]}, format="json")
    assert pay.status_code == 201, pay.content
    pay = pay.json()
    assert due(c, inv) == 13600 and pay["unallocated_paise"] == 0
    too_much = c.post("/api/accounting/payments", {"direction": "in", "contact": str(buyer.id), "paid_on": DAY, "amount_paise": 50000,
                                                   "mode": "cash", "account": acc["cash"],
                                                   "allocations": [{"document": inv["id"], "amount_paise": 20000}]}, format="json")
    assert too_much.status_code == 400
    cn = post(c, invoice(c, buyer, item, qty="0.5", kind="credit_note", original_document=inv["id"]))
    assert cn["total_paise"] == 5900 and due(c, inv) == 7700
    rec = c.get("/api/accounting/reports/receivables?as_of=2026-12-31").json()
    assert rec["due_paise"] == 7700 and rec["rows"][0]["name"] == "Buyer"
    assert c.post(f"/api/accounting/documents/{inv['id']}/void").status_code == 400  # payment and note against it
    assert c.post(f"/api/accounting/documents/{cn['id']}/void").json()["status"] == "void"
    assert due(c, inv) == 13600
    assert c.delete(f"/api/accounting/payments/{pay['id']}").status_code == 204
    assert due(c, inv) == 23600
    assert c.post(f"/api/accounting/documents/{inv['id']}/void").json()["status"] == "void"
    check_now()
    tb = c.get("/api/accounting/reports/trial-balance?as_of=2026-12-31").json()
    assert all(r["balance_paise"] == 0 for r in tb["rows"])


def test_purchase_bill_from_other_state_is_igst_and_in_gst_summary(books):
    a, ua, c, buyer, vendor, acc, item = books
    bill = post(c, invoice(c, vendor, item, qty="10", kind="purchase_bill"))
    assert (bill["subtotal_paise"], bill["igst_paise"], bill["cgst_paise"], bill["place_of_supply"]) == (60000, 10800, 0, "24")
    post(c, invoice(c, buyer, item))
    s = c.get("/api/accounting/reports/gst-summary?from=2026-12-01&to=2026-12-31").json()
    assert (s["output_tax_paise"], s["input_tax_paise"], s["net_payable_paise"]) == (3600, 10800, -7200)
    assert c.get("/api/accounting/reports/payables?as_of=2026-12-31").json()["due_paise"] == 70800
    csv = c.get("/api/accounting/reports/journal.csv?from=2026-12-01&to=2026-12-31").content.decode()
    assert "708.00" in csv and csv.count("\n") == 1 + 3 + 4  # header, bill (payable, purchases, IGST), invoice (4 lines)


def test_accounting_summary(books):
    a, ua, c, buyer, vendor, acc, item = books
    inv = post(c, invoice(c, buyer, item, issued_on="2026-06-01", due_on="2026-06-15"))  # long overdue
    post(c, invoice(c, buyer, item, due_on="2099-01-01"))
    post(c, invoice(c, vendor, item, kind="purchase_bill"))
    c.post("/api/accounting/payments", {"direction": "in", "contact": str(buyer.id), "paid_on": DAY, "amount_paise": 10000,
                                        "mode": "upi", "account": acc["bank"],
                                        "allocations": [{"document": inv["id"], "amount_paise": 10000}]}, format="json")
    check_now()
    s = c.get("/api/accounting/summary?from=2026-12-01&to=2026-12-31").json()
    assert s["moved"] == {"in": 10000, "out": 0} and s["moved_before"] == {"in": 0, "out": 0}
    assert s["receivable"] == {"due_paise": 23600 * 2 - 10000, "documents": 2, "overdue": 1, "overdue_paise": 13600}
    assert s["payable"]["due_paise"] == 14160 and s["cash_paise"] == 10000 and s["to_review"] == 0
    assert len(s["by_month"]) == 6
    assert client_for(uuid.uuid4(), a).get("/api/accounting/summary").status_code == 403


def test_books_lock(books):
    a, ua, c, buyer, _, acc, item = books
    doc = invoice(c, buyer, item)
    assert c.patch("/api/accounting/settings", {"books_locked_until": "2026-12-31"}, format="json").status_code == 200
    resp = c.post(f"/api/accounting/documents/{doc['id']}/post")
    assert resp.status_code == 409 and "locked" in resp.json()["detail"]


def test_manual_journal_review_queue(books):
    a, ua, c, buyer, _, acc, item = books
    clerk = uuid.uuid4()
    with tenant_context(a.id):
        Membership.objects.create(tenant=a, user_id=clerk, role="accountant")
    k = client_for(clerk, a)
    entry = k.post("/api/accounting/journal-entries", {"entry_date": DAY, "narration": "Capital", "lines": [
        {"account": acc["bank"], "debit_paise": 100000}, {"account": acc["capital"], "credit_paise": 90000}]}, format="json").json()
    assert k.post(f"/api/accounting/journal-entries/{entry['id']}/post").status_code == 400  # unbalanced
    k.patch(f"/api/accounting/journal-entries/{entry['id']}", {"lines": [
        {"account": acc["bank"], "debit_paise": 100000}, {"account": acc["capital"], "credit_paise": 100000}]}, format="json")
    assert k.post(f"/api/accounting/journal-entries/{entry['id']}/post").json()["status"] == "posted"
    check_now()
    queue = c.get("/api/accounting/journal-entries?review=1").json()["results"]
    assert [e["id"] for e in queue] == [entry["id"]]
    c.post(f"/api/accounting/journal-entries/{entry['id']}/review")
    assert c.get("/api/accounting/journal-entries?review=1").json()["results"] == []
    rev = c.post(f"/api/accounting/journal-entries/{entry['id']}/reverse", {"on": "2026-12-02"}, format="json").json()
    assert rev["reverses"] == entry["id"]
    assert c.post(f"/api/accounting/journal-entries/{entry['id']}/reverse").status_code == 400
    ledger = c.get(f"/api/accounting/accounts/{acc['bank']}/ledger").json()
    assert [r["balance_paise"] for r in ledger["rows"]] == [100000, 0]
    with tenant_context(a.id):
        assert JournalEntry.objects.filter(status="posted").count() == 2


def test_bank_import_and_match(books):
    a, ua, c, buyer, _, acc, item = books
    rows = [{"txn_on": DAY, "description": "UPI BUYER", "amount_paise": 5000, "external_ref": "U1"},
            {"txn_on": DAY, "description": "Charges", "amount_paise": -100}]
    assert c.post("/api/accounting/bank-lines/import", {"account": acc["bank"], "rows": rows}, format="json").json()["created"] == 2
    assert c.post("/api/accounting/bank-lines/import", {"account": acc["bank"], "rows": rows}, format="json").json()["skipped"] == 2
    pay = c.post("/api/accounting/payments", {"direction": "in", "contact": str(buyer.id), "paid_on": "2026-12-02",
                                              "amount_paise": 5000, "mode": "upi", "account": acc["bank"]}, format="json").json()
    line = next(x for x in c.get("/api/accounting/bank-lines").json()["results"] if x["amount_paise"] == 5000)
    assert [s["payment"] for s in c.get(f"/api/accounting/bank-lines/{line['id']}/suggest").json()] == [pay["id"]]
    assert c.post(f"/api/accounting/bank-lines/{line['id']}/match", {"payment": pay["id"]}, format="json").json()["status"] == "matched"
    assert c.get(f"/api/accounting/bank-lines/{line['id']}/suggest").json() == []
    assert c.get("/api/accounting/reports/receivables").json()["advances"][0]["unallocated_paise"] == 5000
