"""Accounting APIs. Mounted at /api/accounting/."""

import datetime

from django.db.models import F, Sum
from django.db.models.functions import TruncMonth
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import MethodNotAllowed, PermissionDenied, ValidationError
from rest_framework.response import Response

from core.access import can
from core.api import TenantSerializer, TenantViewSet, between, crud, router, serializer_for
from core.dashboard import Period
from core.models import Item
from core.numbering import next_number

from . import reports, services
from .models import Account, BankLine, Document, DocumentLine, JournalEntry, JournalLine, Payment, Settings

r = router()


class AccountViewSet(crud(Account, "accounting.account", filters=("type", "subtype", "parent"), search=("name", "code"),
                          ordering="code", read_only=("system_key",))):
    def get_queryset(self):
        services.ensure_chart(self.request.user.tenant_id)
        return super().get_queryset()

    def perform_destroy(self, acc):
        if acc.system_key:
            raise ValidationError("System accounts are used for posting and cannot be deleted")
        acc.delete()

    @action(detail=True, verb="view")
    def ledger(self, request, pk=None):
        """Posted lines with a running balance (debit minus credit). ?from=&to="""
        acc, p = self.get_object(), request.query_params
        start, end = reports.parse_day(p.get("from"), datetime.date.min), reports.parse_day(p.get("to"), datetime.date.max)
        before = JournalLine.objects.filter(account=acc, entry__status="posted", entry__entry_date__lt=start).aggregate(
            d=Sum("debit_paise", default=0), c=Sum("credit_paise", default=0))
        balance = before["d"] - before["c"]
        rows, opening = [], balance
        for ln in (JournalLine.objects.filter(account=acc, entry__status="posted", entry__entry_date__gte=start, entry__entry_date__lte=end)
                   .select_related("entry", "contact").order_by("entry__entry_date", "entry__number")):
            balance += ln.debit_paise - ln.credit_paise
            rows.append({"date": ln.entry.entry_date, "entry": ln.entry_id, "number": ln.entry.number, "narration": ln.entry.narration,
                         "contact": ln.contact.name if ln.contact else None, "debit_paise": ln.debit_paise,
                         "credit_paise": ln.credit_paise, "balance_paise": balance})
        return Response({"opening_paise": opening, "rows": rows, "closing_paise": balance})


r.register("accounts", AccountViewSet, basename="account")


@api_view(["GET", "PATCH"])
def settings_view(request):
    s, _ = Settings.objects.get_or_create(tenant_id=request.user.tenant_id)
    ser = serializer_for(Settings)(s, data=request.data, partial=True) if request.method == "PATCH" else serializer_for(Settings)(s)
    if request.method == "PATCH":
        if not can(request.user, "accounting.settings.edit"):
            raise PermissionDenied("Needs permission accounting.settings.edit")
        ser.is_valid(raise_exception=True)
        ser.save()
    return Response(ser.data)


# ---------------------------------------------------------------- documents

LINE_INPUT = ["item", "description", "hsn_sac", "qty", "unit", "rate_paise", "discount_paise", "gst_rate_bp", "account"]


class DocumentLineSerializer(serializers.ModelSerializer):
    item = serializers.PrimaryKeyRelatedField(queryset=Item.objects.all(), required=False, allow_null=True)
    account = serializers.PrimaryKeyRelatedField(queryset=Account.objects.all(), required=False, allow_null=True)
    description = serializers.CharField(max_length=300, required=False)

    class Meta:
        model = DocumentLine
        exclude = ["tenant", "document", "created_at"]
        read_only_fields = ["id", "taxable_paise", "cgst_paise", "sgst_paise", "igst_paise", "cess_paise", "position"]


class DocumentSerializer(TenantSerializer):
    lines = DocumentLineSerializer(many=True, required=False)
    contact_name = serializers.CharField(source="contact.name", read_only=True)
    due_paise = serializers.SerializerMethodField()

    class Meta(TenantSerializer.Meta):
        model = Document
        read_only_fields = [*TenantSerializer.Meta.read_only_fields, "number", "status", "subtotal_paise", "discount_paise",
                            "cgst_paise", "sgst_paise", "igst_paise", "cess_paise", "total_paise", "amount_paid_paise",
                            "journal_entry", "irn", "irn_ack_no", "irn_ack_at", "signed_qr"]

    def get_due_paise(self, doc):
        return doc.total_paise - doc.amount_paid_paise if doc.status == "posted" else 0

    def create(self, data):
        lines = data.pop("lines", [])
        return services.save_lines(Document.objects.create(**data), lines)

    def update(self, doc, data):
        if doc.status != "draft":
            raise ValidationError("Only a draft document can change")
        lines = data.pop("lines", None)
        if "contact" in data or "supply_type" in data:
            doc.place_of_supply = data.get("place_of_supply", "")  # recompute from the new party unless given
        for k, v in data.items():
            setattr(doc, k, v)
        if lines is None:
            lines = [{f: getattr(ln, f) for f in LINE_INPUT} for ln in doc.lines.select_related("item", "account").order_by("position")]
        return services.save_lines(doc, lines)


