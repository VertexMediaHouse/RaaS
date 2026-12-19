"""Buyer and seller sides. RLS decides who reads a row (migration 0002); each side keeps the other as its own contact, so
nothing but the marketplace rows is shared. Work in the other business runs inside its own tenant context."""

from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from core.events import record
from core.models import Contact, TimelineEvent
from core.notify import admins, notify
from core.tenancy import tenant_context

from .models import Message, Profile, Requirement, Response

MOVES = {"shortlisted": ("sent",), "accepted": ("sent", "shortlisted"), "declined": ("sent", "shortlisted")}


def need_profile(tenant_id):
    """The other side has to know who they deal with."""
    profile = Profile.objects.filter(tenant_id=tenant_id).first()
    if not profile:
        raise ValidationError("Fill in your marketplace profile first")
    return profile


def _party(tenant_id, profile, **fields):
    """The other business as a contact of this one (the current tenant context)."""
    source = f"marketplace:{profile.tenant_id}"
    contact = Contact.objects.filter(tenant_id=tenant_id, source=source).first() or Contact.objects.create(
        tenant_id=tenant_id, source=source, name=profile.display_name, kind="organisation", **fields)
    if fields.get("is_vendor") and not contact.is_vendor:
        contact.is_vendor = True
        contact.save(update_fields=["is_vendor", "updated_at"])
    return contact


def respond(tenant_id, requirement, *, message, price_paise=None, user_id=None):
    seller = need_profile(tenant_id)
    if requirement.tenant_id == tenant_id:
        raise ValidationError({"requirement": "This is your own requirement"})
    if requirement.status != "open" or (requirement.closes_on and requirement.closes_on < timezone.localdate()):
        raise ValidationError({"requirement": "Closed"})
    if Response.objects.filter(requirement=requirement, tenant_id=tenant_id).exists():
        raise ValidationError({"requirement": "You have already responded"})
    buyer = Profile.objects.get(tenant_id=requirement.tenant_id)
    resp = Response.objects.create(tenant_id=tenant_id, requirement=requirement, message=message, price_paise=price_paise)
    payload = {"requirement_id": str(requirement.id), "response_id": str(resp.id), "title": requirement.title, "price_paise": price_paise}
    record(tenant_id=tenant_id, module="marketplace", type="response_sent", contact=_party(tenant_id, buyer), actor_user_id=user_id,
           payload={**payload, "buyer_tenant_id": str(requirement.tenant_id)})
    with tenant_context(requirement.tenant_id):
        event = record(tenant_id=requirement.tenant_id, module="marketplace", type="response_received", payload=payload,
                       contact=_party(requirement.tenant_id, seller, is_vendor=True))
        notify(requirement.tenant_id, [requirement.posted_by, *admins(requirement.tenant_id)], kind="marketplace_response",
               title=f"{seller.display_name} responded: {requirement.title}"[:200], ref_type="marketplace.response", ref_id=resp.id,
               event=event)
    return resp


def decide(resp, status, *, tenant_id, user_id=None):
    """Buyer only. Accepting does not close the requirement: the buyer marks it fulfilled (several sellers may be accepted)."""
    requirement = Requirement.objects.filter(id=resp.requirement_id, tenant_id=tenant_id).first()
    if not requirement:
        raise PermissionDenied("Only the buyer decides on a response")
    resp = Response.objects.select_for_update().get(id=resp.id)
    if resp.status not in MOVES[status]:
        raise ValidationError(f"Response is {resp.status}")
    resp.status = status
    resp.save(update_fields=["status", "updated_at"])
    payload = {"requirement_id": str(requirement.id), "response_id": str(resp.id), "title": requirement.title}
    seller, buyer = Profile.objects.get(tenant_id=resp.tenant_id), Profile.objects.get(tenant_id=tenant_id)
    record(tenant_id=tenant_id, module="marketplace", type=f"response_{status}", contact=_party(tenant_id, seller, is_vendor=True),
           actor_user_id=user_id, payload=payload)
    with tenant_context(resp.tenant_id):
        event = record(tenant_id=resp.tenant_id, module="marketplace", type=f"own_response_{status}",
                       contact=_party(resp.tenant_id, buyer), payload=payload)
        notify(resp.tenant_id, admins(resp.tenant_id), kind="marketplace_response", title=f"{requirement.title[:180]}: {status}",
               ref_type="marketplace.response", ref_id=resp.id, event=event)
    return resp


def send_message(tenant_id, resp, *, body, user_id):
    msg = Message.objects.create(tenant_id=tenant_id, response=resp, sender_user_id=user_id, body=body)
    sender, to_seller = Profile.objects.get(tenant_id=tenant_id), resp.tenant_id != tenant_id
    if to_seller:
        other = resp.tenant_id
    else:  # RLS hides a closed requirement from the seller; the event written when responding remembers the buyer
        other = TimelineEvent.objects.get(tenant_id=tenant_id, module="marketplace", type="response_sent",
                                          payload__response_id=str(resp.id)).payload["buyer_tenant_id"]
    with tenant_context(other):
        people = admins(other) if to_seller else [Requirement.objects.get(id=resp.requirement_id).posted_by, *admins(other)]
        notify(other, people, kind="marketplace_message", title=f"Message from {sender.display_name}"[:200],
               ref_type="marketplace.response", ref_id=resp.id)
    return msg
