"""Double-entry books (India). Every document posts a journal entry; reports read posted lines.
Database triggers (migration 0002): balanced entries, posted rows immutable, books lock, audit log."""

from django.db import models
from django.db.models import Q

from core.models import Contact, File, Item, Ref, TenantModel, Updated, enum, paise, qty


class Settings(TenantModel):
    books_locked_until = models.DateField(null=True, blank=True)
    ca_contact = models.ForeignKey(Contact, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    e_invoice_enabled = models.BooleanField(default=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant"], name="accounting_settings_one")]


class Account(TenantModel):
    code = models.CharField(max_length=20)
    name = models.CharField(max_length=200)
    type = enum("asset liability equity income expense")
    subtype = models.CharField(max_length=40, blank=True, help_text="bank, cash, receivable, payable, gst_input, gst_output, ...")
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.RESTRICT, related_name="children")
    system_key = models.CharField(max_length=60, blank=True, help_text="Stable key for postings, e.g. gst_output_cgst")
    ifsc = models.CharField(max_length=11, blank=True)
    account_last4 = models.CharField(max_length=4, blank=True)
    archived_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["tenant", "code"], name="account_code_unique"),
            models.UniqueConstraint(fields=["tenant", "system_key"], condition=~Q(system_key=""), name="account_system_key_unique"),
        ]


class JournalEntry(TenantModel, Ref):
    number = models.CharField(max_length=30)
    entry_date = models.DateField()
    narration = models.CharField(max_length=500, blank=True)
    status = enum("draft posted", default="draft")
    reverses = models.ForeignKey("self", null=True, blank=True, on_delete=models.RESTRICT, related_name="reversals")
    posted_at = models.DateTimeField(null=True, blank=True)
    posted_by = models.UUIDField(null=True, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True, help_text="Null on a posted entry = in the owner's review queue")
    reviewed_by = models.UUIDField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "number"], name="journalentry_number_unique")]
        indexes = [models.Index(fields=["tenant", "entry_date"], name="journalentry_date_idx")]


class JournalLine(TenantModel):
    entry = models.ForeignKey(JournalEntry, on_delete=models.CASCADE, related_name="lines")
    account = models.ForeignKey(Account, on_delete=models.RESTRICT, related_name="+")
    contact = models.ForeignKey(Contact, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    debit_paise = paise()
    credit_paise = paise()
    description = models.CharField(max_length=300, blank=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(debit_paise__gt=0, credit_paise=0) | Q(debit_paise=0, credit_paise__gt=0), name="journalline_one_side"
            )
        ]
        indexes = [models.Index(fields=["tenant", "account"], name="journalline_account_idx")]


