"""Supabase Auth JWT (phone login) or our session cookie (Google login) -> request.user, plus the RLS context.

Runs inside the request transaction (ATOMIC_REQUESTS), so set_context() lasts for the request only.
"""

import datetime
import uuid
from dataclasses import dataclass
from functools import lru_cache

import jwt
from django.conf import settings
from rest_framework import exceptions
from rest_framework.authentication import BaseAuthentication
from rest_framework.permissions import SAFE_METHODS, BasePermission

from .contacts import normalize_phone
from .models import Membership, Role, User
from .tenancy import set_context

SESSION_COOKIE = "raas_session"
SESSION_AUDIENCE = "raas-session"
# ponytail: logout clears the cookie only; a copied token works until it expires. Add a session table to revoke sooner.
SESSION_LIFE = datetime.timedelta(days=7)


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


def make_session(user):
    now = datetime.datetime.now(datetime.UTC)
    claims = {"sub": str(user.id), "aud": SESSION_AUDIENCE, "iat": now, "exp": now + SESSION_LIFE}
    return jwt.encode(claims, settings.JWT_SECRET, algorithm="HS256")


def session_claims(request):
    """The session cookie's user as claims in Supabase's shape, so the rest of the app sees one kind of user."""
    if not settings.JWT_SECRET:
        raise exceptions.AuthenticationFailed("Auth is not configured.")
    # SameSite=Lax keeps other sites out; this also keeps out pages on sibling subdomains.
    if request.method not in SAFE_METHODS and request.headers.get("Origin", settings.FRONTEND_URL) != settings.FRONTEND_URL:
        raise exceptions.PermissionDenied("Wrong origin.")
    try:
        claims = jwt.decode(request.COOKIES[SESSION_COOKIE], settings.JWT_SECRET, algorithms=["HS256"],
                            audience=SESSION_AUDIENCE, options={"require": ["exp", "sub"]})
    except jwt.PyJWTError as e:
        raise exceptions.AuthenticationFailed("Session ended. Log in again.") from e
    user = User.objects.filter(id=claims["sub"]).first()
    if user is None:
        raise exceptions.AuthenticationFailed("Session ended. Log in again.")
    return {"sub": claims["sub"], "email": user.email, "user_metadata": {"full_name": user.name, "avatar_url": user.avatar}}


def claim_phone(claims):
    """The verified phone in E.164. The claim may come without the leading +."""
    return normalize_phone("+" + str(claims.get("phone") or ""))


class SupabaseJWTAuthentication(BaseAuthentication):
    def authenticate(self, request):
        header = request.headers.get("Authorization", "")
        if header.startswith("Bearer "):
            claims = decode_token(header.removeprefix("Bearer ").strip())
        elif SESSION_COOKIE in request.COOKIES:
            claims = session_claims(request)
        else:
            return None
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