class DocumentViewSet(TenantViewSet):
    perm = "accounting.document"
    queryset = Document.objects.select_related("contact").prefetch_related("lines")
    serializer_class = DocumentSerializer
    filters = ("kind", "status", "contact", "supply_type", "ref_type", "ref_id")
    search = ("number", "contact__name")
    ordering = "-created_at"

    def get_queryset(self):
        qs, p = super().get_queryset(), self.request.query_params
        if p.get("open") == "1":
            qs = qs.filter(status="posted", amount_paid_paise__lt=F("total_paise"))
        if p.get("overdue") == "1":
            qs = qs.filter(status="posted", amount_paid_paise__lt=F("total_paise"), due_on__lt=timezone.localdate())
        return qs

    def perform_destroy(self, doc):
        if doc.status != "draft":
            raise ValidationError("Only a draft can be deleted; void a posted document")
        doc.delete()

    @action(detail=True, methods=["post"], verb="post")
    def post(self, request, pk=None):
        return Response(self.get_serializer(services.post_document(self.get_object(), user=request.user)).data)

    @action(detail=True, methods=["post"], verb="void")
    def void(self, request, pk=None):
        return Response(self.get_serializer(services.void_document(self.get_object(), user=request.user)).data)


r.register("documents", DocumentViewSet, basename="document")


# ---------------------------------------------------------------- payments


class AllocationInput(serializers.Serializer):
    document = serializers.PrimaryKeyRelatedField(queryset=Document.objects.all())
    amount_paise = serializers.IntegerField(min_value=1)


class PaymentSerializer(TenantSerializer):
    allocations = AllocationInput(many=True, required=False, write_only=True)
    allocated = serializers.SerializerMethodField()
    unallocated_paise = serializers.SerializerMethodField()
    contact_name = serializers.CharField(source="contact.name", read_only=True)

    class Meta(TenantSerializer.Meta):
        model = Payment
        read_only_fields = [*TenantSerializer.Meta.read_only_fields, "journal_entry"]

    def get_allocated(self, p):
        return [{"document": a.document_id, "number": a.document.number, "amount_paise": a.amount_paise}
                for a in p.allocations.select_related("document")]

    def get_unallocated_paise(self, p):
        return services.unallocated(p)

    def create(self, data):
        return services.receive_or_pay(
            data["tenant_id"], direction=data["direction"], contact=data["contact"], paid_on=data["paid_on"],
            amount_paise=data["amount_paise"], mode=data["mode"], account_obj=data["account"], reference=data.get("reference", ""),
            allocations=[(a["document"], a["amount_paise"]) for a in data.get("allocations", [])], user=self.context["request"].user,
            ref_type=data.get("ref_type", ""), ref_id=data.get("ref_id"))


class PaymentViewSet(TenantViewSet):
    """Payments are posted when created. A mistake is undone with DELETE (reversal entry), not edited."""

    perm = "accounting.payment"
    queryset = Payment.objects.select_related("contact")
    serializer_class = PaymentSerializer
    filters = ("direction", "contact", "mode", "account")
    search = ("reference", "contact__name")
    http_method_names = ["get", "post", "delete"]

    def perform_destroy(self, payment):
        services.delete_payment(payment, user=self.request.user)

    @action(detail=True, methods=["post"], verb="create")
    def allocate(self, request, pk=None):
        payment = self.get_object()
        s = AllocationInput(data=request.data.get("allocations", []), many=True)
        s.is_valid(raise_exception=True)
        services.allocate(payment, [(a["document"], a["amount_paise"]) for a in s.validated_data])
        return Response(self.get_serializer(payment).data)


r.register("payments", PaymentViewSet, basename="payment")


# ---------------------------------------------------------------- journal entries


class JournalLineSerializer(serializers.ModelSerializer):
    class Meta:
        model = JournalLine
        fields = ["id", "account", "contact", "debit_paise", "credit_paise", "description"]
        read_only_fields = ["id"]


