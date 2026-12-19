"""Supabase Auth JWT -> request.user, plus the RLS context for the request.

Runs inside the request transaction (ATOMIC_REQUESTS), so set_context() lasts for the request only.
"""

import uuid
from dataclasses import dataclass
from functools import lru_cache

import jwt
from django.conf import settings
from rest_framework import exceptions
from rest_framework.authentication import BaseAuthentication
from rest_framework.permissions import BasePermission

from .models import Membership, Role
from .tenancy import set_context


@dataclass
class AuthUser:
    id: uuid.UUID
    tenant_id: uuid.UUID | None = None
    role: str | None = None
    perms: list[str] | None = None  # None = every permission (no custom role); see core/access.py
    scope: str = "all"  # record scope: all / team / own
    is_authenticated: bool = True


@lru_cache(maxsize=1)
def _jwks_client():
    return jwt.PyJWKClient(settings.SUPABASE_JWKS_URL)


def decode_token(token):
    try:
        if settings.SUPABASE_JWKS_URL:
            key = _jwks_client().get_signing_key_from_jwt(token).key
            algorithms = ["RS256", "ES256"]
        else:
            key, algorithms = settings.SUPABASE_JWT_SECRET, ["HS256"]
        if not key:
            raise exceptions.AuthenticationFailed("Auth is not configured.")
        return jwt.decode(token, key, algorithms=algorithms, audience=settings.SUPABASE_JWT_AUDIENCE)
    except jwt.PyJWTError as e:
        raise exceptions.AuthenticationFailed(f"Invalid token: {e}") from e


class SupabaseJWTAuthentication(BaseAuthentication):
    def authenticate(self, request):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return None
        claims = decode_token(header.removeprefix("Bearer ").strip())
        try:
            user_id = uuid.UUID(claims["sub"])
        except (KeyError, ValueError) as e:
            raise exceptions.AuthenticationFailed("Token has no valid sub.") from e

        user = AuthUser(id=user_id)
        set_context(None, user_id)
        tenant_header = request.headers.get("X-Tenant-ID")
        if tenant_header:
            try:
                tenant_id = uuid.UUID(tenant_header)
            except ValueError as e:
                raise exceptions.PermissionDenied("Bad X-Tenant-ID.") from e
            membership = Membership.objects.filter(tenant_id=tenant_id, user_id=user_id).first()
            if membership is None or membership.status == "disabled":
                raise exceptions.PermissionDenied("Not a member of this tenant.")
            user.tenant_id, user.role = tenant_id, membership.role
            set_context(tenant_id, user_id)  # before reading the role: RLS hides core_role rows without it
            if membership.custom_role_id and membership.role not in ("owner", "admin"):
                role = Role.objects.get(id=membership.custom_role_id)
                user.perms, user.scope = role.permissions, role.record_scope
        return user, claims

    def authenticate_header(self, request):
        return "Bearer"


class IsSignedIn(BasePermission):
    def has_permission(self, request, view):
        return request.user is not None


class HasTenant(BasePermission):
    message = "Send X-Tenant-ID for a tenant you belong to."

    def has_permission(self, request, view):
        return request.user is not None and request.user.tenant_id is not None
