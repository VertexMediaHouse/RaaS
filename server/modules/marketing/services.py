import re
from datetime import timedelta
from functools import reduce
from operator import or_

from django.db.models import F, Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core.events import record
from core.contacts import find_or_create_contact, normalize_phone, source_channel
from core.models import Contact, ContactIdentity, Tenant
from core.secrets import unseal

from core.notify import admins, notify

from . import google_client as gc, whatsapp as wa
from .google_views import gbp_session
from .models import Agent, BotReply, CampaignRecipient, ChannelAccount, Consent, Conversation, Message, Template

# ponytail: plain word lists, no model. A match stops the AI on that chat; staff answer. Tune the lists per business later.
URGENT_WORDS = ("swelling", "bleeding", "severe pain", "breathing", "accident", "faint", "unconscious", "chest pain")
STAFF_WORDS = ("price", "cost", "how much", "fee", "painful", "medicine", "tablet", "complaint", "refund")


def handover_for(text, rules=None):
    """'urgent', 'staff' or '' for an inbound text. rules: the chat agent's handover_rules (its own word lists,
    and handover=False to keep the AI on for staff words). Urgent words always stop the AI."""
    rules = rules or {}
    t = text.lower()
    if any(w.lower() in t for w in rules.get("urgent_words") or URGENT_WORDS):
        return "urgent"
    if rules.get("handover") is False:
        return ""
    return "staff" if any(w.lower() in t for w in rules.get("staff_words") or STAFF_WORDS) else ""


STOP_WORDS = {"STOP", "UNSUBSCRIBE", "STOP ALL"}
START_WORDS = {"START", "SUBSCRIBE"}
WINDOW = timedelta(hours=24)  # free-form replies only within 24 hours of the customer's last message (Meta's rule)


def chat_agent(account):
    """The chat agent for this number: one set on it, else one set on no number."""
    return (Agent.objects.filter(kind="chat").filter(Q(channel_account=account) | Q(channel_account__isnull=True))
            .order_by(F("channel_account").asc(nulls_last=True), "created_at").first())


def ingest_inbound(account, *, from_phone="", text, external_id=None, profile_name="", user_id="", raw=None):
    """One inbound message: dedupe, contact, conversation, message, timeline event. Returns the Message or None.
    user_id: WhatsApp's business-scoped id; customers who hide their number come with it and no phone."""
    if external_id and Message.objects.filter(external_id=external_id).exists():
        return None
    phone = normalize_phone(from_phone)
    if not phone and not user_id:
        raise ValueError(f"not a phone number: {from_phone!r}")
    handle = ("whatsapp", user_id) if user_id else None
    contact, _ = find_or_create_contact(account.tenant_id, phone=phone, handle=handle, name=profile_name, source=f"marketing:{account.channel}")
    if handle:
        ContactIdentity.objects.get_or_create(tenant_id=account.tenant_id, kind="whatsapp", value=user_id, defaults={"contact": contact})
    now = timezone.now()
    agent = chat_agent(account)
    bot_on = bool(agent and agent.enabled) or BotReply.objects.filter(channel_account=account, enabled=True).exists()
    conversation, _ = Conversation.objects.get_or_create(
        tenant_id=account.tenant_id, channel_account=account, contact=contact, defaults={"ai_enabled": bot_on}
    )
    Conversation.objects.filter(id=conversation.id).update(
        status=Conversation.Status.OPEN, last_message_at=now, last_inbound_at=now, last_preview=text[:120], unread_count=F("unread_count") + 1
    )
    message = Message.objects.create(
        tenant_id=account.tenant_id, conversation=conversation, direction="in", body=text,
        external_id=external_id, status="received", raw=raw or {},
    )
    event = record(
        tenant_id=account.tenant_id, module="marketing", type="inbound_message", contact=contact,
        payload={"channel": account.channel, "conversation_id": str(conversation.id), "message_id": str(message.id), "preview": text[:120]},
    )
    word = " ".join(text.upper().split())
    if account.channel == "whatsapp" and word in STOP_WORDS | START_WORDS:
        # Opting out must be honoured (Meta's opt-in rules); START asks back in. The ledger keeps the message as evidence.
        Consent.objects.create(tenant_id=account.tenant_id, contact=contact, channel="whatsapp", captured_at=now,
                               status="opted_out" if word in STOP_WORDS else "opted_in", source=f"whatsapp:{word.lower()}",
                               evidence=f"Customer sent {text!r} (message {message.id})")
        return message
    if reason := handover_for(text, agent.handover_rules if agent else None):
        fields = {"ai_enabled": False, "handover_reason": reason}
        if reason == "urgent":
            fields["urgent_at"] = now
        elif conversation.handover_reason == "urgent":
            fields.pop("handover_reason")  # a later price question does not hide an urgent chat
        Conversation.objects.filter(id=conversation.id).update(**fields)
        notify(account.tenant_id, admins(account.tenant_id), kind="marketing.urgent" if reason == "urgent" else "marketing.handover",
               title=f"{'Urgent' if reason == 'urgent' else 'Staff reply needed'}: {contact.name or contact.phone}", body=text[:200],
               ref_type="marketing.conversation", ref_id=conversation.id, event=event)
    return message


