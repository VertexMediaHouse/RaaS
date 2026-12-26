"""WhatsApp Cloud API (Meta Graph API) client and webhook checks. Standard urllib, no SDK.

Docs (read 2026-12-26) are listed in docs/DECISIONS.md, "WhatsApp Cloud API". The Graph version is a setting
(WHATSAPP_GRAPH_VERSION) because Meta retires versions.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings


class WhatsAppError(RuntimeError):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


def configured() -> list[str]:
    """Names of the settings still missing for live WhatsApp (empty list = ready)."""
    keys = ("WHATSAPP_APP_ID", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN")
    return [k for k in keys if not getattr(settings, k, "")]


def _error_text(body: str) -> str:
    """Meta's own sentence: the user-facing message when there is one, else message and details."""
    try:
        err = json.loads(body)["error"]
    except (ValueError, KeyError, TypeError):
        return body[:300] or "Meta did not answer"
    text = err.get("error_user_msg") or err.get("message") or "Meta refused the request"
    details = (err.get("error_data") or {}).get("details")
    return f"{text} ({details})" if details and details not in text else text


def graph(path: str, *, token: str | None, method: str = "GET", body: dict | None = None, params: dict | None = None) -> dict:
    url = f"https://graph.facebook.com/{settings.WHATSAPP_GRAPH_VERSION}/{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        raise WhatsAppError(_error_text(e.read().decode(errors="replace")), 400 if e.code < 500 else 502) from None
    except (urllib.error.URLError, TimeoutError) as e:
        raise WhatsAppError(f"Could not reach Meta: {e}") from None


# --- Messages. https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages

def text(body: str) -> dict:
    return {"type": "text", "text": {"preview_url": False, "body": body[:4096]}}


def buttons(body: str, titles: list[str]) -> dict:
    """Up to three reply buttons. The title is also the id, so a tap reads like the customer typed it."""
    return {"type": "interactive", "interactive": {"type": "button", "body": {"text": body[:1024]}, "action": {
        "buttons": [{"type": "reply", "reply": {"id": t[:256], "title": t[:20]}} for t in titles[:3]]}}}


def template(name: str, language: str, params: list[str]) -> dict:
    t = {"name": name, "language": {"code": language}}
    if params:
        t["components"] = [{"type": "body", "parameters": [{"type": "text", "text": p} for p in params]}]
    return {"type": "template", "template": t}


def send(phone_number_id: str, token: str, to: str, payload: dict) -> str:
    """Send one message; returns Meta's message id (wamid). `to` is an E.164 phone, or a business-scoped user id for
    customers who hide their number."""
    who = {"to": to} if to.startswith("+") else {"recipient": to}
    data = graph(f"{phone_number_id}/messages", token=token, method="POST",
                 body={"messaging_product": "whatsapp", "recipient_type": "individual", **who, **payload})
    try:
        return data["messages"][0]["id"]
    except (KeyError, IndexError, TypeError):
        raise WhatsAppError("Meta accepted the message but gave no id") from None


def mark_read(phone_number_id: str, token: str, message_id: str, typing: bool = False) -> None:
    body = {"messaging_product": "whatsapp", "status": "read", "message_id": message_id}
    if typing:
        body["typing_indicator"] = {"type": "text"}
    graph(f"{phone_number_id}/messages", token=token, method="POST", body=body)


# --- Templates. https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-management

def meta_name(name: str) -> str:
    """Meta allows lowercase letters, digits and underscores: "Diwali offer!" -> "diwali_offer"."""
    return re.sub(r"_+", "_", re.sub(r"[^a-z0-9]+", "_", name.lower())).strip("_")[:512] or "template"


def create_template(waba_id: str, token: str, *, name: str, language: str, category: str, body: str, examples: list[str]) -> dict:
    component = {"type": "BODY", "text": body}
    if examples:
        component["example"] = {"body_text": [examples]}
    return graph(f"{waba_id}/message_templates", token=token, method="POST",
                 body={"name": name, "language": language, "category": category.upper(), "components": [component]})


def list_templates(waba_id: str, token: str) -> list[dict]:
    """Every template of the account (default fields include components), following Meta's pages."""
    out, data = [], graph(f"{waba_id}/message_templates", token=token, params={"limit": 100})
    for _ in range(20):  # ponytail: at most 2,000 templates; Meta caps accounts well below that
        out += data.get("data", [])
        nxt = (data.get("paging") or {}).get("next")
        if not nxt:
            break
        q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(nxt).query))
        data = graph(f"{waba_id}/message_templates", token=token, params={**q, "limit": 100})
    return out


def delete_template(waba_id: str, token: str, *, name: str, template_id: str = "") -> None:
    params = {"name": name, **({"hsm_id": template_id} if template_id else {})}
    graph(f"{waba_id}/message_templates", token=token, method="DELETE", params=params)


# --- Onboarding. https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-customers-as-a-tech-provider

def exchange_code(code: str) -> str:
    """Embedded Signup code (lives 5 minutes) -> the business's access token."""
    data = graph("oauth/access_token", token=None, params={
        "client_id": settings.WHATSAPP_APP_ID, "client_secret": settings.WHATSAPP_APP_SECRET, "code": code})
    if not data.get("access_token"):
        raise WhatsAppError("Meta gave no access token for this sign-up")
    return data["access_token"]


def subscribe_app(waba_id: str, token: str) -> None:
    graph(f"{waba_id}/subscribed_apps", token=token, method="POST", body={})


def register(phone_number_id: str, token: str, pin: str) -> None:
    graph(f"{phone_number_id}/register", token=token, method="POST", body={"messaging_product": "whatsapp", "pin": pin})


def phone_info(phone_number_id: str, token: str) -> dict:
    return graph(phone_number_id, token=token, params={"fields": "verified_name,display_phone_number,quality_rating,status"})


# --- Signatures. https://developers.facebook.com/docs/graph-api/webhooks/getting-started

def _sig(raw: bytes) -> str:
    return hmac.new(settings.WHATSAPP_APP_SECRET.encode(), raw, hashlib.sha256).hexdigest()


def valid_signature(raw: bytes, header: str | None) -> bool:
    """X-Hub-Signature-256 is "sha256=" + HMAC-SHA256 of the raw body with the app secret."""
    return bool(settings.WHATSAPP_APP_SECRET) and hmac.compare_digest(f"sha256={_sig(raw)}", header or "")


def _b64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def signed_request(value: str) -> dict | None:
    """Data deletion callback: "<sig>.<payload>", both base64url; sig = HMAC-SHA256(payload, app secret). None if forged.
    https://developers.facebook.com/documentation/development/create-an-app/app-dashboard/data-deletion-callback"""
    try:
        sig, payload = value.split(".", 1)
        good = settings.WHATSAPP_APP_SECRET and hmac.compare_digest(
            _b64(sig), hmac.new(settings.WHATSAPP_APP_SECRET.encode(), payload.encode(), hashlib.sha256).digest())
        return json.loads(_b64(payload)) if good else None
    except (ValueError, AttributeError):
        return None
