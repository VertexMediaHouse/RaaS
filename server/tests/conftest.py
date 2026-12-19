import datetime
import uuid

import jwt
import pytest
from django.conf import settings
from django.core.cache import cache
from django.db import connection
from rest_framework.test import APIClient

from core.models import Membership, Tenant
from core.tenancy import tenant_context


def make_tenant(name, user_id=None, role="owner"):
    tid = uuid.uuid4()
    with tenant_context(tid):
        tenant = Tenant.objects.create(id=tid, name=name)
        if user_id:
            Membership.objects.create(tenant=tenant, user_id=user_id, role=role)
    return tenant


def make_token(user_id):
    now = datetime.datetime.now(datetime.UTC)
    claims = {"sub": str(user_id), "aud": settings.SUPABASE_JWT_AUDIENCE, "iat": now, "exp": now + datetime.timedelta(minutes=5)}
    return jwt.encode(claims, settings.SUPABASE_JWT_SECRET, algorithm="HS256")


def client_for(user_id, tenant=None):
    set_role("raas_app")  # requests run as the role the server uses
    c = APIClient()
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {make_token(user_id)}", **({"HTTP_X_TENANT_ID": str(tenant.id)} if tenant else {}))
    return c


def set_role(role):
    connection.cursor().execute(f"set local role {role}")


@pytest.fixture(autouse=True)
def fresh_cache():
    """Rate limits of the public endpoints count in the cache."""
    cache.clear()


@pytest.fixture
def two_tenants(db):
    """Tenant A with user ua, tenant B with user ub. The rest of the test runs as raas_app, the role the server uses, so a
    missing grant or policy fails here and not in production."""
    ua, ub = uuid.uuid4(), uuid.uuid4()
    tenants = make_tenant("A Traders", ua), ua, make_tenant("B Traders", ub), ub
    set_role("raas_app")
    return tenants
