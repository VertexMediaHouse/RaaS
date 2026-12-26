import datetime
import uuid
from zoneinfo import ZoneInfo

import jwt
from django.conf import settings
from django.db import connection, transaction
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.http import Http404, JsonResponse
from django.views.decorators.http import require_POST
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from . import jobs
from .auth import IsSignedIn, claim_phone
from .contacts import normalize_phone
from .models import Membership, Result, Tenant, TimelineEvent
from .proxy import from_worker

DEMO_USER_ID = "00000000-0000-4000-8000-000000000001"
DEV_CODE = "123456"


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def health(request):
    with connection.cursor() as cur:
        cur.execute("select 1")
    return Response({"status": "ok", "db": True})


@require_POST
@transaction.non_atomic_requests  # like `manage.py tick`: each job runs in its own transaction
def tick(request):
    """Runs the periodic jobs. The Cloudflare Worker's cron calls this, because Render's free plan has no cron."""
    if not settings.PROXY_SECRET:
        raise Http404
    if not from_worker(request):
        return JsonResponse({"detail": "Forbidden"}, status=403)
    return JsonResponse({"failures": jobs.run()})


@api_view(["GET"])
@permission_classes([IsSignedIn])
def me(request):
    """Who is signed in, from the token, and the businesses they can open. No tenants = not registered yet."""
    claims = request.auth
    profile = claims.get("user_metadata") or {}
    claim_invites(request.user.id, claim_phone(claims), claims.get("email", ""))
    memberships = Membership.objects.filter(user_id=request.user.id).exclude(status="disabled").order_by("created_at")
    tenants = Tenant.objects.in_bulk([m.tenant_id for m in memberships])
    return Response(
        {
            "user_id": request.user.id,
            "name": profile.get("full_name") or "",
            "avatar": profile.get("avatar_url") or "",
            "phone": claim_phone(claims),
            "email": claims.get("email", ""),
            "tenants": [{"id": m.tenant_id, "name": tenants[m.tenant_id].name, "city": tenants[m.tenant_id].city,
                         "industry": tenants[m.tenant_id].industry, "role": m.role, "display_name": m.display_name} for m in memberships],
        }
    )


def claim_invites(user_id, phone, email):
    """Invites to this verified phone or email become this user's memberships (one per business; RLS policy
    membership_invite_claim lets only the matching rows through)."""
    if not phone and not email:
        return
    with connection.cursor() as c:
        c.execute("select set_config('app.invite_phone', %s, true), set_config('app.invite_email', %s, true)", [phone or "", (email or "").lower()])
    joined = set(Membership.objects.filter(user_id=user_id).values_list("tenant_id", flat=True))
    match = (Q(phone=phone) if phone else Q()) | (Q(email__iexact=email) if email else Q())
    for invite in Membership.objects.filter(match, status="invited").order_by("created_at"):
        if invite.tenant_id not in joined:  # invited twice (phone and email) to one business: one membership
            joined.add(invite.tenant_id)
            Membership.objects.filter(id=invite.id).update(user_id=user_id, status="active")


@api_view(["GET"])
def results_summary(request):
    """Counted results per module/metric: all time and last 30 days."""
    since = datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=30)
    rows = (
        Result.objects.filter(status=Result.Status.COUNTED)
        .values("module", "metric", "unit")
        .annotate(total=Sum("value"), last_30d=Sum("value", filter=Q(occurred_at__gte=since)), events=Count("id"))
        .order_by("module", "metric")
    )
    return Response([{**r, "total": float(r["total"]), "last_30d": float(r["last_30d"] or 0)} for r in rows])


@api_view(["GET"])
def results_daily(request):
    """Counted value per day for one metric, last `days` days (default 30), zero-filled, IST dates."""
    metric = request.query_params.get("metric", "qualified_lead")
    days = min(int(request.query_params.get("days", 30)), 366)
    today = datetime.datetime.now(datetime.UTC).astimezone(ZoneInfo(settings.TIME_ZONE)).date()
    start = today - datetime.timedelta(days=days - 1)
    rows = dict(
        Result.objects.filter(status=Result.Status.COUNTED, metric=metric, occurred_at__date__gte=start)
        .annotate(day=TruncDate("occurred_at"))
        .values_list("day")
        .annotate(v=Sum("value"))
    )
    return Response([{"day": d, "value": float(rows.get(d, 0))} for d in (start + datetime.timedelta(n) for n in range(days))])


@api_view(["GET"])
def results_recent(request):
    """The ledger: latest counted results, each traced to the event that produced it."""
    qs = Result.objects.select_related("contact", "source_event").order_by("-occurred_at")[:20]
    return Response([
        {"id": r.id, "module": r.module, "metric": r.metric, "value": float(r.value), "unit": r.unit, "status": r.status,
         "occurred_at": r.occurred_at, "contact": r.contact_id, "contact_name": r.contact.name if r.contact else None,
         "source": {"type": r.source_event.type, "payload": r.source_event.payload}}
        for r in qs
    ])


@api_view(["GET"])
def activity(request):
    """Latest events. Those marked private (HR: leave, payroll) show only to owner and admin."""
    events = TimelineEvent.objects.select_related("contact").order_by("-occurred_at")
    if request.user.role not in ("owner", "admin"):
        events = events.exclude(payload__contains={"private": True})
    events = events[:30]
    return Response([
        {"id": e.id, "module": e.module, "type": e.type, "payload": e.payload, "occurred_at": e.occurred_at,
         "contact": e.contact_id, "contact_name": e.contact.name if e.contact else None}
        for e in events
    ])


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def dev_token(request):
    """DEBUG + DEV_AUTH only, so the app runs without a Supabase project. No body: a token for the seeded demo user.
    {"phone", "code"}: a token for a test user with that number; the code is always DEV_CODE and nothing is sent."""
    if not settings.DEV_AUTH:
        raise Http404
    user = {"sub": DEMO_USER_ID}
    if "phone" in request.data:
        phone = normalize_phone(str(request.data["phone"]))
        if not phone or request.data.get("code") != DEV_CODE:
            raise ValidationError("Wrong phone or code")
        user = {"sub": str(uuid.uuid5(uuid.NAMESPACE_URL, f"tel:{phone}")), "phone": phone.lstrip("+")}
    now = datetime.datetime.now(datetime.UTC)
    claims = {**user, "aud": settings.SUPABASE_JWT_AUDIENCE, "iat": now, "exp": now + datetime.timedelta(hours=12)}
    return Response({"access_token": jwt.encode(claims, settings.SUPABASE_JWT_SECRET, algorithm="HS256")})
