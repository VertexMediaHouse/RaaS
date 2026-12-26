"""Marketing on the dashboard: how fast chats get a first reply, chats that need a person, and the AI agents."""

import statistics

from django.db.models import OuterRef, Q, Subquery

from core.api import between
from core.dashboard import attention, section

from .models import Agent, Conversation, Message


def first_reply_seconds(params):
    """Seconds from a chat's first message in to the first reply after it, for chats whose first message came in the
    period. Chats nobody answered yet are left out."""
    first_in = Message.objects.filter(conversation=OuterRef("pk"), direction="in").order_by("created_at").values("created_at")[:1]
    first_out = (Message.objects.filter(conversation=OuterRef("pk"), direction="out", created_at__gte=OuterRef("first_in"))
                 .order_by("created_at").values("created_at")[:1])
    chats = between(Conversation.objects.annotate(first_in=Subquery(first_in)), params, "first_in")
    # ponytail: the gaps come to Python for the median; a percentile_cont query if tenants reach many thousand chats.
    return [(o - i).total_seconds() for i, o in chats.annotate(first_out=Subquery(first_out))
            .filter(first_out__isnull=False).values_list("first_in", "first_out")]


def median(xs):
    return round(statistics.median(xs)) if xs else None


@section("marketing", "marketing.summary.view")
def marketing(user, period):
    now, before = first_reply_seconds(period.params), first_reply_seconds(period.prev_params)
    needs_you = Conversation.objects.exclude(status="closed").filter(Q(ai_enabled=False) | ~Q(handover_reason="")).count()
    replies = between(Message.objects.filter(direction="out", by_ai=True), period.params, "created_at")
    data = {
        "first_reply": {"median_s": median(now), "previous_median_s": median(before), "chats": len(now)},
        "needs_you": needs_you,
        "ai_replies": replies.count(),
        "agents": [{"id": a.id, "name": a.name, "kind": a.kind, "enabled": a.enabled}
                   for a in Agent.objects.order_by("kind", "name")],
    }
    if needs_you:
        data["attention"] = [attention("marketing.needs_you", f"{needs_you} {'chat needs' if needs_you == 1 else 'chats need'} a person",
                                       "The AI handed them over or is paused", count=needs_you, ref_type="marketing.conversation")]
    return data
