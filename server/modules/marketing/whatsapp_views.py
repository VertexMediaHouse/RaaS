"""WhatsApp Cloud API endpoints: Meta's webhook, connecting a number, template sync, Meta's data deletion callback.
Docs: docs/DECISIONS.md, "WhatsApp Cloud API". The webhook names a phone number id (or a WABA id for template news);
route_tenant() turns it into the tenant, then RLS limits everything to that tenant."""

import hmac
import json
import logging
import re
import secrets
import threading
from datetime import UTC, datetime

from django.conf import settings
from django.db import IntegrityError, connection, transaction
from django.http import HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from core.access import can
from core.models import Connection
from core.notify import admins, notify
from core.secrets import seal
from core.tenancy import tenant_context

from . import whatsapp as wa
from .models import CampaignRecipient, ChannelAccount, Message, Template
from .services import RECIPIENT_STATUS, TEMPLATE_STATUS, ingest_inbound, live, sync_templates

log = logging.getLogger(__name__)
RANK = {"queued": 0, "sent": 1, "delivered": 2, "read": 3}


def _route(provider, external_id):
    with connection.cursor() as cur:
        cur.execute("select route_tenant(%s, %s)", [provider, external_id or ""])
        return cur.fetchone()[0]


def message_text(m):
    """What the customer sent, as text. Media is shown as a label with its caption (files are not downloaded yet)."""
    kind = m.get("type", "")
    if kind == "text":
        return (m.get("text") or {}).get("body", "")
    if kind == "button":  # quick reply button of a template
        return (m.get("button") or {}).get("text", "")
    if kind == "interactive":
        i = m.get("interactive") or {}
        return (i.get("button_reply") or i.get("list_reply") or {}).get("title", "")
    part = m.get(kind) if isinstance(m.get(kind), dict) else {}
    return f"[{kind or 'message'}] {part.get('caption', '')}".strip()


def _messages(account, value):
    people = value.get("contacts") or []
    new = []
    for m in value.get("messages") or []:
        person = next((c for c in people if (m.get("from") and c.get("wa_id") == m.get("from"))
                       or (m.get("from_user_id") and c.get("user_id") == m.get("from_user_id"))), people[0] if people else {})
        msg = ingest_inbound(account, from_phone=f"+{m['from']}" if m.get("from") else "", user_id=m.get("from_user_id", ""),
                             text=message_text(m), external_id=m.get("id"), profile_name=(person.get("profile") or {}).get("name", ""), raw=m)
        if msg:
            new.append(msg.id)
    return new


def _statuses(value):
    """sent / delivered / read / failed onto our message and its bulk-message row. Only forward: a late "delivered" does
    not undo "read" (Meta may send read without delivered, and order is not guaranteed)."""
    for s in value.get("statuses") or []:
        msg = Message.objects.filter(external_id=s.get("id"), direction="out").first()
        state = s.get("status")
        if not msg or state not in (*RANK, "failed"):
            continue
        at = datetime.fromtimestamp(int(s["timestamp"]), UTC) if str(s.get("timestamp", "")).isdigit() else timezone.now()
        if state == "failed":
            if msg.status in ("delivered", "read"):
                continue
            msg.status = "failed"
            msg.error = "; ".join(
                f"{e.get('code')}: {e.get('title') or e.get('message') or ''}" + (f" ({d})" if (d := (e.get("error_data") or {}).get("details")) else "")
                for e in s.get("errors") or [])[:300] or "Meta could not deliver it"
        else:
            msg.sent_at = msg.sent_at or at
            if state in ("delivered", "read"):
                msg.delivered_at = msg.delivered_at or at
            if state == "read":
                msg.read_at = msg.read_at or at
            if RANK[state] > RANK.get(msg.status, -1):
                msg.status = state
        msg.save(update_fields=["status", "error", "sent_at", "delivered_at", "read_at"])
        CampaignRecipient.objects.filter(message=msg).update(status=RECIPIENT_STATUS[msg.status], error=msg.error)


