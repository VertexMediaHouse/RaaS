"""Booking APIs. Mounted at /api/booking/."""

from django.shortcuts import get_object_or_404
from django.urls import path
from rest_framework import serializers
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from core.access import can, check_members
from core.api import TenantViewSet, between, crud, day_param, router, serializer_for
from core.contacts import find_or_create_contact, normalize_phone
from core.models import Contact
from core.public import enter_tenant, is_bot, public

from . import services
from .models import Attendee, Availability, Resource, Service, Session, TimeOff

r = router()


class ResourceSerializer(serializer_for(Resource)):
    def validate_user_id(self, v):
        check_members([v], "user_id")  # the staff member this resource is; notified of public bookings
        return v


r.register("resources", crud(Resource, "booking.resource", serializer=ResourceSerializer, filters=("kind", "archived_at", "user_id"),
                             ordering="name"))
r.register("services", crud(Service, "booking.service", filters=("item", "online_bookable"), ordering="created_at"))
r.register("availability", crud(Availability, "booking.resource", filters=("resource", "weekday"), ordering="start_time"))
r.register("time-off", crud(TimeOff, "booking.resource", filters=("resource",), ordering="starts_at"))


class SessionViewSet(TenantViewSet):
    """Staff schedule classes and batches here; appointments appear when booked. `?from=&to=` local days."""

    perm = "booking.session"
    queryset = Session.objects.select_related("service", "resource")
    serializer_class = serializer_for(Session, read_only=("status",))
    filters = ("service", "resource", "status")
    ordering = "starts_at"

    def get_queryset(self):
        return between(super().get_queryset(), self.request.query_params, "starts_at")

    def perform_update(self, s):
        if s.instance.status != "scheduled":
            raise ValidationError(f"Session is {s.instance.status}")
        s.save()

    def perform_destroy(self, session):
        if session.attendees.exists():
            raise ValidationError("Cancel the session instead: it has bookings")
        session.delete()

    @action(detail=True, methods=["post"], verb="cancel")
    def cancel(self, request, pk=None):
        return Response(self.get_serializer(services.cancel_session(self.get_object(), user_id=request.user.id)).data)

    @action(detail=True, methods=["post"], verb="edit")
    def done(self, request, pk=None):
        session = self.get_object()
        if session.status != "scheduled":
            raise ValidationError(f"Session is {session.status}")
        session.status = "done"
        session.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(session).data)


r.register("sessions", SessionViewSet, basename="session")


def _slots(service, p):
    """Appointments: free start times; classes: sessions with seats left."""
    day = day_param(p, "date")
    if not service or not day:
        raise ValidationError("Give service and date")
    if service.capacity > 1:
        return Response({"kind": "class", "sessions": [
            {"session": str(s.id), "starts_at": s.starts_at, "ends_at": s.ends_at, "resource": str(s.resource_id), "seats_left": left}
            for s, left in services.class_sessions(service, day)]})
    resource = services.resources_for(service).filter(id=p["resource"]).first() if p.get("resource") else None
    step = serializers.IntegerField(min_value=5, max_value=240).run_validation(p.get("step", 15))
    return Response({"kind": "appointment", "slots": [{"starts_at": t, "resource": str(res.id), "resource_name": res.name}
                                                      for t, res in services.appointment_slots(service, day, resource, step)]})


@api_view(["GET"])
def slots(request):
    """?service=&date=YYYY-MM-DD[&resource=][&step=15]"""
    if not can(request.user, "booking.session.view"):
        raise PermissionDenied("Needs permission booking.session.view")
    p = request.query_params
    return _slots(Service.objects.filter(id=p.get("service")).first(), p)


class AttendeeSerializer(serializer_for(Attendee, read_only=("status", "session"))):
    contact_name = serializers.CharField(source="contact.name", read_only=True)
    contact_phone = serializers.CharField(source="contact.phone", read_only=True)
    starts_at = serializers.DateTimeField(source="session.starts_at", read_only=True)
    ends_at = serializers.DateTimeField(source="session.ends_at", read_only=True)
    service = serializers.PrimaryKeyRelatedField(source="session.service", read_only=True)
    resource = serializers.PrimaryKeyRelatedField(source="session.resource", read_only=True)  # the doctor's queue


