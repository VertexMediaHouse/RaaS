"""Accounting on the dashboard: money owed to the business, what is overdue, invoiced and received in the period.
Same rules as the receivables report (reports.outstanding): no due date means due on the day of issue."""

from django.db.models import Count, F, Q, Sum
from django.utils import timezone

from core.api import between
from core.dashboard import attention, section

from .models import Document, Payment


@section("accounting", "accounting.report.view")
def accounting(user, period):
    today = timezone.localdate()
    invoices = Document.objects.filter(kind="sales_invoice", status="posted")
    unpaid = (invoices.filter(issued_on__lte=today, amount_paid_paise__lt=F("total_paise"))
              .annotate(due=F("total_paise") - F("amount_paid_paise")))
    overdue = unpaid.filter(Q(due_on__lt=today) | Q(due_on__isnull=True, issued_on__lt=today))
    owed, late = unpaid.aggregate(n=Count("id"), paise=Sum("due")), overdue.aggregate(n=Count("id"), paise=Sum("due"))
    data = {
        "receivable": {"open": owed["n"], "due_paise": owed["paise"] or 0, "overdue": late["n"], "overdue_paise": late["paise"] or 0},
        "invoiced_paise": between(invoices, period.params, "issued_on", moment=False).aggregate(s=Sum("total_paise"))["s"] or 0,
        "received_paise": between(Payment.objects.filter(direction="in"), period.params, "paid_on", moment=False)
        .aggregate(s=Sum("amount_paise"))["s"] or 0,
    }
    worst = overdue.select_related("contact").order_by("-due", "due_on").first()
    if worst:
        days = (today - (worst.due_on or worst.issued_on)).days
        more = f" · {late['n'] - 1} more overdue" if late["n"] > 1 else ""
        data["attention"] = [attention("accounting.overdue", f"{worst.contact.name} owes on invoice {worst.number}",
                                       f"{days} {'day' if days == 1 else 'days'} overdue{more}", count=late["n"],
                                       amount_paise=worst.due, ref_type="accounting.document", ref_id=worst.id)]
    return data
