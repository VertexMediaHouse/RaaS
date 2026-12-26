"""WhatsApp chatbot: reply rules (welcome, keywords, fallback) first, then the trained AI agent (Claude), with handover to
staff. Runs after Meta's webhook commits (whatsapp_views), in the tenant's context. A chat answers only while
conversation.ai_enabled is on and nobody handed it over; STOP and START are always confirmed."""

import logging
import re
from datetime import timedelta

import anthropic
from django.conf import settings
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core.models import Tenant
from core.notify import admins, notify

from . import whatsapp as wa
from .models import BotReply, Conversation, Message
from .services import START_WORDS, STOP_WORDS, chat_agent, live, send_message

log = logging.getLogger(__name__)
HANDOVER = "[HANDOVER]"


def _norm(s):
    return " ".join(str(s).lower().split())


def matches(rule, text):
    """A keyword is the whole message or a whole word or phrase in it: "price" matches "price?" but not "priceless"."""
    t = _norm(text)
    return any(k and re.search(rf"(?<!\w){re.escape(k)}(?!\w)", t) for k in map(_norm, rule.keywords))


def _say(conversation, body, buttons=None):
    try:
        return send_message(conversation, body=body, by_ai=True, buttons=[b for b in buttons or [] if b] or None)
    except ValidationError as e:  # outside the 24-hour window; a reply to a new message never is
        log.info("bot could not reply in %s: %s", conversation.id, e)
        return None


def _handover(conversation, why):
    Conversation.objects.filter(id=conversation.id).update(ai_enabled=False, handover_reason="staff")
    contact = conversation.contact
    notify(conversation.tenant_id, admins(conversation.tenant_id), kind="marketing.handover",
           title=f"Staff reply needed: {contact.name or contact.phone}", body=why[:200],
           ref_type="marketing.conversation", ref_id=conversation.id)


def respond(message):
    """Answer one new inbound WhatsApp message if the bot may. Returns the reply Message or None."""
    conversation = Conversation.objects.select_related("channel_account", "contact").get(id=message.conversation_id)
    account = conversation.channel_account
    if account.channel != "whatsapp":
        return None
    business = Tenant.objects.filter(id=conversation.tenant_id).values_list("name", flat=True).first() or "us"
    word = " ".join(message.body.upper().split())
    if word in STOP_WORDS:
        return _say(conversation, f"You will not get messages from {business} anymore. Send START to join again.")
    if word in START_WORDS:
        return _say(conversation, f"Thank you, you will hear from {business} again. Send STOP any time to stop.")
    if not conversation.ai_enabled or conversation.handover_reason:
        return None
    rules = list(BotReply.objects.filter(channel_account=account, enabled=True).order_by("position", "created_at"))
    first = not Message.objects.filter(conversation=conversation, direction="in").exclude(id=message.id).exists()
    rule = next((r for r in rules if r.trigger == "keyword" and matches(r, message.body)), None) or (
        next((r for r in rules if r.trigger == "welcome"), None) if first else None)
    if rule:
        reply = _say(conversation, rule.body, rule.buttons)
        if rule.handover:
            _handover(conversation, f"Asked for staff: {message.body}")
        return reply
    agent = chat_agent(account)
    if agent and agent.enabled:
        return ai_reply(conversation, agent, message, business)
    fallback = next((r for r in rules if r.trigger == "fallback"), None)
    since = timezone.now() - timedelta(hours=24)
    if fallback and not Message.objects.filter(Q(body=fallback.body), conversation=conversation, by_ai=True, created_at__gte=since).exists():
        return _say(conversation, fallback.body, fallback.buttons)  # at most once a day, so it never loops
    return None


def prompt(agent, business):
    return "\n\n".join(x for x in (
        f"You reply to customers on WhatsApp for {business}. Keep replies short: one to four sentences of plain text, "
        f"no headings or tables. Answer in the customer's language; if unsure, use language code {agent.language or 'en'}."
        + (f" Tone: {agent.tone}." if agent.tone else ""),
        "Only state facts found in the business's instructions and knowledge below. Never invent prices, times, offers or "
        "medical advice. If they do not answer the question, or the customer asks for a person, complains, or it sounds "
        f"urgent, write one short line saying someone from the team will reply soon, and end with {HANDOVER}.",
        f"Business instructions:\n{agent.instructions}" if agent.instructions else "",
        f"Knowledge:\n{agent.knowledge}" if agent.knowledge else "",
    ) if x)


def ask_claude(system, messages):
    """Claude's reply text, or None (no credentials, API failure, refusal). Same client setup as the assistant."""
    try:
        client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY or None)
        if not (client.api_key or client.auth_token or client.credentials):
            return None
        resp = client.beta.messages.create(
            model=settings.ASSISTANT_MODEL, max_tokens=8000, system=system, messages=messages,
            output_config={"effort": "low"},  # customers wait on WhatsApp: short replies, quick answers
            betas=["server-side-fallback-2026-07-01"], fallbacks="default",
        )
    except anthropic.AnthropicError:
        log.exception("whatsapp bot: Claude failed")
        return None
    if resp.stop_reason not in ("end_turn", "stop_sequence"):
        log.warning("whatsapp bot: Claude stopped with %s", resp.stop_reason)
        return None
    return "".join(b.text for b in resp.content if b.type == "text").strip()


def ai_reply(conversation, agent, message, business):
    """Reply from the last 20 messages of the chat. No answer, or the AI asks for staff: the chat goes to staff."""
    msgs = []
    for m in reversed(Message.objects.filter(conversation=conversation).order_by("-created_at")[:20]):
        role = "user" if m.direction == "in" else "assistant"
        if msgs and msgs[-1]["role"] == role:
            msgs[-1]["content"] += "\n" + (m.body or "")
        else:
            msgs.append({"role": role, "content": m.body or "(no text)"})
    while msgs and msgs[0]["role"] != "user":
        msgs.pop(0)
    if not msgs or msgs[-1]["role"] != "user":
        return None
    if message.external_id and (creds := live(conversation.channel_account)):
        try:
            wa.mark_read(*creds, message.external_id, typing=True)  # blue ticks and "typing…" while Claude writes
        except wa.WhatsAppError:
            pass
    text = ask_claude(prompt(agent, business), msgs)
    if text is None or HANDOVER in text:
        _handover(conversation, f"The AI could not answer: {message.body}")
        text = (text or "").replace(HANDOVER, "").strip()
    return _say(conversation, text[:4096]) if text else None
