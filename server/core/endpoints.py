"""Core REST APIs (docs/plans/backend-layers.md L2). Router mounted at /api/."""

import uuid

from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import MethodNotAllowed, PermissionDenied, ValidationError
from rest_framework.response import Response

from . import approvals, models as m
from .access import can
from .api import CustomFieldsSerializer, TenantSerializer, TenantViewSet, crud, router, serializer_for
from .auth import IsSignedIn, claim_phone
from .catalog import price_for
from .contacts import merge, normalize_phone, sync_identities
from .events import record
from .tenancy import set_context

r = router()


# ---------------------------------------------------------------- signup and tenant


class TenantSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = m.Tenant
        exclude = ["status", "closing_requested_at"]
        read_only_fields = ["id", "created_at"]


@api_view(["POST"])
@permission_classes([IsSignedIn])
def signup(request):
    """Create a business: tenant, owner membership, industry template. The signed-in user becomes owner.
    Body: the tenant settings, plus owner_name."""
    s = TenantSettingsSerializer(data=request.data)
    s.is_valid(raise_exception=True)
    owner_name = str(request.data.get("owner_name") or "").strip()
    if len(owner_name) > 200:
        raise ValidationError({"owner_name": "Up to 200 characters"})
    tid = uuid.uuid4()
    set_context(tid, request.user.id)
    tenant = s.save(id=tid)
    claims = request.auth or {}
    m.Membership.objects.create(tenant=tenant, user_id=request.user.id, role="owner", display_name=owner_name,
                                email=claims.get("email", ""), phone=claim_phone(claims))
    template = m.IndustryTemplate.objects.filter(key=tenant.industry).first() if tenant.industry else None
    if template:
        apply_template(tenant.id, template.definition)
    record(tenant_id=tid, module="core", type="tenant_created", actor_user_id=request.user.id,
           payload={"industry": tenant.industry, "template": template.definition if template else {}})
    return Response(TenantSettingsSerializer(tenant).data, status=201)


def apply_template(tenant_id, d):
    """Core parts of an industry template. Modules read the rest from the tenant_created event."""
    for ot in d.get("object_types", []):
        m.ObjectType.objects.get_or_create(tenant_id=tenant_id, key=ot["key"], defaults={k: v for k, v in ot.items() if k != "key"})
    for cf in d.get("custom_fields", []):
        m.CustomField.objects.get_or_create(tenant_id=tenant_id, entity=cf["entity"], key=cf["key"],
                                            defaults={k: v for k, v in cf.items() if k not in ("entity", "key")})
    for role in d.get("roles", []):
        m.Role.objects.get_or_create(tenant_id=tenant_id, name=role["name"], defaults={**{k: v for k, v in role.items() if k != "name"}, "is_system": True})