class JournalEntrySerializer(TenantSerializer):
    lines = JournalLineSerializer(many=True, required=False)

    class Meta(TenantSerializer.Meta):
        model = JournalEntry
        read_only_fields = [*TenantSerializer.Meta.read_only_fields, "number", "status", "reverses", "posted_at", "posted_by",
                            "reviewed_at", "reviewed_by"]

    def _lines(self, entry, lines):
        JournalLine.objects.filter(entry=entry).delete()
        JournalLine.objects.bulk_create(JournalLine(tenant_id=entry.tenant_id, entry=entry, **ln) for ln in lines)

    def create(self, data):
        lines = data.pop("lines", [])
        entry = JournalEntry.objects.create(number=next_number(data["tenant_id"], "accounting.journal", prefix="JV",
                                                               day=data["entry_date"]), **data)
        self._lines(entry, lines)
        return entry

    def update(self, entry, data):
        if entry.status != "draft":
            raise ValidationError("Posted entries cannot change; reverse them")
        lines = data.pop("lines", None)
        for k, v in data.items():
            setattr(entry, k, v)
        entry.save()
        if lines is not None:
            self._lines(entry, lines)
        return entry


class JournalEntryViewSet(TenantViewSet):
    perm = "accounting.journal"
    queryset = JournalEntry.objects.prefetch_related("lines")
    serializer_class = JournalEntrySerializer
    filters = ("status", "ref_type", "ref_id")
    search = ("number", "narration")
    ordering = "-created_at"

    def get_queryset(self):
        qs = super().get_queryset()
        return qs.filter(status="posted", reviewed_at__isnull=True) if self.request.query_params.get("review") == "1" else qs

    def perform_destroy(self, entry):
        if entry.status != "draft":
            raise ValidationError("Posted entries cannot be deleted; reverse them")
        entry.delete()

    @action(detail=True, methods=["post"], verb="post")
    def post(self, request, pk=None):
        entry = self.get_object()
        if entry.status != "draft":
            raise ValidationError("Entry is already posted")
        return Response(self.get_serializer(services.post_draft_entry(entry, user=request.user)).data)

    @action(detail=True, methods=["post"], verb="post")
    def reverse(self, request, pk=None):
        day = reports.parse_day(request.data.get("on"))
        return Response(self.get_serializer(services.reverse_entry(self.get_object(), on=day, user=request.user)).data, status=201)

    @action(detail=True, methods=["post"], verb="review")
    def review(self, request, pk=None):
        entry = self.get_object()
        if entry.status != "posted":
            raise ValidationError("Only posted entries are reviewed")
        entry.reviewed_at, entry.reviewed_by = timezone.now(), request.user.id
        entry.save(update_fields=["reviewed_at", "reviewed_by"])
        return Response(self.get_serializer(entry).data)


r.register("journal-entries", JournalEntryViewSet, basename="journal-entry")


# ---------------------------------------------------------------- bank lines


class BankLineViewSet(TenantViewSet):
    """Statement lines. The client parses the bank's file and sends rows (formats vary by bank)."""

    perm = "accounting.bank"
    queryset = BankLine.objects.all()
    serializer_class = serializer_for(BankLine, read_only=("status", "payment", "journal_entry"))
    filters = ("account", "status", "import_batch")
    search = ("description", "external_ref")
    ordering = "-txn_on"
    http_method_names = ["get", "post", "delete"]

    def create(self, request, *args, **kwargs):
        raise MethodNotAllowed("POST", detail="Use bank-lines/import")

    @action(detail=False, methods=["post"], url_path="import", verb="create")
    def import_rows(self, request):
        """{account, rows: [{txn_on, description, amount_paise, balance_paise?, external_ref?}]}. Rows already imported
        (same account, date, amount, reference) are skipped."""
        acc = Account.objects.filter(id=request.data.get("account"), subtype="bank").first()
        if not acc:
            raise ValidationError({"account": "A bank account"})
        batch = timezone.now().strftime("%Y%m%d%H%M%S")
        s = serializer_for(BankLine, read_only=("status", "payment", "journal_entry", "account", "import_batch"))(
            data=request.data.get("rows", []), many=True)
        s.is_valid(raise_exception=True)
        created = 0
        for row in s.validated_data:
            dup = BankLine.objects.filter(account=acc, txn_on=row["txn_on"], amount_paise=row["amount_paise"],
                                          external_ref=row.get("external_ref", ""), description=row["description"]).exists()
            if not dup:
                BankLine.objects.create(tenant_id=request.user.tenant_id, account=acc, import_batch=batch, **row)
                created += 1
        return Response({"import_batch": batch, "created": created, "skipped": len(s.validated_data) - created}, status=201)

    @action(detail=True, verb="view")
    def suggest(self, request, pk=None):
        """Unmatched payments on the same account with the same amount, within 5 days."""
        line = self.get_object()
        direction, amount = ("in", line.amount_paise) if line.amount_paise > 0 else ("out", -line.amount_paise)
        matched = BankLine.objects.exclude(payment=None).values("payment_id")
        qs = (Payment.objects.filter(account=line.account, direction=direction, amount_paise=amount,
                                     paid_on__range=(line.txn_on - datetime.timedelta(days=5), line.txn_on + datetime.timedelta(days=5)))
              .exclude(id__in=matched).select_related("contact"))
        return Response([{"payment": p.id, "contact": p.contact.name, "paid_on": p.paid_on, "reference": p.reference} for p in qs])

    @action(detail=True, methods=["post"], verb="edit")
    def match(self, request, pk=None):
        line = self.get_object()
        payment = Payment.objects.filter(id=request.data.get("payment"), account=line.account).first()
        signed = (payment.amount_paise if payment.direction == "in" else -payment.amount_paise) if payment else None
        if signed != line.amount_paise:
            raise ValidationError({"payment": "A payment on this account with the same amount and direction"})
        line.payment, line.status = payment, "matched"
        line.save(update_fields=["payment", "status"])
        return Response(self.get_serializer(line).data)

    @action(detail=True, methods=["post"], verb="edit")
    def ignore(self, request, pk=None):
        line = self.get_object()
        line.status, line.payment = ("unmatched" if request.data.get("restore") else "ignored"), None
        line.save(update_fields=["status", "payment"])
        return Response(self.get_serializer(line).data)


