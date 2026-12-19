"""Demo data for local dev: `python manage.py seed_demo [--reset]`. Safe to re-run.

Spreads three weeks of WhatsApp leads over time so dashboards have a shape.
"""

import datetime
import uuid

from django.core.management.base import BaseCommand
from django.utils import timezone

from core.models import Contact, Membership, Result, Tenant, TimelineEvent
from core.tenancy import tenant_context
from core.views import DEMO_USER_ID
from modules.crm.models import Deal
from modules.crm.services import move_stage
from modules.marketing.models import (AdCampaign, AdMetric, Agent, Call, Campaign, ChannelAccount, Conversation, Message, Post,
                                      Review, Sequence, SequenceStep)
from modules.marketing.services import ingest_inbound, send_message
from modules.sites.models import Form, Page

DEMO_TENANT_ID = uuid.UUID("00000000-0000-4000-8000-0000000000d1")

# (days ago, name, phone, messages from the customer, our reply or None, final stage, deal value in rupees)
STORIES = [
    (20, "Meena Iyer", "9845012345", ["Can someone call me about bulk tiles?", "Need 1,200 sq ft vitrified, 2x2"], "Sharing the catalogue now. Site visit Thursday?", "won", 184000),
    (18, "Harish Gowda", "9886001122", ["Rate for 8mm TMT, 2 tonnes?"], "₹61,500 per tonne delivered, valid this week.", "won", 123000),
    (16, "Farah Khan", "9900123456", ["Do you deliver to Hebbal?"], "Yes, free above ₹25,000.", "lost", 0),
    (14, "Ravi Kumar", "9812345678", ["Hi, price for 50 bags of cement delivered to Whitefield?", "Also need 20 bags of sand"], "₹420 per bag delivered. Sand at ₹55 per bag.", "qualified", 22100),
    (12, "Deepa Nair", "9741200034", ["Looking for waterproofing for a terrace, 900 sq ft"], "We can quote after a quick photo of the terrace.", "qualified", 58000),
    (10, "Arjun Reddy", "9008877665", ["Price list please"], None, "contacted", 0),
    (9, "Kavya Shetty", "9611223344", ["Need plywood 18mm, 40 sheets", "Marine grade"], "Marine 18mm at ₹3,150 per sheet.", "won", 126000),
    (7, "Priya Sharma", "9900011223", ["Do you have TMT bars 12mm in stock?"], "In stock. How many tonnes?", "contacted", 0),
    (5, "Imran Sheikh", "9535012233", ["Want to open a dealer account"], "Happy to. Please share your GSTIN.", "qualified", 0),
    (3, "Anil Traders", "08045671234", ["Need a GST invoice for last order please"], None, "new", 0),
    (2, "Lakshmi Rao", "9740098765", ["Granite for kitchen counter, 22 ft"], None, "new", 0),
    (1, "Suresh Patel", "9898989898", ["Interested in your monsoon offer"], None, "new", 0),
    (0, "Neha Joshi", "9820012345", ["Hi! Are you open on Sunday?"], None, "new", 0),
]
PATH = {"contacted": ["contacted"], "qualified": ["contacted", "qualified"], "won": ["contacted", "qualified", "won"], "lost": ["contacted", "lost"]}


