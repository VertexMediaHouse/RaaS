from functools import reduce
from operator import or_

from django.db.models import F, Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core.events import record
from core.contacts import find_or_create_contact, normalize_phone, source_channel
from core.models import Contact, Tenant

from core.notify import admins, notify

from . import google_client as gc
from .google_views import gbp_session
from .models import Agent, ChannelAccount, Consent, Conversation, Message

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


def ingest_inbound(account, *, from_phone, text, external_id=None, profile_name=""):
    """One inbound message: dedupe, contact, conversation, message, timeline event. Returns the Message or None."""
    if external_id and Message.objects.filter(external_id=external_id).exists():
        return None
    phone = normalize_phone(from_phone)
    if not phone:
        raise ValueError(f"not a phone number: {from_phone!r}")
    contact, _ = find_or_create_contact(account.tenant_id, phone=phone, name=profile_name, source=f"marketing:{account.channel}")
    now = timezone.now()
    conversation, _ = Conversation.objects.get_or_create(
        tenant_id=account.tenant_id, channel_account=account, contact=contact
    )
    Conversation.objects.filter(id=conversation.id).update(
        status=Conversation.Status.OPEN, last_message_at=now, last_preview=text[:120], unread_count=F("unread_count") + 1
    )
    message = Message.objects.create(
        tenant_id=account.tenant_id, conversation=conversation, direction="in", body=text,
        external_id=external_id, status="received",
    )
    event = record(
        tenant_id=account.tenant_id, module="marketing", type="inbound_message", contact=contact,
        payload={"channel": account.channel, "conversation_id": str(conversation.id), "message_id": str(message.id), "preview": text[:120]},
    )
    agent = Agent.objects.filter(kind="chat", channel_account=account).first()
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


def send_message(conversation, *, body, user_id):
    """Store an outbound reply. ponytail: no provider adapter yet, so it stays 'queued' until WhatsApp is verified and wired."""
    message = Message.objects.create(
        tenant_id=conversation.tenant_id, conversation=conversation, direction="out", body=body,
        status="queued", sent_by_user_id=user_id,
    )
    Conversation.objects.filter(id=conversation.id).update(last_message_at=message.created_at, last_preview=body[:120])
    record(
        tenant_id=conversation.tenant_id, module="marketing", type="outbound_message", contact=conversation.contact,
        payload={"channel": conversation.channel_account.channel, "conversation_id": str(conversation.id), "message_id": str(message.id)},
        actor_user_id=user_id,
    )
    return message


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
