from core.contacts import source_channel
from core.events import on
from core.notify import admins, notify

from .models import Deal, Pipeline, Quote, Stage
from .services import create_lead, mark_sent, move_stage


def _has_open_deal(contact):
    return Deal.objects.filter(contact=contact, stage__kind__in=Stage.OPEN_KINDS).exists()


@on("marketing.inbound_message")
def lead_from_inbound(event):
    """A new conversation becomes a lead, unless the contact already has an open deal."""
    contact = event.contact
    if contact and not _has_open_deal(contact):
        channel = event.payload.get("channel", "unknown")
        create_lead(contact, source=f"marketing:{channel}", title=f"{contact.name} ({channel})")


@on("sites.form_submitted")
def lead_from_form(event):
    """A website form opens a lead in the form's pipeline and stage, unless the contact already has an open deal."""
    contact, p = event.contact, event.payload
    if not contact or _has_open_deal(contact):
        return
    pipeline = Pipeline.objects.filter(id=p["pipeline_id"], stages__isnull=False).first() if p.get("pipeline_id") else None
    deal = create_lead(contact, source=f"site:{p['slug']}", title=p.get("deal_title") or f"{contact.name} ({p['page']})",
                       pipeline=pipeline, custom=p.get("deal_custom"))
    if p.get("stage_key") and Stage.objects.filter(pipeline_id=deal.pipeline_id, key=p["stage_key"]).exists():
        move_stage(deal, p["stage_key"])


@on("booking.booked")
def lead_from_booking_page(event):
    """Someone new books on a public booking page: a lead. Known customers rebooking are not."""
    p = event.payload
    if p.get("source") == "booking_page" and p.get("new_contact"):
        create_lead(event.contact, source=f"site:{p['slug']}", title=f"{event.contact.name} ({p['service_name']})")


@on("events.lead_captured")
def lead_from_business_event(event):
    if not _has_open_deal(event.contact):
        create_lead(event.contact, source=f"events:{event.payload['listing_id']}", actor_user_id=event.actor_user_id,
                    title=f"{event.contact.name} ({event.payload['listing']})")


@on("marketplace.response_sent")
def deal_for_marketplace_response(event):
    """Seller side: every requirement answered is its own deal with the buyer."""
    p = event.payload
    create_lead(event.contact, source=f"marketplace:{p['requirement_id']}", title=p["title"], value_paise=p.get("price_paise") or 0,
                actor_user_id=event.actor_user_id)


@on("core.approval_decided")
def quote_discount_decided(event):
    """An approved discount sends the quote. Rejected: it stays draft for the requester to change."""
    p = event.payload
    if p.get("ref_type") == "crm.quote" and p.get("status") == "approved":
        quote = Quote.objects.filter(id=p["ref_id"], status="draft").first()
        if quote:
            mark_sent(quote, actor_user_id=event.actor_user_id)


@on("crm.lead_created")
def tell_about_new_lead(event):
    """The deal's owner hears of a new lead, or owners and admins while nobody has it. Never whoever added it."""
    deal = Deal.objects.filter(id=event.payload.get("deal_id")).first()
    if deal:
        people = [deal.owner_user_id] if deal.owner_user_id else admins(deal.tenant_id)
        notify(deal.tenant_id, [u for u in people if u != event.actor_user_id], kind="crm.lead", title=f"New lead: {deal.title}"[:200],
               body=f"From {source_channel(deal.source)}", ref_type="crm.deal", ref_id=deal.id, event=event)