def live(account):
    """(phone number id, token) when this WhatsApp number is connected to Meta; None means demo (messages stay queued)."""
    conn = account.connection if account.channel == "whatsapp" and account.status == "active" and account.connection_id else None
    if not (conn and conn.status == "active" and conn.secret_enc):
        return None
    return account.external_id, unseal(conn.secret_enc)["access_token"]


def in_window(conversation, now=None):
    return bool(conversation.last_inbound_at) and (now or timezone.now()) - conversation.last_inbound_at < WINDOW


def fill(values, contact):
    """Template values with {name} replaced by the contact's name. Empty values become a dash: Meta refuses blanks."""
    name = (contact.name or "").strip() or "there"
    return [(str(v).replace("{name}", name).strip() or "-")[:1024] for v in values]


def render(body, params):
    return re.sub(r"\{\{(\d+)\}\}", lambda m: params[int(m[1]) - 1] if int(m[1]) <= len(params) else m[0], body)


def send_message(conversation, *, body="", user_id=None, by_ai=False, buttons=None, template=None, params=None, now=True):
    """Store an outbound message and, when the number is connected to Meta, send it (now=False leaves it queued for the
    outbox job). Without a template it must be inside the 24-hour window. Unconnected numbers keep it queued (demo)."""
    account = conversation.channel_account
    creds = live(account)
    payload = None
    if template:
        params = params or []
        body = render(template.body, params)
        if creds:
            if template.provider_status != "approved":
                raise ValidationError({"template": "Meta has not approved this template yet."})
            payload = wa.template(wa.meta_name(template.name), template.language, params)
    elif creds:
        if not in_window(conversation):
            raise ValidationError({"body": "This customer last wrote more than 24 hours ago. WhatsApp allows only an approved template now."})
        payload = wa.buttons(body, buttons) if buttons else wa.text(body)
    message = Message.objects.create(
        tenant_id=conversation.tenant_id, conversation=conversation, direction="out", body=body, template=template,
        status="queued", sent_by_user_id=user_id, by_ai=by_ai, raw={"send": payload} if payload else {},
    )
    Conversation.objects.filter(id=conversation.id).update(last_message_at=message.created_at, last_preview=body[:120])
    record(
        tenant_id=conversation.tenant_id, module="marketing", type="outbound_message", contact=conversation.contact,
        payload={"channel": account.channel, "conversation_id": str(conversation.id), "message_id": str(message.id)},
        actor_user_id=user_id,
    )
    if payload and now:
        deliver(message, creds)
    return message


def recipient(contact):
    """Where WhatsApp sends: the phone, else the business-scoped id the customer wrote from."""
    return contact.phone or ContactIdentity.objects.filter(contact=contact, kind="whatsapp").values_list("value", flat=True).first() or ""


RECIPIENT_STATUS = {"queued": "pending", "sent": "sent", "delivered": "delivered", "read": "read", "failed": "failed"}


def deliver(message, creds=None):
    """Send a queued message's stored payload to Meta: status sent with Meta's id, or failed with Meta's reason."""
    conversation = message.conversation
    creds = creds or live(conversation.channel_account)
    to = recipient(conversation.contact)
    try:
        if not creds:
            raise wa.WhatsAppError("This WhatsApp number is not connected to Meta")
        if not to:
            raise wa.WhatsAppError("This contact has no WhatsApp number")
        message.external_id, message.status, message.sent_at = wa.send(*creds, to, message.raw["send"]), "sent", timezone.now()
    except wa.WhatsAppError as e:
        message.status, message.error = "failed", str(e)[:300]
    message.save(update_fields=["external_id", "status", "sent_at", "error"])
    CampaignRecipient.objects.filter(message=message).update(status=RECIPIENT_STATUS[message.status], error=message.error)
    return message


# --- Templates on Meta. Meta's statuses (list and webhook events) as ours; anything else is ignored.
TEMPLATE_STATUS = {"APPROVED": "approved", "REINSTATED": "approved", "UNARCHIVED": "approved", "REJECTED": "rejected",
                   "PENDING": "pending", "IN_APPEAL": "pending", "PAUSED": "paused", "DISABLED": "disabled", "LOCKED": "disabled",
                   "ARCHIVED": "disabled", "LIMIT_EXCEEDED": "disabled", "DELETED": "draft", "PENDING_DELETION": "draft"}