def _template_update(value):
    status = TEMPLATE_STATUS.get(str(value.get("event", "")).upper())
    meta_id, name, lang = str(value.get("message_template_id") or ""), value.get("message_template_name", ""), value.get("message_template_language", "")
    t = Template.objects.filter(external_id=meta_id).first() if meta_id else None
    t = t or next((x for x in Template.objects.filter(channel_account__channel="whatsapp", language=lang) if wa.meta_name(x.name) == name), None)
    if not (status and t):
        return
    info = value.get("rejection_info") or {}
    reason = " ".join(x for x in (info.get("reason"), info.get("recommendation")) if x) or (
        value.get("reason") if value.get("reason") not in (None, "NONE") else "")
    t.provider_status = status
    t.rejection_reason = str(reason)[:300] if status in ("rejected", "paused", "disabled") else ""
    t.external_id = "" if status == "draft" else (meta_id or t.external_id)
    t.save(update_fields=["provider_status", "rejection_reason", "external_id", "updated_at"])
    if status != "pending":
        notify(t.tenant_id, admins(t.tenant_id), kind="marketing.template", title=f"WhatsApp template “{t.name}”: {status}",
               body=t.rejection_reason, ref_type="marketing.template", ref_id=t.id)


def handle_change(waba_id, change):
    """One webhook change. Returns (tenant id, message id) of new inbound messages for the chatbot."""
    field, value = change.get("field"), change.get("value") or {}
    if field == "messages":
        number = (value.get("metadata") or {}).get("phone_number_id", "")
        if not (tid := _route("whatsapp", number)):
            log.info("WhatsApp webhook for unknown number %s", number)
            return []
        with tenant_context(tid):
            account = ChannelAccount.objects.get(external_id=number)
            new = _messages(account, value)
            _statuses(value)
        return [(tid, m) for m in new]
    if field == "message_template_status_update" and (tid := _route("whatsapp_waba", waba_id)):
        with tenant_context(tid):
            _template_update(value)
    return []  # account_update and others: nothing to do yet


def _bot(items):
    from .bot import respond

    try:
        for tid, message_id in items:
            try:
                with tenant_context(tid):
                    respond(Message.objects.get(id=message_id))
            except Exception:
                log.exception("WhatsApp bot failed on message %s", message_id)
    finally:
        connection.close()


def webhook(request):
    """GET: Meta checks the verify token. POST: events, signed with the app secret. Each change commits on its own; if any
    failed we answer 500 so Meta retries (inbound messages are deduped by Meta's id, statuses only move forward)."""
    if request.method == "GET":
        p = request.GET
        ok = p.get("hub.mode") == "subscribe" and settings.WHATSAPP_VERIFY_TOKEN and hmac.compare_digest(
            p.get("hub.verify_token", ""), settings.WHATSAPP_VERIFY_TOKEN)
        return HttpResponse(p.get("hub.challenge", ""), content_type="text/plain") if ok else HttpResponse(status=403)
    if request.method != "POST":
        return HttpResponse(status=405)
    if not wa.valid_signature(request.body, request.headers.get("X-Hub-Signature-256")):
        return HttpResponse(status=403)
    try:
        data = json.loads(request.body)
    except ValueError:
        return HttpResponse(status=400)
    failed, new = False, []
    for entry in data.get("entry") or []:
        for change in entry.get("changes") or []:
            try:
                new += handle_change(str(entry.get("id", "")), change)
            except Exception:
                failed = True
                log.exception("WhatsApp webhook change failed")
    if new:
        # ponytail: a thread per webhook so Meta gets its 200 at once; a task queue when replies pile up
        transaction.on_commit(lambda: threading.Thread(target=_bot, args=(new,), daemon=True).start())
    return HttpResponse(status=500 if failed else 200)


def data_deletion(request):
    """Meta's data deletion callback (POST signed_request) and its status page (GET ?code=). RaaS keeps no Facebook user
    data from WhatsApp sign-up: the business's token is removed with Disconnect."""
    if request.method == "GET":
        code = re.sub(r"[^a-f0-9]", "", request.GET.get("code", ""))[:32]
        return HttpResponse(f"Deletion request {code or '-'}: done. RaaS stores no data about your Facebook account. "
                            "A business removes its WhatsApp connection with Disconnect in RaaS.", content_type="text/plain")
    if request.method != "POST" or not wa.signed_request(request.POST.get("signed_request", "")):
        return HttpResponse(status=403)
    code = secrets.token_hex(8)
    return JsonResponse({"url": request.build_absolute_uri(f"/api/marketing/whatsapp/data-deletion?code={code}"), "confirmation_code": code})


# --- Signed-in endpoints.

def _need(request, code):
    if not can(request.user, code):
        raise PermissionDenied(f"Needs permission {code}")


