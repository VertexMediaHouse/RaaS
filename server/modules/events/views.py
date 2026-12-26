"""Business events (trade fairs, meetups). Mounted at /api/events/. Listings come from the platform team
(manage.py load_listings); a business tracks which ones it attends and files the leads it met there."""

from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from core.api import TenantViewSet, between, router, serializer_for
from core.contacts import find_or_create_contact, normalize_phone
from core.events import record
from core.models import TimelineEvent

from .models import Listing, Registration

r = router()


class ListingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Listing
        exclude = ["created_at", "external_id"]


class ListingViewSet(TenantViewSet):
    """Upcoming listings; `?past=1` or `?from=&to=` for others."""

    perm = "events.listing"
    queryset = Listing.objects.all()
    serializer_class = ListingSerializer
    filters = ("industry", "city")
    search = ("title", "city", "organiser", "venue")
    ordering = ("starts_at", "id")
    http_method_names = ["get", "head", "options"]

    def get_queryset(self):
        p = self.request.query_params
        qs = between(super().get_queryset(), p, "starts_at")
        return qs if self.action != "list" or p.get("past") or p.get("from") else qs.filter(starts_at__gte=timezone.now())


r.register("listings", ListingViewSet, basename="listing")


class RegistrationSerializer(serializer_for(Registration, read_only=("registered_at",))):
    title = serializers.CharField(source="listing.title", read_only=True)
    starts_at = serializers.DateTimeField(source="listing.starts_at", read_only=True)
    leads_captured = serializers.SerializerMethodField()

    def get_leads_captured(self, reg):
        # ponytail: one count per row; a business is on a handful of events. Annotate when lists grow.
        return TimelineEvent.objects.filter(module="events", type="lead_captured", payload__registration_id=str(reg.id)).count()

    def validate(self, attrs):
        if self.instance and attrs.get("listing", self.instance.listing) != self.instance.listing:
            raise ValidationError({"listing": "Cannot change"})
        if not self.instance and Registration.objects.filter(listing=attrs["listing"]).exists():
            raise ValidationError({"listing": "Already on your list"})
        if attrs.get("status") == "registered" and not (self.instance and self.instance.registered_at):
            attrs["registered_at"] = timezone.now()
        return attrs


class LeadInput(serializers.Serializer):
    name = serializers.CharField(max_length=200)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")

    def validate_phone(self, v):
        if v and not (v := normalize_phone(v)):
            raise ValidationError("Not a phone number")
        return v

    def validate(self, d):
        if not d["phone"] and not d["email"]:
            raise ValidationError("Give a phone or an email")
        return d


class RegistrationViewSet(TenantViewSet):
    """One per listing. POST {id}/leads {name, phone or email, note?} files someone met there as a contact and CRM lead."""

    perm = "events.registration"
    queryset = Registration.objects.select_related("listing")
    serializer_class = RegistrationSerializer
    filters = ("status", "listing")

    @action(detail=True, methods=["post"], verb="edit")
    def leads(self, request, pk=None):
        reg = self.get_object()
        s = LeadInput(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        contact, created = find_or_create_contact(reg.tenant_id, phone=d["phone"], email=d["email"], name=d["name"],
                                                  source=f"events:{reg.listing_id}")
        record(tenant_id=reg.tenant_id, module="events", type="lead_captured", contact=contact, actor_user_id=request.user.id,
               payload={"registration_id": str(reg.id), "listing_id": str(reg.listing_id), "listing": reg.listing.title, "note": d["note"]})
        return Response({"contact": str(contact.id), "created": created}, status=201)


r.register("registrations", RegistrationViewSet, basename="registration")

urlpatterns = r.urls