class BookInput(serializers.Serializer):
    contact = serializers.PrimaryKeyRelatedField(queryset=Contact.objects.all())
    session = serializers.PrimaryKeyRelatedField(queryset=Session.objects.all(), required=False)
    service = serializers.PrimaryKeyRelatedField(queryset=Service.objects.all(), required=False)
    resource = serializers.PrimaryKeyRelatedField(queryset=Resource.objects.all(), required=False)
    starts_at = serializers.DateTimeField(required=False)
    source = serializers.ChoiceField(["staff", "booking_page", "whatsapp", "ai"], default="staff")
    subscription_id = serializers.UUIDField(required=False)
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class AttendeeViewSet(TenantViewSet):
    """Bookings. POST {contact, service, starts_at, resource?} books an appointment; POST {contact, session} joins a class.
    POST {id}/confirm, check-in, start (with the doctor), complete, no-show, cancel. `?from=&to=` local days."""

    perm = "booking.booking"
    queryset = Attendee.objects.select_related("contact", "session")
    serializer_class = AttendeeSerializer
    filters = ("status", "contact", "session", "session__service", "session__resource", "source")
    search = ("contact__name", "contact__phone")
    ordering = "session__starts_at"
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        return between(super().get_queryset(), self.request.query_params, "session__starts_at")

    def create(self, request, *args, **kwargs):
        d = BookInput(data=request.data)
        d.is_valid(raise_exception=True)
        att = services.book(request.user.tenant_id, user_id=request.user.id, **d.validated_data)
        return Response(self.get_serializer(att).data, status=201)

    def perform_update(self, s):
        if set(s.validated_data) - {"notes", "subscription_id"}:
            raise ValidationError("Only notes and subscription_id change here; use the actions for status")
        s.save()

    def _move(self, request, status):
        return Response(self.get_serializer(services.set_status(self.get_object(), status, user_id=request.user.id)).data)

    @action(detail=True, methods=["post"], verb="edit")
    def confirm(self, request, pk=None):
        return self._move(request, "confirmed")

    @action(detail=True, methods=["post"], verb="edit", url_path="check-in")
    def check_in(self, request, pk=None):
        return self._move(request, "checked_in")

    @action(detail=True, methods=["post"], verb="edit")
    def start(self, request, pk=None):
        return self._move(request, "in_progress")

    @action(detail=True, methods=["post"], verb="edit")
    def complete(self, request, pk=None):
        return self._move(request, "completed")

    @action(detail=True, methods=["post"], verb="edit", url_path="no-show")
    def no_show(self, request, pk=None):
        return self._move(request, "no_show")

    @action(detail=True, methods=["post"], verb="cancel")
    def cancel(self, request, pk=None):
        return self._move(request, "cancelled")


r.register("bookings", AttendeeViewSet, basename="attendee")


# ---------------------------------------------------------------- public booking page (no sign-in), by the page's slug


def _online():
    return Service.objects.filter(online_bookable=True, item__archived_at__isnull=True).select_related("item")


@public("GET")
def public_services(request, slug):
    enter_tenant("site_booking", slug)
    return Response([{"id": s.id, "name": s.item.name, "duration_min": s.duration_min, "price_paise": s.item.sale_price_paise,
                      "kind": "class" if s.capacity > 1 else "appointment"} for s in _online().order_by("item__name")])


@public("GET")
def public_slots(request, slug):
    enter_tenant("site_booking", slug)
    return _slots(_online().filter(id=request.query_params.get("service")).first(), request.query_params)


class PublicBookInput(serializers.Serializer):
    name = serializers.CharField(max_length=200)
    phone = serializers.CharField(max_length=20)
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    service = serializers.UUIDField()
    starts_at = serializers.DateTimeField(required=False)
    session = serializers.UUIDField(required=False)
    resource = serializers.UUIDField(required=False)
    notes = serializers.CharField(required=False, allow_blank=True, default="", max_length=1000)

    def validate_phone(self, v):
        if not (phone := normalize_phone(v)):
            raise ValidationError("Not a phone number")
        return phone


@public("POST")
def public_book(request, slug):
    """{service, starts_at, resource?} or {service, session}, with {name, phone, email?, notes?}. The answer says nothing
    about the contact: anyone can type anyone's phone number."""
    tenant_id = enter_tenant("site_booking", slug)
    if is_bot(request.data):
        return Response({"status": "booked"}, status=201)
    s = PublicBookInput(data=request.data)
    s.is_valid(raise_exception=True)
    d = s.validated_data
    service = get_object_or_404(_online(), id=d["service"])
    session = get_object_or_404(Session, id=d["session"], service=service) if "session" in d else None
    resource = get_object_or_404(services.resources_for(service), id=d["resource"]) if "resource" in d else None
    contact, new = find_or_create_contact(tenant_id, phone=d["phone"], email=d["email"], name=d["name"], source=f"site:{slug}"[:60])
    if session and not new and session.attendees.filter(contact=contact, status__in=services.LIVE).exists():
        return Response({"status": "booked", "starts_at": session.starts_at, "ends_at": session.ends_at}, status=201)
    att = services.book(tenant_id, contact=contact, service=service, starts_at=d.get("starts_at"), resource=resource, session=session,
                        source="booking_page", notes=d["notes"], new_contact=new, slug=slug, service_name=service.item.name)
    return Response({"status": att.status, "starts_at": att.session.starts_at, "ends_at": att.session.ends_at}, status=201)


urlpatterns = [
    path("slots", slots),
    path("public/<slug:slug>/services", public_services),
    path("public/<slug:slug>/slots", public_slots),
    path("public/<slug:slug>/book", public_book),
    *r.urls,
]