r.register("bank-lines", BankLineViewSet, basename="bank-line")


# ---------------------------------------------------------------- reports


def _report(request):
    if not can(request.user, "accounting.report.view"):
        raise PermissionDenied("Needs permission accounting.report.view")
    p, today = request.query_params, timezone.localdate()
    return reports.parse_day(p.get("from"), today.replace(day=1)), reports.parse_day(p.get("to"), today), reports.parse_day(p.get("as_of"), today)


@api_view(["GET"])
def report(request, name):
    start, end, as_of = _report(request)
    if name == "trial-balance":
        return Response(reports.trial_balance(as_of))
    if name == "profit-and-loss":
        return Response(reports.profit_and_loss(start, end))
    if name == "balance-sheet":
        return Response(reports.balance_sheet(as_of))
    if name in ("receivables", "payables"):
        return Response(reports.outstanding("receivable" if name == "receivables" else "payable", as_of))
    if name == "gst-summary":
        return Response(reports.gst_summary(start, end))
    if name == "journal.csv":
        resp = HttpResponse(reports.journal_csv(start, end), content_type="text/csv")
        resp["Content-Disposition"] = f'attachment; filename="journal-{start}-{end}.csv"'
        return resp
    return Response({"detail": "Unknown report"}, status=404)


@api_view(["GET"])
def summary(request):
    """Accounts > Overview, ?from=&to= (default this month so far): money in and out in the period and the one before, what
    is owed both ways today, cash and bank balance, six months of money in and out, posted entries waiting for review."""
    if not can(request.user, "accounting.report.view"):
        raise PermissionDenied("Needs permission accounting.report.view")
    period, today = Period.parse(request.query_params), timezone.localdate()

    def moved(params):
        return {d: between(Payment.objects.filter(direction=d), params, "paid_on", moment=False).aggregate(s=Sum("amount_paise"))["s"] or 0
                for d in ("in", "out")}

    def owed(side):
        o = reports.outstanding(side, today)
        docs = [d for r in o["rows"] for d in r["documents"]]
        return {"due_paise": o["due_paise"], "documents": len(docs), "overdue": sum(1 for d in docs if d["days_overdue"] > 0),
                "overdue_paise": sum(d["due_paise"] for d in docs if d["days_overdue"] > 0)}

    cash = JournalLine.objects.filter(entry__status="posted", account__subtype__in=["bank", "cash"]).aggregate(
        d=Sum("debit_paise", default=0), c=Sum("credit_paise", default=0))
    since = (today.replace(day=1) - datetime.timedelta(days=150)).replace(day=1)  # this month and the five before
    months = {}
    for r in (Payment.objects.filter(paid_on__gte=since).annotate(m=TruncMonth("paid_on")).values("m", "direction")
              .annotate(s=Sum("amount_paise"))):
        months.setdefault(r["m"].strftime("%Y-%m"), {"in_paise": 0, "out_paise": 0})[f"{r['direction']}_paise"] = r["s"]
    keys, m = [], since
    while m <= today:
        keys.append(m.strftime("%Y-%m"))
        m = (m + datetime.timedelta(days=32)).replace(day=1)
    return Response({
        "from": period.start, "to": period.end, "previous": {"from": period.prev_start, "to": period.prev_end},
        "moved": moved(period.params), "moved_before": moved(period.prev_params),
        "receivable": owed("receivable"), "payable": owed("payable"),
        "cash_paise": cash["d"] - cash["c"],
        "by_month": [{"month": k, **months.get(k, {"in_paise": 0, "out_paise": 0})} for k in keys],
        "to_review": JournalEntry.objects.filter(status="posted", reviewed_at__isnull=True).count(),
    })
