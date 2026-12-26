"""Free slots and bookings. Appointments (service capacity 1) create a session on a free resource; classes and batches
(capacity > 1) are sessions staff schedule, which customers join while seats are left. The database refuses two live
sessions on one resource at the same time (session_no_overlap)."""

import datetime

from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core.events import record

from .models import Attendee, Availability, Resource, Session, TimeOff

LIVE = ("booked", "confirmed", "checked_in", "in_progress", "completed")


def _busy(resource, start, end):
    """Sessions (padded by their service's buffer) and time off overlapping [start, end)."""
    sessions = [(s.starts_at, s.ends_at + datetime.timedelta(minutes=s.service.buffer_min))
                for s in Session.objects.filter(resource=resource, starts_at__lt=end + datetime.timedelta(hours=12),
                                                ends_at__gt=start - datetime.timedelta(hours=12))
                .exclude(status="cancelled").select_related("service")]
    off = list(TimeOff.objects.filter(resource=resource, starts_at__lt=end, ends_at__gt=start).values_list("starts_at", "ends_at"))
    return sessions + off


def resources_for(service):
    return Resource.objects.filter(id__in=service.resource_ids, archived_at__isnull=True)


def _day(res, day):
    """Local availability windows and busy spans of a resource for one day."""
    tz = timezone.get_current_timezone()
    start = datetime.datetime.combine(day, datetime.time(), tz)
    windows = [(datetime.datetime.combine(day, av.start_time, tz), datetime.datetime.combine(day, av.end_time, tz))
               for av in Availability.objects.filter(resource=res, weekday=day.weekday()).order_by("start_time")]
    return windows, _busy(res, start, start + datetime.timedelta(days=1))


def _fits(t, service, windows, busy, now):
    end = t + datetime.timedelta(minutes=service.duration_min)
    padded = end + datetime.timedelta(minutes=service.buffer_min)
    return (t > now and any(w0 <= t and end <= w1 for w0, w1 in windows)
            and not any(b0 < padded and t < b1 for b0, b1 in busy))


def appointment_slots(service, day, resource=None, step_min=15, now=None):
    """[(starts_at, resource)] for a capacity-1 service on a local day, inside availability, clear of sessions and time off."""
    now, out = now or timezone.now(), []
    for res in [resource] if resource else resources_for(service):
        windows, busy = _day(res, day)
        for w0, w1 in windows:
            t = w0
            while t < w1:
                if _fits(t, service, windows, busy, now):
                    out.append((t, res))
                t += datetime.timedelta(minutes=step_min)
    return sorted(out, key=lambda x: x[0])


def free_resource(service, starts_at, resource=None, staff=False):
    """A resource free at `starts_at`. Staff may book a resource with no timings at all (salespeople) at any free time."""
    day = timezone.localtime(starts_at).date()
    for res in [resource] if resource else resources_for(service):
        if str(res.id) not in map(str, service.resource_ids):
            continue
        windows, busy = _day(res, day)
        if staff and not res.availability.exists():
            windows = [(starts_at, starts_at + datetime.timedelta(minutes=service.duration_min))]
        if _fits(starts_at, service, windows, busy, timezone.now()):
            return res
    return None


def class_sessions(service, day):
    """Scheduled sessions of a class/batch service on a local day with seats left: [(session, seats_left)]."""
    tz = timezone.get_current_timezone()
    start = datetime.datetime.combine(day, datetime.time(), tz)
    qs = (Session.objects.filter(service=service, status="scheduled", starts_at__gte=start, starts_at__lt=start + datetime.timedelta(days=1))
          .annotate(taken=Count("attendees", filter=Q(attendees__status__in=LIVE))).order_by("starts_at"))
    return [(s, s.capacity - s.taken) for s in qs if s.capacity > s.taken]


def _event(att, type, user_id=None, **payload):
    s = att.session
    record(tenant_id=att.tenant_id, module="booking", type=type, contact=att.contact, actor_user_id=user_id,
           payload={"attendee_id": str(att.id), "session_id": str(s.id), "service_id": str(s.service_id), "starts_at": s.starts_at.isoformat(),
                    "subscription_id": str(att.subscription_id) if att.subscription_id else None, **payload})


def book(tenant_id, *, contact, service=None, starts_at=None, resource=None, session=None, source="staff", subscription_id=None,
         notes="", user_id=None, **payload):
    """Either {service, starts_at, resource?} for an appointment, or {session} to join a class."""
    if session is None:
        if service is None or starts_at is None:
            raise ValidationError("Give a session, or a service and a start time")
        if service.capacity > 1:
            raise ValidationError({"session": "This service runs as scheduled sessions: book one of them"})
        res = free_resource(service, starts_at, resource, staff=source == "staff")
        if not res:
            raise ValidationError({"starts_at": "Not free at that time"})
        with transaction.atomic():  # the database constraint is the final word if two people take the same slot
            session = Session.objects.create(tenant_id=tenant_id, service=service, resource=res, starts_at=starts_at,
                                             ends_at=starts_at + datetime.timedelta(minutes=service.duration_min), capacity=1)
    else:
        session = Session.objects.select_for_update().get(id=session.id)
        if session.status != "scheduled" or session.starts_at <= timezone.now():
            raise ValidationError({"session": "This session is not open for booking"})
        if session.attendees.filter(status__in=LIVE).count() >= session.capacity:
            raise ValidationError({"session": "No seats left"})
        if session.attendees.filter(contact=contact).exclude(status="cancelled").exists():
            raise ValidationError({"contact": "Already booked on this session"})
    # one row per contact and session: booking again after a cancellation reuses it
    att, _ = Attendee.objects.update_or_create(tenant_id=tenant_id, session=session, contact=contact, defaults={
        "status": "booked", "source": source, "subscription_id": subscription_id, "notes": notes})
    _event(att, "booked", user_id, source=source, **payload)
    return att


MOVES = {
    "confirmed": ("booked",),
    "checked_in": ("booked", "confirmed"),
    "in_progress": ("checked_in",),  # with the doctor (or stylist): the waiting room queue moves on
    "completed": ("booked", "confirmed", "checked_in", "in_progress"),
    "no_show": ("booked", "confirmed"),
    "cancelled": ("booked", "confirmed"),
}


def set_status(att, status, *, user_id=None):
    """Attendance. `booking.attended` (completed) is what other modules count, e.g. a subscription session used."""
    if att.status not in MOVES[status]:
        raise ValidationError(f"Cannot go from {att.status} to {status}")
    att.status = status
    att.save(update_fields=["status", "updated_at"])
    s = att.session
    if status == "cancelled" and s.capacity == 1 and not s.attendees.filter(status__in=LIVE).exists():
        Session.objects.filter(id=s.id).update(status="cancelled", updated_at=timezone.now())  # frees the resource
    _event(att, {"completed": "attended", "no_show": "no_show", "cancelled": "booking_cancelled"}.get(status, f"booking_{status}"), user_id)
    return att


def cancel_session(session, *, user_id=None):
    if session.status != "scheduled":
        raise ValidationError(f"Session is {session.status}")
    session.status = "cancelled"
    session.save(update_fields=["status", "updated_at"])
    for att in session.attendees.filter(status__in=("booked", "confirmed")).select_related("contact"):
        att.status = "cancelled"
        att.save(update_fields=["status", "updated_at"])
        _event(att, "booking_cancelled", user_id, reason="session_cancelled")
    return session