class Document(TenantModel, Ref, Updated):
    """Sales invoice, credit note, purchase bill, debit note or expense."""

    kind = enum("sales_invoice credit_note purchase_bill debit_note expense")
    number = models.CharField(max_length=30, blank=True, help_text="From core_sequence per FY when posted")
    contact = models.ForeignKey(Contact, on_delete=models.RESTRICT, related_name="+")
    issued_on = models.DateField()
    due_on = models.DateField(null=True, blank=True)
    place_of_supply = models.CharField(max_length=2, blank=True)
    supply_type = enum("b2b b2c export sez", default="b2b")
    reverse_charge = models.BooleanField(default=False)
    status = enum("draft posted void", default="draft")
    subtotal_paise = paise()
    discount_paise = paise()
    cgst_paise = paise()
    sgst_paise = paise()
    igst_paise = paise()
    cess_paise = paise()
    round_off_paise = paise()
    total_paise = paise()
    amount_paid_paise = paise()
    journal_entry = models.ForeignKey(JournalEntry, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    original_document = models.ForeignKey("self", null=True, blank=True, on_delete=models.RESTRICT, related_name="adjustments")
    file = models.ForeignKey(File, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    irn = models.CharField(max_length=64, blank=True)
    irn_ack_no = models.CharField(max_length=30, blank=True)
    irn_ack_at = models.DateTimeField(null=True, blank=True)
    signed_qr = models.TextField(blank=True)
    eway_bill_no = models.CharField(max_length=20, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["tenant", "kind", "number"], condition=~Q(number=""), name="document_number_unique"),
            models.CheckConstraint(condition=Q(amount_paid_paise__gte=0, total_paise__gte=0), name="document_amounts_non_negative"),
        ]
        indexes = [models.Index(fields=["tenant", "kind", "status", "due_on"], name="document_outstanding_idx")]


class DocumentLine(TenantModel):
    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name="lines")
    item = models.ForeignKey(Item, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    description = models.CharField(max_length=300)
    hsn_sac = models.CharField(max_length=8, blank=True)
    qty = qty(default=1)
    unit = models.CharField(max_length=10, blank=True)
    rate_paise = paise()
    discount_paise = paise()
    taxable_paise = paise()
    gst_rate_bp = models.PositiveIntegerField(default=0)
    cgst_paise = paise()
    sgst_paise = paise()
    igst_paise = paise()
    cess_paise = paise()
    account = models.ForeignKey(Account, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    position = models.PositiveIntegerField(default=0)


class Payment(TenantModel, Ref):
    direction = enum("in out")
    contact = models.ForeignKey(Contact, on_delete=models.RESTRICT, related_name="+")
    paid_on = models.DateField()
    amount_paise = paise()
    mode = enum("cash upi bank card cheque other")
    account = models.ForeignKey(Account, on_delete=models.RESTRICT, related_name="+", help_text="Bank or cash account")
    reference = models.CharField(max_length=100, blank=True, help_text="UTR, cheque number")
    journal_entry = models.ForeignKey(JournalEntry, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")

    class Meta:
        constraints = [models.CheckConstraint(condition=Q(amount_paise__gt=0), name="payment_amount_positive")]


class Allocation(TenantModel):
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name="allocations")
    document = models.ForeignKey(Document, on_delete=models.RESTRICT, related_name="allocations")
    amount_paise = paise()

    class Meta:
        constraints = [models.CheckConstraint(condition=Q(amount_paise__gt=0), name="allocation_amount_positive")]


class BankLine(TenantModel):
    account = models.ForeignKey(Account, on_delete=models.RESTRICT, related_name="+")
    txn_on = models.DateField()
    description = models.CharField(max_length=500)
    amount_paise = models.BigIntegerField(help_text="Signed: + money in, - money out")
    balance_paise = models.BigIntegerField(null=True, blank=True)
    external_ref = models.CharField(max_length=100, blank=True)
    status = enum("unmatched matched ignored", default="unmatched")
    payment = models.ForeignKey(Payment, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    journal_entry = models.ForeignKey(JournalEntry, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    import_batch = models.CharField(max_length=60, blank=True)


class TallySync(TenantModel, Updated, Ref):
    """Outbox to the RaaS Tally Agent on the business's PC. Rows wait here while the PC is off.
    `key` is the unique ID that stops duplicate vouchers; failed rows are shown and retried."""

    kind = enum("party_ledger sales_voucher receipt_voucher purchase_voucher")
    key = models.CharField(max_length=80)
    status = enum("pending_approval approved sent failed", default="pending_approval")
    payload = models.JSONField(default=dict, blank=True, help_text="Frozen snapshot of what is sent")
    approved_by_user_id = models.UUIDField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    last_error = models.CharField(max_length=500, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    tally_ref = models.CharField(max_length=100, blank=True, help_text="Voucher or ledger id Tally returns")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "key"], name="tallysync_key_unique")]
        indexes = [models.Index(fields=["tenant", "status", "created_at"], name="tallysync_queue_idx")]


class TallyLedger(TenantModel):
    """Read from Tally (build step 1): ledgers and balances. A cache, replaced on each sync."""

    name = models.CharField(max_length=200)
    parent_group = models.CharField(max_length=200, blank=True)
    contact = models.ForeignKey(Contact, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    balance_paise = paise(help_text="Debit positive, credit negative")
    synced_at = models.DateTimeField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "name"], name="tallyledger_name_unique")]


class Filing(TenantModel, Updated):
    """A statutory return or payment: due-date calendar, CA review and filed proof. Tally prepares, a CA files."""

    form = enum("gstr1 gstr2b gstr3b cmp08 gstr4 gstr9 gstr9c tds_challan form138 form140 form143 form130 form131 "
                "advance_tax tax_audit itr pf esi pt")
    period_start = models.DateField()
    period_end = models.DateField()
    due_on = models.DateField()
    status = enum("upcoming prepared reviewed filed", default="upcoming")
    amount_paise = paise(help_text="Tax or challan paid, if any")
    reviewed_by_user_id = models.UUIDField(null=True, blank=True)
    filed_on = models.DateField(null=True, blank=True)
    ack_no = models.CharField(max_length=60, blank=True)
    file = models.ForeignKey(File, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    note = models.TextField(blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "form", "period_start"], name="filing_unique")]
        indexes = [models.Index(fields=["tenant", "status", "due_on"], name="filing_due_idx")]
