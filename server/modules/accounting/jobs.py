from django.db.models import F, Q
from django.utils import timezone

from core.events import record
from core.jobs import every
from core.models import TimelineEvent
from core.notify import admins, notify

from .models import Document


@every("accounting.overdue_invoices")
def overdue_invoices(tenant_id, now):
    """Once per invoice, when it falls due unpaid: an event on the customer's timeline and a note to owners and admins.
    Same rule as the receivables report: no due date means due on the day of issue."""
    today = timezone.localdate(now)
    late = list(Document.objects.filter(kind="sales_invoice", status="posted", issued_on__lte=today,
                                        amount_paid_paise__lt=F("total_paise"))
                .filter(Q(due_on__lt=today) | Q(due_on__isnull=True, issued_on__lt=today)).select_related("contact"))
    seen = set(TimelineEvent.objects.filter(module="accounting", type="invoice_overdue",
                                            payload__document_id__in=[str(d.id) for d in late])
               .values_list("payload__document_id", flat=True))
    people = admins(tenant_id)
    for doc in late:
        if str(doc.id) in seen:
            continue
        due = doc.total_paise - doc.amount_paid_paise
        event = record(tenant_id=tenant_id, module="accounting", type="invoice_overdue", contact=doc.contact, payload={
            "document_id": str(doc.id), "number": doc.number, "due_on": str(doc.due_on or doc.issued_on), "due_paise": due})
        notify(tenant_id, people, kind="accounting.overdue", title=f"Overdue: {doc.number}, {doc.contact.name}"[:200],
               body=f"Due {doc.due_on or doc.issued_on:%d %b %Y}", ref_type="accounting.document", ref_id=doc.id, event=event)
