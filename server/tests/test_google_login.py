"""Continue with Google: only Google's answer is faked. ID tokens are really signed and really checked."""

import datetime
from types import SimpleNamespace
from urllib.parse import parse_qs, urlparse

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from rest_framework.test import APIClient

from core import google_login
from core.auth import SESSION_AUDIENCE, SESSION_COOKIE
from core.models import Membership, User
from core.tenancy import tenant_context

from .conftest import set_role

KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
FAILED = "http://localhost:5173/#/login?error=google"


def id_token(key=KEY, **changes):
    now = datetime.datetime.now(datetime.UTC)
    claims = {"iss": "https://accounts.google.com", "aud": "client-1", "sub": "g-1", "email": "asha@example.com", "email_verified": True,
              "name": "Asha Shah", "picture": "https://example.com/a.png", "iat": now, "exp": now + datetime.timedelta(hours=1)}
    return jwt.encode({**claims, **changes}, key, algorithm="RS256")


@pytest.fixture
def google(db, settings, monkeypatch):
    """google(token) signs in with that ID token and returns (client, callback response)."""
    settings.GOOGLE_CLIENT_ID, settings.GOOGLE_CLIENT_SECRET, settings.JWT_SECRET = "client-1", "secret", "s" * 32
    settings.FRONTEND_URL = "http://localhost:5173"
    monkeypatch.setattr(google_login, "_google_keys", lambda: SimpleNamespace(
        get_signing_key_from_jwt=lambda token: SimpleNamespace(key=KEY.public_key())))
    set_role("raas_app")

    def sign_in(token):
        monkeypatch.setattr(google_login, "exchange_code", lambda code: token)
        c = APIClient()
        state = parse_qs(urlparse(c.get("/auth/google")["Location"]).query)["state"][0]
        return c, c.get("/auth/google/callback", {"code": "c", "state": state})

    return sign_in


def test_sign_in_register_and_log_out(google):
    c, r = google(id_token())
    assert r["Location"] == "http://localhost:5173/#/dashboard"
    cookie = r.cookies[SESSION_COOKIE]
    assert cookie["httponly"] and cookie["samesite"] == "Lax"

    me = c.get("/auth/me").json()
    assert (me["name"], me["email"], me["avatar"], me["tenants"]) == ("Asha Shah", "asha@example.com", "https://example.com/a.png", [])
    made = c.post("/api/tenants", {"name": "Asha Salon", "owner_name": "Asha"}, format="json", HTTP_ORIGIN="http://localhost:5173")
    assert made.status_code == 201
    assert c.get("/api/contacts", HTTP_X_TENANT_ID=made.json()["id"]).status_code == 200  # the cookie opens the whole API
    with tenant_context(made.json()["id"]):
        assert Membership.objects.get().email == "asha@example.com"

    assert c.post("/auth/logout").status_code == 204
    assert c.get("/auth/me").status_code == 401


def test_same_google_id_is_the_same_user(google):
    first = google(id_token())[0].get("/auth/me").json()["user_id"]
    again = google(id_token(email="new@example.com", name="Asha S"))[0].get("/auth/me").json()
    assert (again["user_id"], again["email"], again["name"]) == (first, "new@example.com", "Asha S")
    assert google(id_token(sub="g-2", email="new@example.com"))[0].get("/auth/me").json()["user_id"] != first
    assert User.objects.count() == 2


@pytest.mark.parametrize("token", [
    id_token(aud="someone-else"), id_token(iss="https://evil.example"), id_token(exp=1),
    id_token(key=rsa.generate_private_key(public_exponent=65537, key_size=2048)), "junk",
])
def test_bad_id_token_is_refused(google, token):
    c, r = google(token)
    assert r["Location"] == FAILED and SESSION_COOKIE not in r.cookies
    assert c.get("/auth/me").status_code == 401 and not User.objects.exists()


def test_state_must_come_from_this_browser(google):
    c = APIClient()
    assert c.get("/auth/google/callback", {"code": "c", "state": ""})["Location"] == FAILED
    c.get("/auth/google")
    assert c.get("/auth/google/callback", {"code": "c", "state": "other"})["Location"] == FAILED
    assert not User.objects.exists()


def test_asks_google_for_identity_only(google):
    q = parse_qs(urlparse(APIClient().get("/auth/google")["Location"]).query)
    assert q["scope"] == ["openid email profile"] and q["response_type"] == ["code"]


def test_session_cookie_is_not_forgeable(google, settings):
    c, _ = google(id_token())
    good = c.cookies[SESSION_COOKIE].value
    assert c.post("/api/tenants", {"name": "X"}, format="json", HTTP_ORIGIN="https://evil.example").status_code == 403
    sub = jwt.decode(good, options={"verify_signature": False})["sub"]
    far = 4102444800
    for bad in (jwt.encode({"sub": sub, "aud": SESSION_AUDIENCE, "exp": far}, "x" * 32),  # wrong secret
                jwt.encode({"sub": sub, "aud": "authenticated", "exp": far}, settings.JWT_SECRET),  # another kind of token
                jwt.encode({"sub": sub, "aud": SESSION_AUDIENCE, "exp": 1}, settings.JWT_SECRET)):  # expired
        c.cookies[SESSION_COOKIE] = bad
        assert c.get("/auth/me").status_code == 401
    c.cookies[SESSION_COOKIE] = good
    settings.JWT_SECRET = ""
    assert c.get("/auth/me").status_code == 401
    assert c.get("/auth/google")["Location"] == FAILED


def test_cors_is_for_the_web_app_only(db, settings):
    settings.FRONTEND_URL = "http://localhost:5173"
    c = APIClient()
    r = c.options("/api/contacts", HTTP_ORIGIN="http://localhost:5173", HTTP_ACCESS_CONTROL_REQUEST_METHOD="PATCH")
    assert r.status_code == 204 and "X-Tenant-ID" in r["Access-Control-Allow-Headers"]
    r = c.get("/auth/me", HTTP_ORIGIN="http://localhost:5173")  # errors too, or the browser hides the 401
    assert (r.status_code, r["Access-Control-Allow-Origin"], r["Access-Control-Allow-Credentials"]) == (401, "http://localhost:5173", "true")
    assert "Access-Control-Allow-Origin" not in c.get("/auth/me", HTTP_ORIGIN="https://evil.example")
