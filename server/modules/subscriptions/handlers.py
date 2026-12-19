from core.events import on

from .models import Subscription
from .services import use_session


@on("booking.attended")
def session_used(event):
    """A completed booking taken from a subscription uses one of its sessions (fails the completion if none are left)."""
    sub_id = event.payload.get("subscription_id")
    if sub_id:
        sub = Subscription.objects.filter(id=sub_id, contact_id=event.contact_id).first()
        if sub and sub.sessions_left is not None:
            use_session(sub, user_id=event.actor_user_id)


@on("service.job_completed")
def amc_visit_used(event):
    """A completed AMC visit uses one of the contract's visits (fails the completion if none are left)."""
    p = event.payload
    if p["kind"] == "amc_visit" and p.get("subscription_id"):
        sub = Subscription.objects.filter(id=p["subscription_id"], contact_id=event.contact_id).first()
        if sub and sub.visits_left is not None:
            use_session(sub, user_id=event.actor_user_id, kind="visit")
