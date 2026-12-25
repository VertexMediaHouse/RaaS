"""Continue with Google: the OAuth authorization code flow, ending in our own session cookie (core/auth.py).
Docs: https://developers.google.com/identity/openid-connect/openid-connect

Identity only. Business Profile and Ads access is a separate consent in modules/marketing/google_client.py."""

import json
import logging
import secrets
from functools import lru_cache
from urllib.parse import urlencode
from urllib.request import urlopen

import jwt
from django.conf import settings
from django.http import HttpResponseRedirect
from django.utils.crypto import constant_time_compare
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .auth import SESSION_COOKIE, SESSION_LIFE, make_session
from .models import User
from .public import public

log = logging.getLogger(__name__)

# From https://accounts.google.com/.well-known/openid-configuration
AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
KEYS_URL = "https://www.googleapis.com/oauth2/v3/certs"
ISSUERS = ["https://accounts.google.com", "accounts.google.com"]

STATE_COOKIE = "raas_google_state"
COOKIE = {"httponly": True, "samesite": "Lax", "secure": not settings.DEBUG}


@lru_cache(maxsize=1)
def _google_keys():
    return jwt.PyJWKClient(KEYS_URL, timeout=10)


def verify_id_token(token):
    key = _google_keys().get_signing_key_from_jwt(token).key
    return jwt.decode(token, key, algorithms=["RS256"], audience=settings.GOOGLE_CLIENT_ID, issuer=ISSUERS,
                      leeway=60, options={"require": ["exp", "sub"]})


def exchange_code(code):
    """The one-time code for a Google ID token."""
    form = {"code": code, "client_id": settings.GOOGLE_CLIENT_ID, "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI, "grant_type": "authorization_code"}
    with urlopen(TOKEN_URL, data=urlencode(form).encode(), timeout=10) as r:
        return json.load(r)["id_token"]


def _failed():
    response = HttpResponseRedirect(f"{settings.FRONTEND_URL}/#/login?error=google")
    response.delete_cookie(STATE_COOKIE, path="/auth/google", samesite="Lax")
    return response


@public("GET")
def start(request):
    missing = [k for k in ("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "JWT_SECRET") if not getattr(settings, k)]
    if missing:
        log.error("Google login is off. Set in .env and restart the server: %s", ", ".join(missing))
        return _failed()
    state = secrets.token_urlsafe(32)
    query = {"client_id": settings.GOOGLE_CLIENT_ID, "redirect_uri": settings.GOOGLE_REDIRECT_URI,
             "response_type": "code", "scope": "openid email profile", "state": state}
    response = HttpResponseRedirect(f"{AUTH_URL}?{urlencode(query)}")
    response.set_cookie(STATE_COOKIE, state, max_age=600, path="/auth/google", **COOKIE)
    return response


@public("GET")
def callback(request):
    state, code = request.COOKIES.get(STATE_COOKIE, ""), request.query_params.get("code", "")
    if not (state and code and constant_time_compare(state, request.query_params.get("state", ""))):
        return _failed()  # cancelled, expired, or not started in this browser
    try:
        google = verify_id_token(exchange_code(code))
    except (OSError, ValueError, KeyError, jwt.PyJWTError) as e:
        log.warning("Google login failed: %s: %s", type(e).__name__, e)
        return _failed()
    verified = google.get("email_verified") in (True, "true")
    user, _ = User.objects.update_or_create(
        google_id=google["sub"],  # never the email: it can change hands
        defaults={"email": google.get("email", "") if verified else "", "name": google.get("name", ""),
                  "avatar": google.get("picture", "")})
    response = HttpResponseRedirect(f"{settings.FRONTEND_URL}/#/dashboard")
    response.set_cookie(SESSION_COOKIE, make_session(user), max_age=SESSION_LIFE, **COOKIE)
    response.delete_cookie(STATE_COOKIE, path="/auth/google", samesite="Lax")
    return response


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def logout(request):
    response = Response(status=204)
    response.delete_cookie(SESSION_COOKIE, samesite="Lax")
    return response
