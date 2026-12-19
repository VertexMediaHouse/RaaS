"""Public endpoints (no sign-in): website forms and booking pages. The slug picks the tenant through route_tenant(),
then RLS limits everything else to it. Rate limits are per client IP.

ponytail: limits count in the default per-process cache; set a shared CACHES backend when running several workers."""

from django.db import connection
from django.http import Http404
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.throttling import AnonRateThrottle

from .tenancy import set_context


class ReadThrottle(AnonRateThrottle):
    scope, rate = "public_read", "120/min"


class WriteThrottle(AnonRateThrottle):
    scope, rate = "public_write", "10/min"


def public(method):
    def wrap(fn):
        throttle = WriteThrottle if method == "POST" else ReadThrottle
        return api_view([method])(authentication_classes([])(permission_classes([AllowAny])(throttle_classes([throttle])(fn))))

    return wrap


def enter_tenant(provider, external_id):
    """Set the tenant context for a public id, or 404. Returns the tenant id."""
    with connection.cursor() as cur:
        cur.execute("select route_tenant(%s, %s)", [provider, external_id])
        tenant_id = cur.fetchone()[0]
    if tenant_id is None:
        raise Http404
    set_context(tenant_id)
    return tenant_id


def is_bot(data):
    """Honeypot: pages carry a hidden `website` input that people never fill."""
    if not isinstance(data, dict):
        raise ValidationError("Send an object")
    return bool(data.get("website"))