SAMPLE = {"Name": "Ravi", "Date": "28 Dec", "Time": "10:30 am", "Amount": "₹1,500"}  # the template screen's samples


def gaps(body):
    """How many fill-ins a body has; 400 unless they are {{1}}..{{n}} without holes."""
    found = sorted({int(n) for n in re.findall(r"\{\{(\d+)\}\}", body)})
    if found != list(range(1, len(found) + 1)):
        raise ValidationError({"body": "Number the fill-ins {{1}}, {{2}}… in order, without gaps."})
    return len(found)


def submit_template(t):
    """Send a template to Meta for review (a connected number only; otherwise it just waits as pending)."""
    creds = live(t.channel_account)
    if not creds:
        return t
    n = gaps(t.body)
    if len(t.body) > 1024:
        raise ValidationError({"body": "WhatsApp allows 1,024 letters."})
    if t.category not in ("marketing", "utility"):
        raise ValidationError({"category": "marketing or utility"})
    labels = [*t.variables, *[""] * n][:n]
    business = Tenant.objects.filter(id=t.tenant_id).values_list("name", flat=True).first()
    examples = [business if lab == "Business name" else SAMPLE.get(lab) or lab or f"sample {i + 1}" for i, lab in enumerate(labels)]
    try:
        r = wa.create_template(t.channel_account.settings.get("waba_id", ""), creds[1], name=wa.meta_name(t.name),
                               language=t.language, category=t.category, body=t.body, examples=examples)
    except wa.WhatsAppError as e:
        raise ValidationError({"meta": str(e)}) from None
    t.external_id, t.rejection_reason = str(r.get("id", "")), ""
    t.provider_status = TEMPLATE_STATUS.get(str(r.get("status", "")).upper(), "pending")
    t.save(update_fields=["external_id", "provider_status", "rejection_reason", "updated_at"])
    return t


def sync_templates(account):
    """Read every template of a connected number's account from Meta: update ours, add the ones made in WhatsApp
    Manager. ponytail: imports body-only positional templates; header or named fill-ins are skipped (we only send body values)."""
    creds = live(account)
    if not creds:
        return {"updated": 0, "added": 0}
    try:
        remote = wa.list_templates(account.settings.get("waba_id", ""), creds[1])
    except wa.WhatsAppError as e:
        raise ValidationError({"meta": str(e)}) from None
    local, out = list(Template.objects.filter(channel_account=account)), {"updated": 0, "added": 0}
    for r in remote:
        status = TEMPLATE_STATUS.get(str(r.get("status", "")).upper())
        t = next((x for x in local if x.external_id and x.external_id == str(r.get("id"))), None) or next(
            (x for x in local if wa.meta_name(x.name) == r.get("name") and x.language == r.get("language")), None)
        if t:
            t.external_id, t.provider_status = str(r.get("id", "")), status or t.provider_status
            t.save(update_fields=["external_id", "provider_status", "updated_at"])
            out["updated"] += 1
            continue
        parts = {str(c.get("type", "")).upper(): c for c in r.get("components") or []}
        body = (parts.get("BODY") or {}).get("text", "")
        if not body or "{{" in (parts.get("HEADER") or {}).get("text", "") or re.search(r"\{\{[^0-9}]", body):
            continue
        try:
            n = gaps(body)
        except ValidationError:
            continue
        Template.objects.create(tenant_id=account.tenant_id, channel_account=account, name=r.get("name", "")[:100],
                                language=str(r.get("language", "en"))[:10], category=str(r.get("category", "")).lower()[:40],
                                body=body, variables=[f"Fill-in {i + 1}" for i in range(n)], provider_status=status or "pending",
                                external_id=str(r.get("id", "")))
        out["added"] += 1
    return out


# --- Bulk messages on a connected number: one queued template message per opted-in contact; the outbox job sends them.

def check_campaign(campaign):
    t = campaign.template
    if not t or t.channel_account_id != campaign.channel_account_id:
        raise ValidationError({"template": "Pick an approved template of this WhatsApp number."})
    if t.provider_status != "approved":
        raise ValidationError({"template": "Meta has not approved this template yet."})
    n = gaps(t.body)
    if len([v for v in campaign.variables if str(v).strip()]) < n:
        raise ValidationError({"variables": f"Fill in all {n} gaps of the template."})
    return n


def start_campaign(campaign, contact_ids=None, user_id=None):
    n = check_campaign(campaign)
    ids, yes, opted_out = audience("whatsapp", campaign.segment.filter if campaign.segment else None, contact_ids)
    for contact in Contact.objects.filter(id__in=yes):  # ponytail: one row at a time; bulk inserts past ~10k contacts
        conversation, _ = Conversation.objects.get_or_create(tenant_id=campaign.tenant_id, channel_account=campaign.channel_account, contact=contact)
        message = send_message(conversation, template=campaign.template, params=fill(campaign.variables[:n], contact), user_id=user_id, now=False)
        CampaignRecipient.objects.get_or_create(tenant_id=campaign.tenant_id, campaign=campaign, contact=contact, defaults={"message": message})
    campaign.status = "sending" if yes else "done"
    campaign.counts = {"recipients": len(yes), "skipped_no_consent": len(ids) - len(yes), "opted_out": opted_out}
    campaign.save(update_fields=["status", "counts", "updated_at"])
    return campaign


