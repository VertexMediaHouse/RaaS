"""Support APIs: tickets and comments. Mounted at /api/support/."""

from django.utils import timezone

from core.api import TenantViewSet, router, serializer_for
from core.events import record
from core.notify import notify
from core.numbering import next_number

from .models import Ticket, TicketComment

r = router()
CLOSED = ("resolved", "closed")


def log(ticket, type, user_id, **payload):
    record(tenant_id=ticket.tenant_id, module="support", type=type, contact=ticket.contact, actor_user_id=user_id,
           payload={"ticket_id": str(ticket.id), "number": ticket.number, **payload})


class TicketViewSet(TenantViewSet):
    perm = "support.ticket"
    queryset = Ticket.objects.select_related("contact")
    serializer_class = serializer_for(Ticket, read_only=("number", "first_response_at", "resolved_at"))
    filters = ("status", "priority", "assignee_user_id", "contact", "channel", "ref_type", "ref_id")
    search = ("number", "subject", "contact__name")
    owner_field = "assignee_user_id"

    def get_queryset(self):
        qs = super().get_queryset()
        return qs.exclude(status__in=CLOSED) if self.request.query_params.get("open") == "1" else qs

    def perform_create(self, s):
        tid = self.request.user.tenant_id
        t = s.save(tenant_id=tid, number=next_number(tid, "support.ticket", prefix="TKT", per_fy=False, width=5))
        log(t, "ticket_opened", self.request.user.id, subject=t.subject, channel=t.channel)
        self._assigned(t, None)

    def perform_update(self, s):
        status, assignee = s.instance.status, s.instance.assignee_user_id
        t = s.save()
        if t.status != status:
            if t.status in CLOSED and status not in CLOSED:
                t.resolved_at = timezone.now()
            elif t.status not in CLOSED:
                t.resolved_at = None
            t.save(update_fields=["resolved_at"])
            log(t, "ticket_status_changed", self.request.user.id, **{"from": status, "to": t.status})
        self._assigned(t, assignee)

    def _assigned(self, t, previous):
        if t.assignee_user_id and t.assignee_user_id not in (previous, self.request.user.id):
            notify(t.tenant_id, [t.assignee_user_id], kind="ticket_assigned", title=f"{t.number}: {t.subject}",
                   ref_type="support.ticket", ref_id=t.id)


class CommentViewSet(TenantViewSet):
    """Staff replies and internal notes. Customer messages arrive through channels (later: inbound events)."""

    perm = "support.ticket"
    queryset = TicketComment.objects.all()
    serializer_class = serializer_for(TicketComment, read_only=("author_user_id",))
    filters = ("ticket", "is_internal")
    ordering = "created_at"
    http_method_names = ["get", "post"]

    def perform_create(self, s):
        c = s.save(tenant_id=self.request.user.tenant_id, author_user_id=self.request.user.id)
        t = c.ticket
        if not c.is_internal:
            if t.first_response_at is None:
                t.first_response_at = c.created_at
                t.save(update_fields=["first_response_at", "updated_at"])
            log(t, "ticket_replied", c.author_user_id, comment_id=str(c.id))


r.register("tickets", TicketViewSet, basename="ticket")
r.register("comments", CommentViewSet, basename="ticket-comment")
urlpatterns = r.urls