def _number(a):
    return {"id": a.id, "display_name": a.display_name, "display_phone": a.display_phone, "phone_number_id": a.external_id,
            "waba_id": a.settings.get("waba_id", ""), "quality_rating": a.settings.get("quality_rating", ""),
            "status": a.status, "live": bool(live(a))}


@api_view(["GET"])
def status(request):
    """What the connect screen needs: missing settings, Embedded Signup ids, the webhook URL to give Meta, the numbers."""
    _need(request, "marketing.channel.view")
    return Response({
        "missing": wa.configured(), "app_id": settings.WHATSAPP_APP_ID, "config_id": settings.WHATSAPP_CONFIG_ID,
        "graph_version": settings.WHATSAPP_GRAPH_VERSION,
        "webhook_url": request.build_absolute_uri("/api/marketing/whatsapp/webhook"),
        "numbers": [_number(a) for a in ChannelAccount.objects.filter(channel="whatsapp").select_related("connection").order_by("created_at")],
    })


@api_view(["POST"])
def connect(request):
    """{waba_id, phone_number_id, code (Embedded Signup) or access_token (a test number from the Meta app), pin?}: check
    the number with Meta, subscribe our app to the account's webhooks, register the number when a PIN is given, keep the
    token sealed. Reuses this business's unconnected WhatsApp number row, so its chats stay."""
    _need(request, "marketing.channel.edit")
    d = request.data
    waba, number, pin = (str(d.get(k) or "").strip() for k in ("waba_id", "phone_number_id", "pin"))
    if not (waba.isdigit() and number.isdigit()):
        raise serializers.ValidationError({"phone_number_id": "Meta's numeric ids for the business account and the number."})
    if pin and not re.fullmatch(r"\d{6}", pin):
        raise serializers.ValidationError({"pin": "Six digits."})
    try:
        token = wa.exchange_code(str(d["code"])) if d.get("code") else str(d.get("access_token") or "").strip()
        if not token:
            raise serializers.ValidationError({"access_token": "Required."})
        info = wa.phone_info(number, token)
        wa.subscribe_app(waba, token)
        if pin:
            wa.register(number, token, pin)
    except wa.WhatsAppError as e:
        raise serializers.ValidationError({"meta": str(e)}) from None
    tid = request.user.tenant_id
    conn = Connection.objects.create(tenant_id=tid, provider="whatsapp", external_account_id=waba,
                                     secret_enc=seal({"access_token": token}), connected_by=request.user.id)
    account = (ChannelAccount.objects.filter(channel="whatsapp", external_id=number).first()
               or ChannelAccount.objects.filter(channel="whatsapp", connection__isnull=True).order_by("created_at").first()
               or ChannelAccount(tenant_id=tid, channel="whatsapp"))
    old = account.connection_id
    account.external_id, account.status, account.connection = number, "active", conn
    account.display_name = (info.get("verified_name") or account.display_name or "WhatsApp")[:100]
    account.display_phone = (info.get("display_phone_number") or account.display_phone)[:20]
    account.settings = {**account.settings, "waba_id": waba, "quality_rating": info.get("quality_rating", ""),
                        "registered": bool(pin) or account.settings.get("registered", False)}
    try:
        with transaction.atomic():
            account.save()
    except IntegrityError:
        raise serializers.ValidationError({"phone_number_id": "This number is already connected to another business on RaaS."}) from None
    if old:
        Connection.objects.filter(id=old).update(status="revoked", secret_enc=None)
    return Response(_number(account), status=201)


@api_view(["POST"])
def disconnect(request):
    """{id}: stop using the number. The token is deleted; chats and history stay."""
    _need(request, "marketing.channel.edit")
    account = get_object_or_404(ChannelAccount, id=request.data.get("id"), channel="whatsapp")
    if account.connection_id:
        Connection.objects.filter(id=account.connection_id).update(status="revoked", secret_enc=None)
    account.status = "disconnected"
    account.save(update_fields=["status"])
    return Response(_number(account))


@api_view(["POST"])
def templates_sync(request):
    """Read every template from Meta for each connected number: statuses update, templates made in WhatsApp Manager are added."""
    _need(request, "marketing.template.edit")
    out = {"updated": 0, "added": 0}
    for account in ChannelAccount.objects.filter(channel="whatsapp", status="active").select_related("connection"):
        for k, v in sync_templates(account).items():
            out[k] += v
    return Response(out)
