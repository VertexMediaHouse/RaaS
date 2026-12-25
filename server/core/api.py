"""One way to build tenant APIs. A module declares a TenantViewSet (or uses crud()) and registers it on a router.

- tenant_id is stamped on create; RLS already limits every read to the request's tenant.
- perm = '<module>.<object>'; the action adds the verb: view/create/edit/delete, or `verb=` on @action.
- filters: query params matched exactly (comma = any of). search: ?q= across fields (icontains).
- owner_field: enables record scope (own/team) for custom roles.
- Lists are cursor-paginated: {next, previous, results}; ?limit= up to 500.
"""

import datetime

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import DatabaseError, IntegrityError
from django.db.models import ProtectedError, Q, RestrictedError
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.pagination import CursorPagination
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter
from rest_framework.views import exception_handler, set_rollback

from .access import can, check_members, scoped
from .contacts import validate_custom

VERBS = {"list": "view", "retrieve": "view", "create": "create", "update": "edit", "partial_update": "edit", "destroy": "delete"}


class Pagination(CursorPagination):
    page_size = 50
    page_size_query_param = "limit"
    max_page_size = 500

    def get_ordering(self, request, queryset, view):
        ordering = getattr(view, "ordering", "-created_at")
        return (ordering,) if isinstance(ordering, str) else tuple(ordering)


class TenantViewSet(viewsets.ModelViewSet):
    perm = None
    filters = ()
    search = ()
    owner_field = None
    ordering = "-created_at"
    pagination_class = Pagination
    verb = None  # set per @action: @action(detail=True, methods=["post"], verb="post")

    def check_permissions(self, request):
        super().check_permissions(request)
        verb = self.verb or VERBS.get(self.action, self.action)
        if self.perm and not can(request.user, f"{self.perm}.{verb}"):
            raise PermissionDenied(f"Needs permission {self.perm}.{verb}")

    def get_queryset(self):
        qs = scoped(super().get_queryset(), self.request.user, self.owner_field)
        params = self.request.query_params
        for f in self.filters:
            if (v := params.get(f)) is not None:
                qs = qs.filter(**{f"{f}__in": v.split(",")}) if "," in v else qs.filter(**{f: None if v == "null" else v})
        if (q := params.get("q")) and self.search:
            cond = Q()
            for f in self.search:
                cond |= Q(**{f"{f}__icontains": q})
            qs = qs.filter(cond)
        return qs

    def perform_create(self, serializer):
        serializer.save(tenant_id=self.request.user.tenant_id)


class TenantSerializer(serializers.ModelSerializer):
    """Hides tenant; id and timestamps are read-only. A person put on a record (any `*_user_id` or `*_user_ids` field)
    must be an active member of this business, or the record would belong to someone nobody can see."""

    class Meta:
        exclude = ["tenant"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def to_internal_value(self, data):
        attrs = super().to_internal_value(data)
        for f, v in attrs.items():
            if f.endswith(("_user_id", "_user_ids")) and v != getattr(self.instance, f, None):  # unchanged: keep it
                check_members(v if isinstance(v, list) else [v], f)
        return attrs


class CustomFieldsSerializer(TenantSerializer):
    """Validates `custom` against the tenant's custom fields for `entity` (e.g. 'core.contact', 'crm.deal')."""

    entity = None

    def get_entity(self, attrs):
        return self.entity

    def validate(self, attrs):
        if "custom" in attrs:
            attrs["custom"] = validate_custom(self.get_entity(attrs), attrs["custom"], partial=self.partial)
        elif not self.partial:
            validate_custom(self.get_entity(attrs), {}, partial=False)
        return attrs


def serializer_for(model, read_only=(), exclude=(), base=TenantSerializer):
    meta = type("Meta", (base.Meta,), {"model": model, "exclude": ["tenant", *exclude],
                                       "read_only_fields": [*base.Meta.read_only_fields, *read_only]})
    return type(f"{model.__name__}Serializer", (base,), {"Meta": meta})


def crud(model, perm, *, read_only=(), exclude=(), filters=(), search=(), owner_field=None, ordering="-created_at",
         serializer=None, base=TenantViewSet, http_method_names=None):
    """A full CRUD viewset for a plain table."""
    attrs = dict(queryset=model.objects.all(), serializer_class=serializer or serializer_for(model, read_only, exclude),
                 perm=perm, filters=filters, search=search, owner_field=owner_field, ordering=ordering)
    if http_method_names:
        attrs["http_method_names"] = http_method_names
    return type(f"{model.__name__}ViewSet", (base,), attrs)


def day_param(params, key):
    """Query param YYYY-MM-DD -> date, None when absent, 400 when malformed."""
    if not params.get(key):
        return None
    try:
        return datetime.date.fromisoformat(params[key])
    except ValueError as e:
        raise ValidationError({key: "Use YYYY-MM-DD"}) from e


def between(qs, params, field, *, moment=True):
    """?from=&to= local days, inclusive. moment: the column is a timestamp; False for a date column."""
    start, end = day_param(params, "from"), day_param(params, "to")
    if moment:
        tz = timezone.get_current_timezone()
        start = start and datetime.datetime.combine(start, datetime.time(), tz)
        end = end and datetime.datetime.combine(end + datetime.timedelta(days=1), datetime.time(), tz)
    if start:
        qs = qs.filter(**{f"{field}__gte": start})
    if end:
        qs = qs.filter(**{f"{field}__{'lt' if moment else 'lte'}": end})
    return qs


def router():
    return DefaultRouter(trailing_slash=False)


def handle_exception(exc, context):
    """Database rules (triggers, constraints) become 409 with the database's message, not 500.
    A malformed filter value (?contact=not-a-uuid) is the caller's mistake: 400."""
    if isinstance(exc, DjangoValidationError):
        exc = ValidationError(exc.messages)
    if isinstance(exc, (ProtectedError, RestrictedError)):
        set_rollback()
        return Response({"detail": "Still in use by other records", "code": "in_use"}, status=409)
    sqlstate = getattr(exc.__cause__, "sqlstate", None)
    if isinstance(exc, IntegrityError) or (isinstance(exc, DatabaseError) and sqlstate in ("55000", "P0001", "42501")):
        set_rollback()
        denied = sqlstate == "42501"  # RLS or grant refused the write
        return Response({"detail": str(exc).split("\n")[0], "code": "denied" if denied else "conflict"}, status=403 if denied else 409)
    return exception_handler(exc, context)
