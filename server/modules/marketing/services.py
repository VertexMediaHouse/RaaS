from django.db.models import F
from django.utils import timezone

from core.events import record
from core.contacts import find_or_create_contact, normalize_phone

from .models import Conversation, Message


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
    record(
        tenant_id=account.tenant_id, module="marketing", type="inbound_message", contact=contact,
        payload={"channel": account.channel, "conversation_id": str(conversation.id), "message_id": str(message.id), "preview": text[:120]},
    )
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