@api_view(["GET", "PATCH"])
def tenant(request):
    t = m.Tenant.objects.get(id=request.user.tenant_id)
    if request.method == "PATCH":
        if not can(request.user, "core.tenant.edit"):
            raise PermissionDenied("Needs permission core.tenant.edit")
        s = TenantSettingsSerializer(t, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
    return Response({**TenantSettingsSerializer(t).data, "status": t.status})


@api_view(["POST"])
def tenant_close(request):
    """Owner asks to leave: export, then deletion after the grace period (length not decided)."""
    if request.user.role != "owner":
        raise PermissionDenied("Only the owner can close the business")
    m.Tenant.objects.filter(id=request.user.tenant_id).update(status="closing", closing_requested_at=timezone.now())
    record(tenant_id=request.user.tenant_id, module="core", type="tenant_closing", actor_user_id=request.user.id)
    return Response({"status": "closing"})


# ---------------------------------------------------------------- people and access


class MembershipViewSet(TenantViewSet):
    perm = "core.member"
    filters = ("role", "status", "custom_role", "user_id")
    search = ("display_name", "email", "phone")
    serializer_class = serializer_for(m.Membership)
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        # membership_read also shows the user's memberships in other tenants; members lists only this one
        return super().get_queryset().filter(tenant_id=self.request.user.tenant_id)

    queryset = m.Membership.objects.all()

    def _guard(self, membership=None, new_role=None, removing=False):
        if (new_role == "owner" or (membership and membership.role == "owner")) and self.request.user.role != "owner":
            raise PermissionDenied("Only an owner can grant or change the owner role")
        if membership and membership.role == "owner" and (removing or (new_role and new_role != "owner")):
            if not m.Membership.objects.filter(tenant_id=membership.tenant_id, role="owner", status="active").exclude(id=membership.id).exists():
                raise ValidationError("A business needs at least one active owner")

    def perform_create(self, s):
        self._guard(new_role=s.validated_data.get("role"))
        super().perform_create(s)

    def perform_update(self, s):
        disabling = s.validated_data.get("status") == "disabled"
        self._guard(s.instance, s.validated_data.get("role"), removing=disabling)
        s.save()

    def perform_destroy(self, instance):
        self._guard(instance, removing=True)
        instance.delete()

    @action(detail=False, methods=["post"], verb="create")
    def invite(self, request):
        """{display_name, phone or email, role, custom_role?}: a membership that waits until someone signs in with that
        verified phone or email (see /me). Nothing is sent: tell them yourself."""
        d = request.data
        phone = normalize_phone(str(d.get("phone") or "")) if d.get("phone") else ""
        email = str(d.get("email") or "").strip().lower()
        if d.get("phone") and not phone:
            raise ValidationError({"phone": "Not a phone number"})
        if not phone and not email:
            raise ValidationError("Give a phone or an email")
        taken = m.Membership.objects.filter(tenant_id=request.user.tenant_id).exclude(status="disabled")
        if (phone and taken.filter(phone=phone).exists()) or (email and taken.filter(email__iexact=email).exists()):
            raise ValidationError("Already in your team or invited")
        s = self.get_serializer(data={**d, "phone": phone, "email": email, "user_id": str(uuid.uuid4()), "status": "invited"})
        s.is_valid(raise_exception=True)
        self._guard(new_role=s.validated_data.get("role"))
        s.save(tenant_id=request.user.tenant_id)
        return Response(s.data, status=201)


r.register("members", MembershipViewSet, basename="member")
r.register("roles", crud(m.Role, "core.role", search=("name",), ordering="name"))
r.register("teams", crud(m.Team, "core.team", search=("name",), ordering="name"))
r.register("team-members", crud(m.TeamMember, "core.team", filters=("team", "user_id")))


# ---------------------------------------------------------------- contacts


class ContactSerializer(CustomFieldsSerializer):
    entity = "core.contact"

    class Meta(TenantSerializer.Meta):
        model = m.Contact

    def validate_phone(self, v):
        if v and not (v := normalize_phone(v)):
            raise ValidationError("Not a phone number")
        return v

    def validate_email(self, v):
        return (v or "").lower()


class ContactViewSet(TenantViewSet):
    perm = "core.contact"
    queryset = m.Contact.objects.all()
    serializer_class = ContactSerializer
    filters = ("kind", "lifecycle_stage", "is_vendor", "owner_user_id", "organisation", "source")
    search = ("name", "phone", "email", "gstin")
    owner_field = "owner_user_id"
    ordering = "-created_at"
    http_method_names = ["get", "post", "put", "patch", "head", "options"]  # archive, not delete: the ledgers point here

    def get_queryset(self):
        qs = super().get_queryset()
        if self.action == "list" and self.request.query_params.get("archived") != "1":
            qs = qs.filter(archived_at__isnull=True)
        if tag := self.request.query_params.get("tag"):
            qs = qs.filter(tags__contains=[tag])
        return qs

    def perform_create(self, s):
        sync_identities(s.save(tenant_id=self.request.user.tenant_id))

    def perform_update(self, s):
        sync_identities(s.save())

    @action(detail=True, verb="view")
    def timeline(self, request, pk=None):
        contact = self.get_object()
        events = m.TimelineEvent.objects.filter(contact=contact).order_by("-occurred_at")[:200]
        return Response([{"id": e.id, "module": e.module, "type": e.type, "payload": e.payload,
                          "actor_user_id": e.actor_user_id, "occurred_at": e.occurred_at} for e in events])

    @action(detail=True, methods=["post"], verb="edit")
    def notes(self, request, pk=None):
        """Add a note or log a call: {"body": "...", "kind": "note" | "call"}. It lands on the timeline."""
        contact = self.get_object()
        body, kind = str(request.data.get("body", "")).strip(), request.data.get("kind", "note")
        if not body or len(body) > 2000 or kind not in NOTE_TYPES:
            raise ValidationError("Give a body (up to 2000 characters) and a kind: note or call")
        e = record(tenant_id=contact.tenant_id, module="core", type=NOTE_TYPES[kind], contact=contact,
                   payload={"body": body}, actor_user_id=request.user.id)
        return Response({"id": e.id, "module": e.module, "type": e.type, "payload": e.payload,
                         "actor_user_id": e.actor_user_id, "occurred_at": e.occurred_at}, status=201)

    @action(detail=True, methods=["post"], verb="merge")
    def merge(self, request, pk=None):
        """Merge another contact (body: {"other": id}) into this one."""
        winner = self.get_object()
        loser = get_object_or_404(self.get_queryset(), id=request.data.get("other"))
        return Response(self.get_serializer(merge(winner, loser, actor_user_id=request.user.id)).data)

    @action(detail=True, methods=["post"], verb="edit")
    def archive(self, request, pk=None):
        contact = self.get_object()
        contact.archived_at = None if request.data.get("restore") else timezone.now()
        contact.save(update_fields=["archived_at", "updated_at"])
        return Response(self.get_serializer(contact).data)


NOTE_TYPES = {"note": "note_added", "call": "call_logged"}
r.register("contacts", ContactViewSet, basename="contact")
r.register("contact-identities", crud(m.ContactIdentity, "core.contact", filters=("contact", "kind")))
r.register("addresses", crud(m.Address, "core.contact", filters=("contact", "kind")))
r.register("custom-fields", crud(m.CustomField, "core.customfield", filters=("entity",), ordering="position"))


# ---------------------------------------------------------------- custom objects


class RecordSerializer(CustomFieldsSerializer):
    class Meta(TenantSerializer.Meta):
        model = m.Record

    def get_entity(self, attrs):
        ot = attrs.get("object_type") or self.instance.object_type
        return f"object.{ot.key}"


r.register("object-types", crud(m.ObjectType, "core.object", search=("label",), ordering="label"))
r.register("records", crud(m.Record, "core.record", serializer=RecordSerializer, filters=("object_type", "contact", "status", "owner_user_id"),
                           search=("title",), owner_field="owner_user_id"))
r.register("record-links", crud(m.RecordLink, "core.record", filters=("record", "ref_type", "ref_id", "role")))


# ---------------------------------------------------------------- catalog


class ItemViewSet(crud(m.Item, "core.item", filters=("kind", "category", "parent", "track_stock", "tracking"),
                       search=("name", "sku", "hsn_sac"), ordering="name")):
    def get_queryset(self):
        qs = super().get_queryset()
        if self.action == "list" and self.request.query_params.get("archived") != "1":
            qs = qs.filter(archived_at__isnull=True)
        return qs

    @action(detail=True, verb="view")
    def price(self, request, pk=None):
        """?contact=<id>&qty=<n>&pricelist=<id>"""
        item, p = self.get_object(), request.query_params
        contact = m.Contact.objects.filter(id=p["contact"]).first() if p.get("contact") else None
        return Response({"price_paise": price_for(item, contact=contact, qty=p.get("qty", 1), pricelist_id=p.get("pricelist"))})


r.register("items", ItemViewSet, basename="item")
r.register("item-options", crud(m.ItemOption, "core.item", filters=("item", "group_name")))
r.register("pricelists", crud(m.PriceList, "core.pricelist", search=("name",), ordering="name"))
r.register("pricelist-items", crud(m.PriceListItem, "core.pricelist", filters=("pricelist", "item")))


# ---------------------------------------------------------------- files, approvals, notifications, devices, integrations


class FileViewSet(crud(m.File, "core.file", filters=("ref_type", "ref_id", "category"), search=("name",), read_only=("uploaded_by",))):
    def perform_create(self, s):
        s.save(tenant_id=self.request.user.tenant_id, uploaded_by=self.request.user.id)


r.register("files", FileViewSet, basename="file")
r.register("approval-rules", crud(m.ApprovalRule, "core.approvalrule", filters=("kind",)))


class ApprovalViewSet(TenantViewSet):
    """Modules create approvals through core.approvals.request; people read, decide or cancel."""

    perm = "core.approval"
    queryset = m.Approval.objects.all()
    serializer_class = serializer_for(m.Approval)
    filters = ("status", "kind", "approver_user_id", "requested_by", "ref_type", "ref_id")
    http_method_names = ["get", "post"]

    def get_queryset(self):
        """People who cannot decide see only their own requests (others show amounts, e.g. payroll)."""
        qs = super().get_queryset()
        return qs if can(self.request.user, "core.approval.decide") else qs.filter(requested_by=self.request.user.id)

    def create(self, request, *args, **kwargs):
        raise MethodNotAllowed("POST")

    @action(detail=True, methods=["post"], verb="view")  # decide() checks core.approval.decide itself
    def decide(self, request, pk=None):
        status = request.data.get("status")
        if status not in ("approved", "rejected"):
            raise ValidationError({"status": "approved or rejected"})
        a = approvals.decide(self.get_object(), approve=status == "approved", user=request.user, note=request.data.get("note", ""))
        return Response(self.get_serializer(a).data)

    @action(detail=True, methods=["post"], verb="view")
    def cancel(self, request, pk=None):
        a = self.get_object()
        if a.requested_by != request.user.id or a.status != "pending":
            raise ValidationError("Only the requester can cancel a pending approval")
        a.status = "cancelled"
        a.save(update_fields=["status"])
        record(tenant_id=a.tenant_id, module="core", type="approval_decided", actor_user_id=request.user.id,
               payload={"approval_id": str(a.id), "kind": a.kind, "ref_type": a.ref_type, "ref_id": str(a.ref_id), "status": "cancelled"})
        return Response(self.get_serializer(a).data)


r.register("approvals", ApprovalViewSet, basename="approval")


class MineViewSet(TenantViewSet):
    """Rows that belong to the signed-in user (user_id column)."""

    def get_queryset(self):
        return super().get_queryset().filter(user_id=self.request.user.id)

    def perform_create(self, s):
        s.save(tenant_id=self.request.user.tenant_id, user_id=self.request.user.id)


class NotificationViewSet(MineViewSet):
    queryset = m.Notification.objects.all()
    serializer_class = serializer_for(m.Notification, read_only=("user_id", "kind", "title", "body", "ref_type", "ref_id", "event"))
    http_method_names = ["get", "post"]
    filters = ("kind",)

    def get_queryset(self):
        qs = super().get_queryset()
        return qs.filter(read_at__isnull=True) if self.request.query_params.get("unread") == "1" else qs

    def create(self, request, *args, **kwargs):
        raise PermissionDenied("Notifications are created by the system")

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        n = self.get_object()
        n.read_at = n.read_at or timezone.now()
        n.save(update_fields=["read_at"])
        return Response(self.get_serializer(n).data)

    @action(detail=False, methods=["post"], url_path="read-all")
    def read_all(self, request):
        return Response({"updated": self.get_queryset().filter(read_at__isnull=True).update(read_at=timezone.now())})


class DeviceViewSet(MineViewSet):
    queryset = m.Device.objects.all()
    serializer_class = serializer_for(m.Device, read_only=("user_id",), exclude=())
    http_method_names = ["get", "post", "delete"]

    def create(self, request, *args, **kwargs):
        token = request.data.get("push_token", "")
        m.Device.objects.filter(push_token=token).delete()  # token moved to this user/device
        return super().create(request, *args, **kwargs)


class ConnectionViewSet(TenantViewSet):
    """Connected accounts. Secrets are never returned. Connecting happens per provider (L5)."""

    perm = "core.connection"
    queryset = m.Connection.objects.all()
    serializer_class = serializer_for(m.Connection, exclude=("secret_enc",))
    filters = ("provider", "status")
    http_method_names = ["get", "delete"]


r.register("notifications", NotificationViewSet, basename="notification")
r.register("devices", DeviceViewSet, basename="device")
r.register("connections", ConnectionViewSet, basename="connection")
r.register("sequences", crud(m.Sequence, "core.sequence", read_only=("key", "next_value"), ordering="key",
                             http_method_names=["get", "patch"]))
r.register("audit-log", crud(m.AuditLog, "core.audit", filters=("table_name", "row_id", "user_id", "action"),
                             http_method_names=["get"]))


# ---------------------------------------------------------------- reference data (platform tables, read-only)


def reference(model, search=(), ordering="pk"):
    ser = type(f"{model.__name__}RefSerializer", (serializers.ModelSerializer,),
               {"Meta": type("Meta", (), {"model": model, "fields": "__all__"})})

    class View(viewsets.ReadOnlyModelViewSet):
        queryset = model.objects.order_by(ordering)
        serializer_class = ser
        permission_classes = [IsSignedIn]

        def get_queryset(self):
            qs = super().get_queryset()
            if (q := self.request.query_params.get("q")) and search:
                cond = Q()
                for f in search:
                    cond |= Q(**{f"{f}__icontains": q})
                qs = qs.filter(cond)[:100]
            return qs

    return View


r.register("ref/states", reference(m.State), basename="ref-state")
r.register("ref/units", reference(m.Unit), basename="ref-unit")
r.register("ref/industries", reference(m.Industry, ordering="name"), basename="ref-industry")
r.register("ref/hsn", reference(m.Hsn, search=("code", "description")), basename="ref-hsn")
r.register("ref/industry-templates", reference(m.IndustryTemplate, ordering="name"), basename="ref-template")

urlpatterns = r.urls
