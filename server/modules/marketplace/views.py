"""B2B marketplace. Mounted at /api/marketplace/. RLS lets a business read every profile, open requirements, its own
requirements, and responses and messages it is a party to. User ids of another business are never returned."""

from django.db.models import OuterRef, Subquery
from django.urls import path
from rest_framework import serializers
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response as Reply

from core.access import can
from core.api import TenantViewSet, router, serializer_for

from . import services
from .models import Message, Profile, Requirement, Response

r = router()


def profile_name(tenant_path="tenant_id", field="display_name"):
    return Subquery(Profile.objects.filter(tenant_id=OuterRef(tenant_path)).values(field)[:1])


class SharedViewSet(TenantViewSet):
    """Rows of several businesses: only the one that wrote a row changes it. `?mine=1` lists only ours."""

    def get_queryset(self):
        qs = super().get_queryset()
        return qs.filter(tenant_id=self.request.user.tenant_id) if self.request.query_params.get("mine") else qs

    def own(self, row):
        if row.tenant_id != self.request.user.tenant_id:
            raise PermissionDenied("Belongs to another business")
        return row

    def perform_update(self, s):
        self.own(s.instance)
        s.save()

    def perform_destroy(self, row):
        self.own(row).delete()


class MineField(serializers.BooleanField):
    """True on rows of the caller's business."""

    def __init__(self, **kw):
        super().__init__(source="*", read_only=True)

    def to_representation(self, row):
        return row.tenant_id == self.context["request"].user.tenant_id


# ---------------------------------------------------------------- profiles

ProfileSerializer = serializer_for(Profile, read_only=("gstin_verified",))


class ProfileViewSet(TenantViewSet):
    """Every business in the marketplace."""

    perm = "marketplace.profile"
    queryset = Profile.objects.all()
    serializer_class = ProfileSerializer
    filters = ("city",)
    search = ("display_name", "description", "city")
    ordering = ("display_name", "id")
    http_method_names = ["get", "head", "options"]

    def get_queryset(self):
        qs, industry = super().get_queryset(), self.request.query_params.get("industry")
        return qs.filter(industries__contains=[industry]) if industry else qs


r.register("profiles", ProfileViewSet, basename="profile")


@api_view(["GET", "PUT"])
def my_profile(request):
    """Our own public profile; PUT creates or replaces it."""
    verb = "view" if request.method == "GET" else "edit"
    if not can(request.user, f"marketplace.profile.{verb}"):
        raise PermissionDenied(f"Needs permission marketplace.profile.{verb}")
    mine = Profile.objects.filter(tenant_id=request.user.tenant_id).first()
    if request.method == "PUT":
        s = ProfileSerializer(mine, data=request.data)
        s.is_valid(raise_exception=True)
        mine = s.save(tenant_id=request.user.tenant_id)
    return Reply(ProfileSerializer(mine).data if mine else None)


# ---------------------------------------------------------------- requirements


class RequirementSerializer(serializer_for(Requirement, exclude=("posted_by",))):
    buyer = serializers.CharField(read_only=True, default="")
    buyer_verified = serializers.BooleanField(read_only=True, default=False)
    mine = MineField()

    def validate(self, attrs):
        low, high = (attrs.get(f, getattr(self.instance, f, None)) for f in ("budget_min_paise", "budget_max_paise"))
        if any(v is not None and v < 0 for v in (low, high)) or (low is not None and high is not None and low > high):
            raise ValidationError({"budget_max_paise": "Budget must be positive, from low to high"})
        return attrs


class RequirementViewSet(SharedViewSet):
    """Open requirements of every business, and all of ours. A daily job closes those past closes_on."""

    perm = "marketplace.requirement"
    queryset = Requirement.objects.annotate(buyer=profile_name(), buyer_verified=profile_name(field="gstin_verified"))
    serializer_class = RequirementSerializer
    filters = ("status", "category", "city")
    search = ("title", "description", "category")

    def perform_create(self, s):
        services.need_profile(self.request.user.tenant_id)
        s.save(tenant_id=self.request.user.tenant_id, posted_by=self.request.user.id)

    def perform_destroy(self, requirement):
        if self.own(requirement).responses.exists():
            raise ValidationError("It has responses: close it instead")
        requirement.delete()


r.register("requirements", RequirementViewSet, basename="requirement")


# ---------------------------------------------------------------- responses and messages


class ResponseSerializer(serializer_for(Response, read_only=("status",))):
    seller = serializers.CharField(read_only=True, default="")
    requirement_title = serializers.CharField(read_only=True, default=None)  # None for the seller once it has closed
    mine = MineField()

    def validate_price_paise(self, v):
        if v is not None and v < 0:
            raise ValidationError("Cannot be negative")
        return v


class ResponseViewSet(SharedViewSet):
    """Seller: POST {requirement, message, price_paise?}; PATCH or DELETE while `sent`. Buyer: POST {id}/shortlist, accept, decline."""

    perm = "marketplace.response"
    queryset = Response.objects.annotate(
        seller=profile_name(),
        requirement_title=Subquery(Requirement.objects.filter(id=OuterRef("requirement_id")).values("title")[:1]))
    serializer_class = ResponseSerializer
    filters = ("requirement", "status")

    def create(self, request, *args, **kwargs):
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        return self._done(services.respond(request.user.tenant_id, user_id=request.user.id, **s.validated_data), 201)

    def _done(self, resp, status=200):
        return Reply(self.get_serializer(ResponseViewSet.queryset.all().get(id=resp.id)).data, status=status)

    def _unanswered(self, resp):
        if self.own(resp).status != "sent":
            raise ValidationError(f"Response is {resp.status}")

    def perform_update(self, s):
        self._unanswered(s.instance)
        if "requirement" in s.validated_data and s.validated_data["requirement"].id != s.instance.requirement_id:
            raise ValidationError({"requirement": "Cannot change"})
        s.save()

    def perform_destroy(self, resp):
        self._unanswered(resp)
        if resp.messages.exists():
            raise ValidationError("It has messages")
        resp.delete()

    def _decide(self, status):
        return self._done(services.decide(self.get_object(), status, tenant_id=self.request.user.tenant_id, user_id=self.request.user.id))

    @action(detail=True, methods=["post"], verb="decide")
    def shortlist(self, request, pk=None):
        return self._decide("shortlisted")

    @action(detail=True, methods=["post"], verb="decide")
    def accept(self, request, pk=None):
        return self._decide("accepted")

    @action(detail=True, methods=["post"], verb="decide")
    def decline(self, request, pk=None):
        return self._decide("declined")


r.register("responses", ResponseViewSet, basename="response")


class MessageSerializer(serializer_for(Message, exclude=("sender_user_id",))):
    body = serializers.CharField(max_length=5000)
    sender = serializers.CharField(read_only=True, default="")
    mine = MineField()


class MessageViewSet(TenantViewSet):
    """Chat between the two parties of a response: `?response=<id>`. POST {response, body}."""

    perm = "marketplace.message"
    queryset = Message.objects.annotate(sender=profile_name())
    serializer_class = MessageSerializer
    filters = ("response",)
    ordering = "created_at"
    http_method_names = ["get", "post", "head", "options"]

    def perform_create(self, s):
        u = self.request.user
        s.instance = services.send_message(u.tenant_id, s.validated_data["response"], body=s.validated_data["body"], user_id=u.id)


r.register("messages", MessageViewSet, basename="message")

urlpatterns = [path("profile", my_profile), *r.urls]
