import os
from pathlib import Path
from urllib.parse import parse_qsl, urlparse

BASE_DIR = Path(__file__).resolve().parent.parent

# Load the repo-root .env (KEY=VALUE lines). Real env vars win.
_env_file = BASE_DIR.parent / ".env"
if _env_file.exists():
    for line in _env_file.read_text().splitlines():
        if line.strip() and not line.lstrip().startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            if value.strip():  # a blank line means "not set": it must not hide a default or a later value
                os.environ.setdefault(key.strip(), value.strip())


def env(key, default=None):
    return os.environ.get(key, default)


DEBUG = env("DEBUG") == "1"
SECRET_KEY = env("DJANGO_SECRET_KEY") or ("dev-only-insecure-key" if DEBUG else None)
if not SECRET_KEY:
    raise RuntimeError("DJANGO_SECRET_KEY is required when DEBUG is off")
ALLOWED_HOSTS = env("ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")

# Render (render.yaml) sets RENDER_EXTERNAL_HOSTNAME and ends HTTPS in its proxy, which sends X-Forwarded-Proto.
if env("RENDER_EXTERNAL_HOSTNAME"):
    ALLOWED_HOSTS.append(env("RENDER_EXTERNAL_HOSTNAME"))
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# Shared with the Cloudflare Worker in front of the API (client/worker.js): it proves a request came through the Worker,
# so the visitor IP it sends is trusted (core.proxy), and it guards /api/jobs/tick, which the Worker's cron calls.
PROXY_SECRET = env("PROXY_SECRET", "")

# Errors and job failures go to stdout, where Render shows them. Django's default sends them nowhere when DEBUG is off.
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}

# Dev-only login shortcut (/api/dev/token). Never on without DEBUG.
DEV_AUTH = DEBUG and env("DEV_AUTH") == "1"

INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "django.contrib.auth",
    "django.contrib.postgres",
    "rest_framework",
    "core",
    "modules.crm",
    "modules.marketing",
    "modules.tasks",
    "modules.support",
    "modules.accounting",
    "modules.inventory",
    "modules.hrms",
    "modules.events",
    "modules.marketplace",
    "modules.assistant",
    "modules.platform",
    "modules.booking",
    "modules.sales",
    "modules.subscriptions",
    "modules.service",
    "modules.sites",
]

MIDDLEWARE = [
    "core.proxy.TrustedProxy",
    "core.cors.FrontendCors",
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"


def db_from_url(url):
    u = urlparse(url)
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": u.path.lstrip("/"),
        "USER": u.username,
        "PASSWORD": u.password,
        "HOST": u.hostname,
        "PORT": u.port or 5432,
        "OPTIONS": dict(parse_qsl(u.query)),  # e.g. ?sslmode=require for Supabase
        # Tenant context is SET LOCAL per transaction, so every request is one transaction.
        "ATOMIC_REQUESTS": True,
    }


# The app connects as raas_app (no BYPASSRLS, not table owner).
# Migrations run as the owner: RAAS_DB_ROLE=owner python manage.py migrate
_owner = env("RAAS_DB_ROLE") == "owner"
DATABASES = {
    "default": db_from_url(
        env("DATABASE_URL_OWNER", "postgres://raas_owner:raas_owner@localhost:5433/raas")
        if _owner
        else env("DATABASE_URL", "postgres://raas_app:raas_app@localhost:5433/raas")
    )
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True
TIME_ZONE = "Asia/Kolkata"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["core.auth.SupabaseJWTAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["core.auth.HasTenant"],
    "UNAUTHENTICATED_USER": None,
    "EXCEPTION_HANDLER": "core.api.handle_exception",
    # Public endpoints are rate limited by IP. Set to the number of reverse proxies in front of Django; 0 ignores
    # X-Forwarded-For, which a client could fake.
    "NUM_PROXIES": int(env("NUM_PROXIES", "0")),
}

# Integration secrets (core/secrets.py). Required when DEBUG is off.
RAAS_ENCRYPTION_KEY = env("RAAS_ENCRYPTION_KEY", "")

# Google Platform (Business Profile Manager + Google Ads API)
GOOGLE_CLIENT_ID = env("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = env("GOOGLE_CLIENT_SECRET", "")
GOOGLE_OAUTH_REDIRECT_URI = env("GOOGLE_OAUTH_REDIRECT_URI", "http://localhost:8000/api/marketing/google/oauth/callback")
GOOGLE_FRONTEND_RETURN_URL = env("GOOGLE_FRONTEND_RETURN_URL", "http://localhost:5173/#/google")
# Finished bookings from Google ad clicks go back to Google Ads (Data Manager API). Adds a sensitive OAuth scope: the owner
# connects Google again after turning it on, and the Cloud app needs Google's scope verification. See docs/DECISIONS.md.
GOOGLE_SEND_CONVERSIONS = env("GOOGLE_SEND_CONVERSIONS") == "1"

# Supabase Auth. Production: set SUPABASE_JWKS_URL (asymmetric keys).
# Local dev/tests: HS256 with SUPABASE_JWT_SECRET. See docs/DECISIONS.md (to verify).
SUPABASE_JWKS_URL = env("SUPABASE_JWKS_URL", "")
SUPABASE_JWT_SECRET = env("SUPABASE_JWT_SECRET", "dev-jwt-secret-change-me-32-bytes!!" if DEBUG else "")
SUPABASE_JWT_AUDIENCE = env("SUPABASE_JWT_AUDIENCE", "authenticated")

# Continue with Google (core/google_login.py). Uses GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET above.
# The web app and this server must share a site (app.example.in, api.example.in), or the SameSite=Lax cookie is not sent.
FRONTEND_URL = (env("FRONTEND_URL") or "http://localhost:5173").rstrip("/")
GOOGLE_REDIRECT_URI = env("GOOGLE_REDIRECT_URI") or "http://localhost:8000/auth/google/callback"
JWT_SECRET = env("JWT_SECRET") or ("dev-session-secret-change-me-32-bytes!!" if DEBUG else "")

# Assistant (modules/assistant). Without a key the SDK also reads ANTHROPIC_AUTH_TOKEN or an `ant auth login` profile;
# with no credentials at all the assistant answers 503. claude-opus-5-6 needs 30-day data retention on the account.
ANTHROPIC_API_KEY = env("ANTHROPIC_API_KEY", "")
ASSISTANT_MODEL = env("ASSISTANT_MODEL", "claude-opus-5-6")

# WhatsApp Cloud API (modules/marketing/whatsapp.py; docs/DECISIONS.md "WhatsApp Cloud API"). From the Meta app:
# App ID and App secret (App settings > Basic), the Embedded Signup configuration id (Facebook Login for Business >
# Configurations), and a verify token we make up and also type into the app's webhook settings.
WHATSAPP_APP_ID = env("WHATSAPP_APP_ID", "")
WHATSAPP_APP_SECRET = env("WHATSAPP_APP_SECRET", "")
WHATSAPP_CONFIG_ID = env("WHATSAPP_CONFIG_ID", "")
WHATSAPP_VERIFY_TOKEN = env("WHATSAPP_VERIFY_TOKEN", "")
WHATSAPP_GRAPH_VERSION = env("WHATSAPP_GRAPH_VERSION", "v27.0")
