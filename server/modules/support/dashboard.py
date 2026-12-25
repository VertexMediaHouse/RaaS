"""Support on the dashboard: open tickets, those nobody has, those past their due time."""

from django.db.models import Count, Q
from django.utils import timezone

from core.access import scoped
from core.dashboard import attention, section

from .models import Ticket


@section("support", "support.ticket.view")
def support(user, period):
    tickets = scoped(Ticket.objects.filter(status__in=["open", "pending"]), user, "assignee_user_id")
    n = tickets.aggregate(open=Count("id"), unassigned=Count("id", filter=Q(assignee_user_id__isnull=True)),
                          overdue=Count("id", filter=Q(due_at__lt=timezone.now())))
    data = {"tickets": n}
    if n["overdue"] or n["unassigned"]:
        parts = [f"{n['overdue']} past due" if n["overdue"] else "", f"{n['unassigned']} not assigned" if n["unassigned"] else ""]
        data["attention"] = [attention("support.tickets", "Tickets need someone", " · ".join(p for p in parts if p),
                                       count=n["overdue"] + n["unassigned"], ref_type="support.ticket")]
    return data
