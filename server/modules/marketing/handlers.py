"""Marketing reacting to other modules' events."""

import logging
from datetime import timedelta

from rest_framework.exceptions import ValidationError

from core.events import on
from core.models import TimelineEvent

from . import google_client as gc
from .google_views import DEFAULT_AUTOPILOT
from .models import ChannelAccount
from .services import ask_for_review

log = logging.getLogger(__name__)
ASK_AGAIN_AFTER = timedelta(days=90)


@on("booking.attended")
def ask_for_review_after_visit(event):
    """Reviews autopilot: a finished visit asks the customer for a Google review, at most once in 90 days. Never stops
    the booking from being marked done."""
    g = ChannelAccount.objects.filter(channel="google_business", status="active").first()
    if not (g and event.contact and {**DEFAULT_AUTOPILOT, **g.settings.get("autopilot", {})}["reviews"]):
        return
    if TimelineEvent.objects.filter(contact=event.contact, module="marketing", type="review_requested",
                                    occurred_at__gte=event.occurred_at - ASK_AGAIN_AFTER).exists():
        return
    try:
        ask_for_review(event.contact)
    except (ValidationError, gc.GoogleApiError) as e:  # no consent, a clinic, no link: the visit is still done
        log.info("no review request for contact %s: %s", event.contact.id, e)