class Command(BaseCommand):
    help = "Create the Demo Traders tenant, the dev demo user and three weeks of sample WhatsApp leads."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete the demo tenant first")

    def handle(self, *args, reset=False, **options):
        with tenant_context(DEMO_TENANT_ID, DEMO_USER_ID):
            if reset:
                Result.objects.all().delete()  # Result.source_event is RESTRICT, so results go first
                Tenant.objects.filter(id=DEMO_TENANT_ID).delete()
            if Tenant.objects.filter(id=DEMO_TENANT_ID).exists():
                self.stdout.write("Demo tenant already exists. Use --reset to rebuild it.")
                return
            tenant = Tenant.objects.create(id=DEMO_TENANT_ID, name="Demo Traders", gstin="29ABCDE1234F1Z5", state_code="29")
            Membership.objects.create(tenant=tenant, user_id=DEMO_USER_ID, role="owner")
            account = ChannelAccount.objects.create(
                tenant=tenant, channel="whatsapp", external_id="demo-whatsapp", display_name="Demo Traders", display_phone="+91 80 4000 0000"
            )
            now = timezone.now()
            for i, (days_ago, name, phone, texts, reply, stage, rupees) in enumerate(STORIES):
                start = now - datetime.timedelta(days=days_ago, hours=(i * 5) % 9, minutes=i * 7)
                for n, text in enumerate(texts):
                    ingest_inbound(account, from_phone=phone, text=text, external_id=f"demo-{i}-{n}", profile_name=name)
                contact = Contact.objects.get(identities__value__endswith=phone[-10:])
                conv = Conversation.objects.get(contact=contact)
                if reply:
                    send_message(conv, body=reply, user_id=DEMO_USER_ID)
                    Conversation.objects.filter(id=conv.id).update(unread_count=0)
                deal = Deal.objects.get(contact=contact)
                deal.value_paise = rupees * 100
                deal.save()
                for s in PATH.get(stage, []):
                    move_stage(deal, s, actor_user_id=DEMO_USER_ID)
                self._backdate(contact, conv, deal, start, stage, reply)
            self._marketing(tenant, account, now)
        self.stdout.write(self.style.SUCCESS("Seeded Demo Traders."))

    @staticmethod
    def _marketing(tenant, whatsapp, now):
        """What the marketing screens show: a bulk message waiting, email sequences, a week of posts, calls, reviews, ads."""
        t = {"tenant": tenant}
        page = Page.objects.create(**t, slug="demo-traders", kind="landing", title="Home", published=True)
        Form.objects.create(**t, page=page, fields=[
            {"key": "name", "label": "Name", "type": "text", "required": True, "maps_to": "contact.name"},
            {"key": "phone", "label": "Phone (WhatsApp)", "type": "phone", "required": True, "maps_to": "contact.phone"},
            {"key": "need", "label": "What do you need?", "type": "text", "maps_to": "deal.title"},
            {"key": "city", "label": "City", "type": "text", "maps_to": ""},
        ])
        mail = ChannelAccount.objects.create(**t, channel="email", external_id="demo-mail", display_name="sales@demotraders.in")
        gbp = ChannelAccount.objects.create(**t, channel="google_business", external_id="demo-gbp", display_name="Demo Traders")
        ads = ChannelAccount.objects.create(**t, channel="google_ads", external_id="demo-ads", display_name="Google Ads")
        Campaign.objects.create(**t, kind="broadcast", name="Monsoon offer · 10% off waterproofing", channel_account=whatsapp,
                                body="Monsoon offer: 10% off waterproofing till 31 Dec.", status="draft",
                                scheduled_at=now + datetime.timedelta(days=2))
        for name, trigger, steps in [
            ("New enquiry follow-up", "crm.lead_created", ["Thanks for your enquiry + catalogue", "Bulk price list", "Should I close your enquiry?"]),
            ("Quote follow-up", "crm.quote_sent", ["Your quote, in case you missed it", "Any questions on the quote?"]),
        ]:
            seq = Sequence.objects.create(**t, name=name, trigger=trigger)
            for n, subject in enumerate(steps, 1):
                SequenceStep.objects.create(**t, sequence=seq, position=n, delay_minutes=(n - 1) * 2 * 1440, channel_account=mail,
                                            subject=subject, body=subject)
        monday = timezone.localtime(now).replace(hour=19, minute=0, second=0, microsecond=0)
        monday -= datetime.timedelta(days=monday.weekday())
        for day, body, status in [(0, "3 ways to stop terrace leaks", "published"), (1, "Customer story: Meena's new floor", "published"),
                                  (2, "How we deliver 2 tonnes of TMT in a day", "scheduled"), (4, "Monsoon offer countdown", "draft"),
                                  (5, "New: marine plywood 18mm", "draft")]:
            Post.objects.create(**t, body=body, scheduled_at=monday + datetime.timedelta(days=day), status=status, ai_generated=True)
        agent = Agent.objects.create(**t, kind="voice", name="Demo Sales", language="hi", tone="warm",
                                     instructions="Call new leads within 5 minutes. Book a site visit.")
        contacts = list(Contact.objects.order_by("created_at"))
        for n, (direction, status, secs, outcome) in enumerate([("out", "completed", 161, "meeting_booked"), ("out", "completed", 72, "call_back"),
                                                               ("in", "completed", 185, "new_lead"), ("out", "missed", 0, "no_answer")]):
            Call.objects.create(**t, agent=agent, contact=contacts[n], direction=direction, status=status, duration_s=secs, outcome=outcome,
                                started_at=now - datetime.timedelta(hours=n + 1),
                                summary="Needs 1,200 sq ft tiles. Site visit Thursday 4 PM." if outcome == "meeting_booked" else "")
        for n, (rating, author, body, reply) in enumerate([(5, "Manoj P.", "Fast delivery, fair rates.", "Thank you, Manoj!"),
                                                          (4, "Sneha R.", "Good stock, parking is hard.", ""),
                                                          (5, "Ravi K.", "Cement delivered same day.", "")]):
            Review.objects.create(**t, channel_account=gbp, external_id=f"demo-review-{n}", rating=rating, author_name=author, body=body,
                                  posted_at=now - datetime.timedelta(days=n * 3), reply_body=reply, replied_at=now if reply else None)
        camp = AdCampaign.objects.create(**t, channel_account=ads, external_id="demo-ad-1", name="Cement near me", status="ENABLED",
                                         daily_budget_paise=50000)
        for d in range(20):
            AdMetric.objects.create(**t, ad_campaign=camp, day=timezone.localdate() - datetime.timedelta(days=d), impressions=900 + d * 13,
                                    clicks=30 + d % 7, spend_paise=42000 + (d % 5) * 1500, conversions=d % 3)

    @staticmethod
    def _backdate(contact, conv, deal, start, stage, reply):
        """Move one story's rows from 'now' to its place in the past, keeping their order."""
        step = datetime.timedelta(minutes=9)
        for n, m in enumerate(Message.objects.filter(conversation=conv).order_by("created_at")):
            Message.objects.filter(id=m.id).update(created_at=start + step * n)
        last = start + step * (Message.objects.filter(conversation=conv).count() - 1)
        for n, e in enumerate(TimelineEvent.objects.filter(contact=contact).order_by("occurred_at")):
            # Stage moves happen over the following days, not minutes.
            at = start + step * n if e.type != "deal_stage_changed" else start + datetime.timedelta(days=1 + n % 3, hours=n)
            at = min(at, timezone.now())
            TimelineEvent.objects.filter(id=e.id).update(occurred_at=at)
            Result.objects.filter(source_event_id=e.id).update(occurred_at=at)
        Contact.objects.filter(id=contact.id).update(created_at=start)
        Conversation.objects.filter(id=conv.id).update(created_at=start, last_message_at=last)
        moved = last if stage == "new" else min(last + datetime.timedelta(days=2), timezone.now())
        Deal.objects.filter(id=deal.id).update(created_at=start, updated_at=moved)
        if stage in ("qualified", "won") and deal.qualified_at:
            first_q = TimelineEvent.objects.filter(contact=contact, type="deal_stage_changed", payload__to__in=["qualified", "won"]).order_by("occurred_at").first()
            Deal.objects.filter(id=deal.id).update(qualified_at=first_q.occurred_at)
