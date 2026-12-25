from django.utils import timezone

from core.events import on
from core.notify import admins, notify

from .models import Session


@on("booking.booked")
def tell_staff(event):
    """The staff member booked hears of it, unless they made the booking. A booking from the public page with no staff
    member on the resource goes to owners and admins."""
    p = event.payload
    session = Session.objects.select_related("resource", "service__item").filter(id=p.get("session_id")).first()
    if session is None:
        return
    staff = session.resource.user_id
    people = [staff] if staff else admins(event.tenant_id) if p.get("source") == "booking_page" else []
    when = timezone.localtime(session.starts_at)
    notify(event.tenant_id, [u for u in people if u != event.actor_user_id], kind="booking.booked",
           title=f"Booking: {event.contact.name}, {session.service.item.name}"[:200], body=f"{when:%d %b %Y, %H:%M}",
           ref_type="booking.attendee", ref_id=p.get("attendee_id"), event=event)