# --- Review requests (docs/DECISIONS.md, "Google: run Ads and Business Profile from RaaS").
REVIEW_ASK = "Namaste {name}, thank you for visiting {business}. Could you share how it went on Google? {link}"


def review_link(g):
    """Google's "write a review" link of the picked profile: read from Google once, then kept in its settings."""
    if not g.settings.get("review_uri") and (s := gbp_session()):
        g.settings = {**g.settings, "review_uri": gc.gbp_location(*s, "metadata").get("metadata", {}).get("newReviewUri", "")}
        g.save(update_fields=["settings"])
    return g.settings.get("review_uri", "")


def ask_for_review(contact, *, user_id=None):
    """Queue Google's review link to the contact on WhatsApp (queued like every WhatsApp message until WhatsApp is wired).
    ValidationError says why it cannot go; GoogleApiError if Google could not give the link."""
    if Tenant.objects.filter(id=contact.tenant_id, industry="clinic").exists():
        raise ValidationError("Clinics do not ask for reviews (NMC rules).")
    if not contact.phone:
        raise ValidationError(f"{contact.name or 'This contact'} has no phone number.")
    if contact.id not in audience("whatsapp", contact_ids=[contact.id])[1]:
        raise ValidationError(f"{contact.name or contact.phone} has not agreed to WhatsApp messages.")
    wa = ChannelAccount.objects.filter(channel="whatsapp", status="active").first()
    g = ChannelAccount.objects.filter(channel="google_business", status="active").first()
    if not (wa and g):
        raise ValidationError("Connect WhatsApp and your Google Business Profile first.")
    if not (link := review_link(g)):
        raise ValidationError("Google gave no review link for this profile yet. Check that the profile is verified.")
    conversation, _ = Conversation.objects.get_or_create(tenant_id=contact.tenant_id, channel_account=wa, contact=contact)
    message = send_message(conversation, body=REVIEW_ASK.format(name=contact.name or "", business=g.display_name, link=link), user_id=user_id)
    record(tenant_id=contact.tenant_id, module="marketing", type="review_requested", contact=contact, actor_user_id=user_id,
           payload={"message_id": str(message.id), "auto": user_id is None})
    return message


# --- Audiences. A segment filter: {lifecycle_stage?: [..], source?: [channel, ..], tags?: [..], language?: "hi"}.
SEGMENT_KEYS = {"lifecycle_stage": list, "source": list, "tags": list, "language": str}


def check_segment_filter(f):
    """400 unless the filter has only known keys of the right shape; returns it without empty keys."""
    if not isinstance(f, dict) or set(f) - set(SEGMENT_KEYS):
        raise ValidationError(f"Keys: {', '.join(SEGMENT_KEYS)}")
    for k, v in f.items():
        if not isinstance(v, SEGMENT_KEYS[k]) or (isinstance(v, list) and not all(isinstance(x, str) for x in v)):
            raise ValidationError({k: "A list of words" if SEGMENT_KEYS[k] is list else "A word"})
    return {k: v for k, v in f.items() if v}


def audience(channel, segment_filter=None, contact_ids=None):
    """Who a campaign on `channel` reaches: (matching contact ids, those whose latest consent on it is opted_in, opted out).
    ponytail: source is matched in Python (source_channel); a column for it when tenants have 100k contacts."""
    f = segment_filter or {}
    qs = Contact.objects.filter(archived_at__isnull=True, is_vendor=False)
    if contact_ids:
        qs = qs.filter(id__in=contact_ids)
    if f.get("lifecycle_stage"):
        qs = qs.filter(lifecycle_stage__in=f["lifecycle_stage"])
    if f.get("language"):
        qs = qs.filter(language=f["language"])
    if f.get("tags"):
        qs = qs.filter(reduce(or_, (Q(tags__contains=[t]) for t in f["tags"])))
    ids = [i for i, src in qs.values_list("id", "source") if not f.get("source") or source_channel(src) in f["source"]]
    latest = {}
    for contact_id, status in Consent.objects.filter(channel=channel).order_by("contact_id", "-captured_at").values_list("contact_id", "status"):
        latest.setdefault(contact_id, status)
    yes = [i for i in ids if latest.get(i) == "opted_in"]
    return ids, yes, sum(1 for i in ids if latest.get(i) == "opted_out")
