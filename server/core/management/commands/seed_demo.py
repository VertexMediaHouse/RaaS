"""Demo data for local dev: `python manage.py seed_demo [--reset]`. Safe to re-run.

Spreads three weeks of WhatsApp leads over time so dashboards have a shape.
"""

import datetime
import uuid
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import connection
from django.db.models import Q
from django.utils import timezone

from core.contacts import find_or_create_contact, normalize_phone
from core.events import record
from core.models import Address, ApprovalRule, AuditLog, Contact, Item, Membership, Result, Role, Tenant, TimelineEvent
from core.tenancy import tenant_context
from core.views import DEMO_USER_ID
from modules.accounting.models import Document, JournalEntry, Settings
from modules.accounting.services import account, ensure_chart, post_document, post_entry, receive_or_pay
from modules.accounting.services import save_lines as save_document_lines
from modules.booking import services as booking
from modules.booking.models import Attendee, Resource, Service as BookingService, Session
from modules.crm import services as crm
from modules.crm.models import Deal, Quote
from modules.crm.services import move_stage
from modules.events.models import Listing, Registration
from modules.marketplace import services as market
from modules.marketplace.models import Message as MarketMessage, Profile, Requirement, Response as MarketResponse
from modules.hrms.models import Attendance, Department, Employee, Holiday, Kpi, KpiTarget, LeaveType
from modules.hrms.services import request_leave, settle_leave
from modules.inventory.models import ItemSetting, PurchaseOrder, PurchaseOrderLine, Warehouse
from modules.inventory.services import move, new_po_number, po_totals, receive_po, send_po
from modules.sales import services as sales
from modules.sales.models import Order
from modules.marketing.models import (AdCampaign, AdMetric, Agent, Call, Campaign, ChannelAccount, Conversation, Message, Post,
                                      Review, Sequence, SequenceStep)
from modules.marketing.services import ingest_inbound, send_message
from modules.sites.models import Form, Page
from modules.tasks.models import Task

DEMO_TENANT_ID = uuid.UUID("00000000-0000-4000-8000-0000000000d1")

# (days ago, name, phone, messages from the customer, our reply or None, final stage, deal value in rupees)
STORIES = [
    (20, "Meena Iyer", "9845012345", ["Can someone call me about bulk tiles?", "Need 1,200 sq ft vitrified, 2x2"], "Sharing the catalogue now. Site visit Thursday?", "won", 184000),
    (18, "Harish Gowda", "9886001122", ["Rate for 8mm TMT, 2 tonnes?"], "₹61,500 per tonne delivered, valid this week.", "won", 123000),
    (16, "Farah Khan", "9900123456", ["Do you deliver to Hebbal?"], "Yes, free above ₹25,000.", "lost", 35000),
    (14, "Ravi Kumar", "9812345678", ["Hi, price for 50 bags of cement delivered to Whitefield?", "Also need 20 bags of sand"], "₹420 per bag delivered. Sand at ₹55 per bag.", "qualified", 22100),
    (12, "Deepa Nair", "9741200034", ["Looking for waterproofing for a terrace, 900 sq ft"], "We can quote after a quick photo of the terrace.", "qualified", 58000),
    (10, "Arjun Reddy", "9008877665", ["Price list please"], None, "contacted", 42000),
    (9, "Kavya Shetty", "9611223344", ["Need plywood 18mm, 40 sheets", "Marine grade"], "Marine 18mm at ₹3,150 per sheet.", "won", 126000),
    (7, "Priya Sharma", "9900011223", ["Do you have TMT bars 12mm in stock?"], "In stock. How many tonnes?", "contacted", 184500),
    (5, "Imran Sheikh", "9535012233", ["Want to open a dealer account"], "Happy to. Please share your GSTIN.", "qualified", 90000),
    (3, "Anil Traders", "08045671234", ["Need a GST invoice for last order please"], None, "new", 0),
    (2, "Lakshmi Rao", "9740098765", ["Granite for kitchen counter, 22 ft"], None, "new", 66000),
    (1, "Suresh Patel", "9898989898", ["Interested in your monsoon offer"], None, "new", 48000),
    (0, "Neha Joshi", "9820012345", ["Hi! Are you open on Sunday?"], None, "new", 0),
]
SELLERS = [  # (user id, name): the owner and two sales people
    (DEMO_USER_ID, "Arvind Rao"),
    (uuid.UUID("00000000-0000-4000-8000-0000000000a1"), "Divya Menon"),
    (uuid.UUID("00000000-0000-4000-8000-0000000000a2"), "Karthik S"),
]
# (key, name, unit, HSN, GST %, sale ₹, buy ₹, opening stock, reorder level)
ITEMS = [
    ("cement", "OPC 53 cement, 50 kg bag", "bag", "2523", 18, 420, 365, 380, 200),
    ("tmt8", "TMT bar 8 mm", "tonne", "7214", 18, 61500, 56000, 3.5, 5),
    ("tiles", "Vitrified tile 2x2 ft", "sq ft", "6907", 18, 153, 118, 3600, 1000),
    ("ply18", "Marine plywood 18 mm", "sheet", "4412", 18, 3150, 2600, 58, 40),
    ("wp", "Waterproofing coat, 20 kg", "bucket", "3824", 18, 4800, 3900, 22, 10),
    ("sand", "M-sand, 50 kg bag", "bag", "2505", 5, 55, 38, 900, 300),
]
# Leads that came from somewhere other than WhatsApp (they chatted after), and how warm the open ones are.
# Event listings: (key, days from today, title, industry, city, venue, fee in rupees). Organisers left blank: demo data.
EVENTS = [
    ("expo", -38, "Bengaluru Build Expo", "Construction", "Bengaluru", "BIEC, Tumakuru Road", 0),
    ("hardware", 12, "Hardware and Tools Fair", "Hardware", "Bengaluru", "Palace Grounds", 500),
    ("gst", 19, "GST for Traders Workshop", "Workshop", "Bengaluru", "Town Hall", 0),
    ("mysuru", 26, "Mysuru Home Builders Meet", "Construction", "Mysuru", "Kalamandira", 0),
    ("hubballi", 40, "North Karnataka Building Materials Show", "Construction", "Hubballi", "Gokul Road grounds", 300),
    ("interiors", 54, "Interiors and Furnishing Expo", "Interiors", "Chennai", "Chennai Trade Centre", 750),
]
# Cards scanned at the expo: (name, phone, final stage, deal value in rupees).
EXPO_LEADS = [("Suresh Patil", "9845300001", "won", 86000), ("Anita Desai", "9845300002", "won", 142000),
              ("Girish Hegde", "9845300003", "qualified", 60000), ("Farah Khan", "9845300004", "contacted", 0),
              ("Naveen Kumar", "9845300005", "lost", 0), ("Rekha Murthy", "9845300006", "", 0)]
# Other businesses on the requirement board: (name, city, industries, GST checked). Tenants ...d2 to ...d6.
BUYERS = [("Greenline Builders", "Bengaluru", ["Construction"], True), ("Shree Sai Interiors", "Mysuru", ["Interiors"], False),
          ("Kaveri Logistics", "Bengaluru", ["Transport"], True), ("Nandi Packaging", "Bengaluru", ["Packaging"], True),
          ("Om Corrugators", "Hosur", ["Packaging"], False)]
BUYER_IDS = [uuid.UUID(f"00000000-0000-4000-8000-0000000000d{n}") for n in range(2, 2 + len(BUYERS))]
# Requirements: (buyer, hours ago, title, category, city, quantity, days left). Not a BUYERS name: Demo Traders posts it.
POSTS = [("Greenline Builders", 2, "TMT bars 12 mm for a G+3 site", "Building material", "Bengaluru", "6 tonnes", 12),
         ("Greenline Builders", 30, "OPC 53 grade cement", "Building material", "Bengaluru", "400 bags", 9),
         ("Shree Sai Interiors", 5, "Plywood 18 mm BWP", "Building material", "Mysuru", "80 sheets", 14),
         ("Kaveri Logistics", 52, "Housekeeping uniforms for drivers", "Textiles", "Bengaluru", "40 sets", 20),
         ("Demo Traders", 70, "Tempo on monthly rent for city deliveries", "Transport", "Bengaluru", "2 tempos", 10),
         ("Demo Traders", 26, "Printed 5-ply cartons for tile boxes", "Packaging", "Bengaluru", "2,000 boxes", 8)]
# Quotes: (seller, index in POSTS, message, price in rupees, buyer's decision).
QUOTES = [("Demo Traders", 1, "OPC 53 grade at ₹395 a bag, delivered to site in two loads.", 158000, "sent"),
          ("Kaveri Logistics", 4, "Two mini tempos with drivers, 8 am to 8 pm, ₹38,000 a month each.", 76000, "sent"),
          ("Nandi Packaging", 5, "5-ply printed cartons at ₹17.80 a box, ready in 6 days.", 35600, "shortlisted"),
          ("Om Corrugators", 5, "Plain 5-ply at ₹15.50, one-colour print ₹19.20 a box.", 38400, "sent")]
SOURCES = {"Deepa Nair": "site:demo-traders", "Lakshmi Rao": "site:demo-traders", "Priya Sharma": "marketing:google_ads",
           "Suresh Patel": "marketing:google_ads", "Imran Sheikh": "manual"}
NEEDS = {"Meena Iyer": "Vitrified tiles, 1,200 sq ft", "Harish Gowda": "TMT 8 mm, 2 tonnes", "Farah Khan": "Delivery to Hebbal",
         "Ravi Kumar": "50 cement + 20 sand, Whitefield", "Deepa Nair": "Terrace waterproofing, 900 sq ft", "Arjun Reddy": "Cement, 100 bags",
         "Kavya Shetty": "Marine plywood 18 mm, 40 sheets", "Priya Sharma": "TMT 12 mm, 3 tonnes", "Imran Sheikh": "Dealer account",
         "Anil Traders": "GST invoice for last order", "Lakshmi Rao": "Granite counter, 22 ft", "Suresh Patel": "Monsoon offer",
         "Neha Joshi": "Sunday opening"}
SCORES = {"Ravi Kumar": "hot", "Priya Sharma": "hot", "Deepa Nair": "warm", "Imran Sheikh": "warm", "Lakshmi Rao": "warm",
          "Arjun Reddy": "cold", "Suresh Patel": "cold"}
MEETING_TYPES = [("Video call", 30), ("Phone call", 20), ("Visit at client", 45), ("Showroom demo", 30)]
# (days from today, local time, MEETING_TYPES index, SELLERS index, contact, about, status)
MEETINGS = [(-6, "11:00", 1, 1, "Arjun Reddy", "Cement rates for 100 bags", "completed"),
            (-3, "12:00", 0, 2, "Kavya Shetty", "Marine plywood samples", "completed"),
            (-1, "11:30", 3, 0, "Lakshmi Rao", "Granite counter, choose the slab", "completed"),
            (-1, "17:00", 2, 1, "Harish Gowda", "Site visit, TMT delivery plan", "no_show"),
            (0, "10:00", 1, 0, "Ravi Kumar", "Confirm the cement and sand order", "completed"),
            (0, "15:00", 2, 1, "Meena Iyer", "Measure 1,200 sq ft for tiles", "confirmed"),
            (0, "17:30", 0, 2, "Deepa Nair", "Walk through the waterproofing quote", "booked"),
            (1, "11:00", 3, 1, "Priya Sharma", "TMT 12 mm, show the brands", "confirmed"),
            (2, "13:00", 1, 2, "Imran Sheikh", "Dealer account terms", "booked"),
            (2, "16:00", 0, 0, "Suresh Patel", "Monsoon offer for his sites", "cancelled"),
            (3, "10:30", 2, 1, "Farah Khan", "Delivery point at Hebbal", "confirmed"),
            (7, "15:30", 3, 0, "Neha Joshi", "Showroom visit, Sunday opening", "booked")]
# (designation, joined years ago, revenue target this month in rupees), in SELLERS order
TEAM = [("Owner", 9, 400000), ("Sales executive", 3, 300000), ("Sales executive", 1, 250000)]
LEDGERS = ["accounting_journalline", "accounting_journalentry", "accounting_documentline", "accounting_document"]
PATH = {"contacted": ["contacted"], "qualified": ["contacted", "qualified"], "won": ["contacted", "qualified", "won"], "lost": ["contacted", "lost"]}


class Command(BaseCommand):
    help = "Create the Demo Traders tenant, the dev demo user and three weeks of sample WhatsApp leads."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete the demo tenant first")

    def handle(self, *args, reset=False, **options):
        if reset:
            # Posted books refuse deletes. The table owner may switch their guards off, in this one transaction, for the demo only.
            guards = lambda on: ";".join(f"alter table {t} {'enable' if on else 'disable'} trigger user" for t in LEDGERS)
            # Quotes and chats link two businesses and RLS never deletes a message, so the owner lifts FORCE RLS on those two.
            force = lambda on: ";".join(f"alter table {t} {'' if on else 'no '}force row level security" for t in ("marketplace_message", "marketplace_response"))
            # ALTER TABLE refuses while deferred checks are queued, so run them first each time; every deferrable check here
            # is initially deferred, so "all deferred" puts the default back (it matters when a caller's transaction goes on).
            with tenant_context(DEMO_TENANT_ID, DEMO_USER_ID), connection.cursor() as c:
                c.execute(f"set constraints all immediate; {guards(False)}; {force(False)}; set constraints all deferred")
                ids = [DEMO_TENANT_ID, *BUYER_IDS]
                quotes = MarketResponse.objects.filter(Q(tenant_id__in=ids) | Q(requirement__tenant_id__in=ids))
                MarketMessage.objects.filter(response__in=quotes).delete()
                quotes.delete()
                Result.objects.all().delete()  # Result.source_event is RESTRICT, so results go first
                Tenant.objects.filter(id=DEMO_TENANT_ID).delete()
                AuditLog.objects.filter(tenant_id=DEMO_TENANT_ID).delete()  # written by the deletes themselves
                c.execute(f"set constraints all immediate; {guards(True)}; {force(True)}; set constraints all deferred")
        with tenant_context(DEMO_TENANT_ID, DEMO_USER_ID):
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
            self._sales(tenant, now)
            self._hr(tenant, now)
            self._events(tenant, now)
            self._marketplace(tenant, now)
            self._meetings(tenant, now)
            # Team and roles: the two sales people on a Sales role (their own records), and the godown in-charge invited.
            sales_role = Role.objects.create(tenant=tenant, name="Sales", record_scope="own",
                                             permissions=["core.contact.*", "core.item.*.view", "core.pricelist.*.view", "crm.*", "sales.*", "booking.*", "tasks.*"])
            godown = Role.objects.create(tenant=tenant, name="Godown", permissions=["core.item.*", "core.pricelist.*", "inventory.*", "tasks.*"])
            Membership.objects.filter(user_id__in=[uid for uid, _ in SELLERS[1:]]).update(custom_role=sales_role)
            Membership.objects.create(tenant=tenant, user_id=uuid.uuid4(), role="member", custom_role=godown, status="invited",
                                      display_name="Manjunath B", phone="+919845000105")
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
    def _sales(tenant, now):
        """What the Sales screens show: sales people owning the leads, products in stock, quotes and orders."""
        t, tid = {"tenant": tenant}, tenant.id
        ensure_chart(tid)  # completed orders post invoices
        Membership.objects.filter(user_id=DEMO_USER_ID).update(display_name=SELLERS[0][1])
        for uid, name in SELLERS[1:]:
            Membership.objects.create(**t, user_id=uid, role="member", display_name=name, email=f"{name.split()[0].lower()}@demotraders.in")
        main = Warehouse.objects.create(**t, name="Whitefield godown", city="Bengaluru", state_code="29", is_default=True)
        items = {}
        for key, name, unit, hsn, gst, sell, buy, stock, reorder in ITEMS:
            items[key] = Item.objects.create(**t, name=name, sku=key.upper(), unit=unit, hsn_sac=hsn, gst_rate_bp=gst * 100,
                                             sale_price_paise=sell * 100, purchase_price_paise=buy * 100, track_stock=True,
                                             category="Building material")
            move(tid, item=items[key], warehouse=main, qty=stock, kind="opening", unit_cost_paise=buy * 100,
                 moved_at=now - datetime.timedelta(days=30))
            ItemSetting.objects.filter(item=items[key], warehouse=main).update(reorder_level=reorder, reorder_qty=reorder * 2)

        deals = {d.contact.name: d for d in Deal.objects.select_related("contact", "stage")}
        for n, name in enumerate(sorted(deals, key=lambda k: deals[k].created_at)):
            deal = deals[name]
            Address.objects.create(**t, contact=deal.contact, line1="Bengaluru", city="Bengaluru", state_code="29")
            owner = SELLERS[n % 3][0] if deal.stage.key != "new" else None  # today's new leads wait for someone
            soon = timezone.localdate() + datetime.timedelta(days=2 + n % 5) if deal.stage.kind in ("open", "qualified") else None
            Deal.objects.filter(id=deal.id).update(owner_user_id=owner, expected_close_on=soon, score=SCORES.get(name, ""), title=NEEDS[name],
                                                   lost_reason="Bought elsewhere" if deal.stage.key == "lost" else "")
            if name in SOURCES:  # the deal, its contact and the lead_created event agree on where the lead came from
                Deal.objects.filter(id=deal.id).update(source=SOURCES[name])
                Contact.objects.filter(id=deal.contact_id).update(source=SOURCES[name])
                for e in TimelineEvent.objects.filter(contact=deal.contact, type="lead_created"):
                    TimelineEvent.objects.filter(id=e.id).update(payload={**e.payload, "source": SOURCES[name]})
        deals = {d.contact.name: d for d in Deal.objects.select_related("contact", "stage")}

        def quote(name, lines, status, days_ago, valid=7):
            deal = deals[name]
            q = Quote.objects.create(**t, deal=deal, contact=deal.contact, number=crm.new_quote_number(tid),
                                     issued_on=timezone.localdate() - datetime.timedelta(days=days_ago),
                                     valid_until=timezone.localdate() - datetime.timedelta(days=days_ago - valid))
            crm.save_lines(q, [{"item": items[k], "qty": qty} for k, qty in lines])
            if status != "draft":
                crm.mark_sent(q, actor_user_id=deal.owner_user_id)
            if status in ("accepted", "declined"):
                crm.close_quote(q, status, actor_user_id=deal.owner_user_id)
            Quote.objects.filter(id=q.id).update(created_at=now - datetime.timedelta(days=days_ago))
            return q

        meena = quote("Meena Iyer", [("tiles", 1200)], "accepted", 18)
        harish = quote("Harish Gowda", [("tmt8", 2)], "accepted", 15)
        kavya = quote("Kavya Shetty", [("ply18", 40)], "accepted", 7)
        quote("Ravi Kumar", [("cement", 50), ("sand", 20)], "sent", 3)
        quote("Deepa Nair", [("wp", 12)], "draft", 1)
        quote("Arjun Reddy", [("cement", 100)], "sent", 12, valid=5)
        crm.expire_quotes(timezone.localdate())

        def order(q, pays, step, days_ago, channel="whatsapp"):
            o = Order.objects.create(**t, number=sales.new_order_number(tid), contact=q.contact if q else None, channel=channel,
                                     warehouse_id=main.id, ref_type="crm.quote" if q else "", ref_id=q.id if q else None)
            lines = [{"item": ln.item, "qty": ln.qty} for ln in q.lines.all()] if q else [{"item": items["cement"], "qty": 10}]
            sales.save_lines(o, lines)
            sales.confirm(o, user_id=DEMO_USER_ID)
            for mode, rupees in pays:
                sales.add_payment(o, mode=mode, amount_paise=rupees * 100 if rupees else o.total_paise, user_id=DEMO_USER_ID)
            if step == "fulfilled":
                Order.objects.filter(id=o.id).update(status="fulfilled")
            elif step == "completed":
                sales.complete(o, user_id=DEMO_USER_ID)
            Order.objects.filter(id=o.id).update(created_at=now - datetime.timedelta(days=days_ago))

        Command._accounts(tenant, items, now)  # before today's orders, so invoice numbers follow their dates
        Command._purchases(tenant, items, main)
        order(meena, [("upi", None)], "completed", 16)
        order(kavya, [], "completed", 6)
        order(harish, [("cash", 50000)], "fulfilled", 13)
        order(None, [("cash", None)], "completed", 0, channel="pos")

        # Follow-ups on open leads (Sales > Leads, Tasks): one due today, one overdue, one later.
        for name, days, title in [("Ravi Kumar", 0, "Call Ravi about the cement quote"), ("Deepa Nair", -1, "Get terrace photos, then quote"),
                                  ("Priya Sharma", 2, "Confirm TMT 12 mm quantity")]:
            deal = deals[name]
            Task.objects.create(**t, title=title, contact=deal.contact, assignee_user_id=deal.owner_user_id, priority="high",
                                due_at=now + datetime.timedelta(days=days), ref_type="crm.deal", ref_id=deal.id)

        # The sales team in HR, with this month's revenue targets (Sales > Targets).
        team = Department.objects.create(**t, name="Sales")
        revenue = Kpi.objects.create(**t, name="Revenue", unit="₹", period="month")
        for n, ((uid, name), (title, years, target)) in enumerate(zip(SELLERS, TEAM)):
            emp = Employee.objects.create(**t, user_id=uid, code=f"DT{n + 1:03}", name=name, designation=title, department=team,
                                          email=f"{name.split()[0].lower()}@demotraders.in",
                                          joined_on=timezone.localdate() - datetime.timedelta(days=365 * years))
            KpiTarget.objects.create(**t, kpi=revenue, employee=emp, period_start=timezone.localdate().replace(day=1), target=target)

    @staticmethod
    def _marketplace(tenant, now):
        """Requirement board: five other businesses (rebuilt on each seed), what they need, what Demo Traders needs,
        the quotes both ways and one chat."""
        Profile.objects.create(tenant=tenant, display_name="Demo Traders", city="Bengaluru", gstin_verified=True,
                               industries=["Building material", "Hardware"], description="Cement, steel, tiles and plywood in Whitefield.")
        ago = lambda hours: now - datetime.timedelta(hours=hours)
        others, needs = {}, []
        for n, (name, city, industries, verified) in enumerate(BUYERS, start=2):
            tid, uid = BUYER_IDS[n - 2], uuid.uuid5(DEMO_TENANT_ID, name)
            with tenant_context(tid, uid):
                Tenant.objects.filter(id=tid).delete()
                AuditLog.objects.filter(tenant_id=tid).delete()
                other = Tenant.objects.create(id=tid, name=name)
                Membership.objects.create(tenant=other, user_id=uid, role="owner", display_name=f"{name} owner")
                Profile.objects.create(tenant=other, display_name=name, city=city, industries=industries, gstin_verified=verified)
                others[name] = (tid, uid)
        for buyer, hours, title, category, city, qty, days in POSTS:
            tid, uid = others.get(buyer, (tenant.id, DEMO_USER_ID))
            with tenant_context(tid, uid):
                req = Requirement.objects.create(tenant_id=tid, posted_by=uid, title=title, category=category, city=city, quantity=qty,
                                                 closes_on=timezone.localdate() + datetime.timedelta(days=days))
                Requirement.objects.filter(id=req.id).update(created_at=ago(hours))
                needs.append(req)
        for seller, need, message, rupees, status in QUOTES:
            tid, uid = others.get(seller, (tenant.id, DEMO_USER_ID))
            with tenant_context(tid, uid):
                resp = market.respond(tid, needs[need], message=message, price_paise=rupees * 100, user_id=uid)
            if status != "sent":
                with tenant_context(needs[need].tenant_id, DEMO_USER_ID):
                    resp = market.decide(resp, status, tenant_id=needs[need].tenant_id, user_id=DEMO_USER_ID)
        cartons = needs[5].responses.get(tenant_id=others["Nandi Packaging"][0])
        market.send_message(tenant.id, cartons, body="Can you print our logo in two colours at this rate?", user_id=DEMO_USER_ID)
        with tenant_context(*others["Nandi Packaging"]):
            market.send_message(others["Nandi Packaging"][0], cartons, body="Yes, two colours at the same rate. Samples by Monday.",
                                user_id=others["Nandi Packaging"][1])

    @staticmethod
    def _events(tenant, now):
        """Events: platform listings around Bengaluru (shared by every tenant, kept across resets), one past expo the
        business went to with the cards it scanned there, and one coming fair it is registered for."""
        listings = {}
        for key, days, title, industry, city, venue, fee in EVENTS:
            start = (now + datetime.timedelta(days=days)).replace(hour=4, minute=30, second=0, microsecond=0)  # 10 am IST
            listings[key], _ = Listing.objects.update_or_create(source="demo", external_id=key, defaults={
                "title": title, "industry": industry, "city": city, "venue": venue, "fee_paise": fee * 100, "starts_at": start,
                "ends_at": start + datetime.timedelta(days=1 if industry != "Workshop" else 0, hours=8),
                "description": f"{title} at {venue}, {city}. Demo listing.", "url": ""})
        expo = listings["expo"]
        past = Registration.objects.create(tenant=tenant, listing=expo, status="attended", attendee_user_ids=[DEMO_USER_ID],
                                           registered_at=expo.starts_at - datetime.timedelta(days=20))
        Registration.objects.create(tenant=tenant, listing=listings["hardware"], status="registered", attendee_user_ids=[DEMO_USER_ID],
                                    registered_at=now - datetime.timedelta(days=3))
        for n, (name, phone, stage, rupees) in enumerate(EXPO_LEADS):
            contact, _ = find_or_create_contact(tenant.id, phone=normalize_phone(phone), name=name, source=f"events:{expo.id}")
            at = expo.starts_at + datetime.timedelta(hours=1 + n)
            record(tenant_id=tenant.id, module="events", type="lead_captured", contact=contact, actor_user_id=DEMO_USER_ID,
                   payload={"registration_id": str(past.id), "listing_id": str(expo.id), "listing": expo.title, "note": ""})
            deal = Deal.objects.get(contact=contact)
            deal.value_paise, deal.owner_user_id = rupees * 100, SELLERS[n % 3][0]
            deal.lost_reason = "Bought elsewhere" if stage == "lost" else ""
            deal.save()
            for s in PATH.get(stage, []):
                move_stage(deal, s, actor_user_id=SELLERS[n % 3][0])
            for k, e in enumerate(TimelineEvent.objects.filter(contact=contact).order_by("occurred_at")):
                e_at = at if e.type in ("lead_captured", "lead_created") else at + datetime.timedelta(days=k)  # all before the 30-day charts
                TimelineEvent.objects.filter(id=e.id).update(occurred_at=e_at)
                Result.objects.filter(source_event_id=e.id).update(occurred_at=e_at)
            Contact.objects.filter(id=contact.id).update(created_at=at)
            Deal.objects.filter(id=deal.id).update(created_at=at, updated_at=at + datetime.timedelta(days=4))
            if deal.qualified_at:
                Deal.objects.filter(id=deal.id).update(qualified_at=at + datetime.timedelta(days=3))
            if stage in ("won", "lost"):
                Deal.objects.filter(id=deal.id).update(closed_at=at + datetime.timedelta(days=4))

    @staticmethod
    def _meetings(tenant, now):
        """Sales meetings on the booking module: each seller takes meetings (no timings set), four meeting types."""
        t = {"tenant": tenant}
        reps = [Resource.objects.create(**t, name=name, user_id=uid) for uid, name in SELLERS]
        kinds = [BookingService.objects.create(**t, duration_min=mins, online_bookable=False, resource_ids=[r.id for r in reps],
                                               item=Item.objects.create(**t, kind="service", name=name, category="Meetings"))
                 for name, mins in MEETING_TYPES]
        tz, day0 = timezone.get_current_timezone(), timezone.localdate(now)
        for days, hhmm, k, rep, name, about, status in MEETINGS:
            starts = datetime.datetime.combine(day0 + datetime.timedelta(days=days), datetime.time.fromisoformat(hhmm), tz)
            contact = Contact.objects.filter(name=name).first()
            if starts > now:
                att = booking.book(tenant.id, contact=contact, service=kinds[k], starts_at=starts, resource=reps[rep], notes=about,
                                   user_id=SELLERS[rep][0])
                if status != "booked":
                    booking.set_status(att, status, user_id=SELLERS[rep][0])
                continue
            # ponytail: past meetings are written directly (book() takes only future times), so they have no timeline events
            session = Session.objects.create(**t, service=kinds[k], resource=reps[rep], starts_at=starts, capacity=1,
                                             ends_at=starts + datetime.timedelta(minutes=kinds[k].duration_min),
                                             status={"completed": "done", "cancelled": "cancelled"}.get(status, "scheduled"))
            Attendee.objects.create(**t, session=session, contact=contact, status=status, notes=about)

    @staticmethod
    def _hr(tenant, now):
        """What the HR screens show: the sales team plus accounts and godown staff, a month of attendance (Sundays and
        holidays off), today's check-ins with one person not in yet and one on leave, two leave requests waiting, holidays."""
        t, day = {"tenant": tenant}, timezone.localdate()
        sales = Department.objects.get(name="Sales")
        for n, phone in enumerate(["+919845000101", "+919845000102", "+919845000103"]):
            Employee.objects.filter(code=f"DT{n + 1:03}").update(phone=phone)
        staff = [("Sunita Rao", "Accountant", "Accounts", "+919845000104", 5), ("Manjunath B", "Godown in-charge", "Godown", "+919845000105", 4),
                 ("Ramesh K", "Delivery", "Godown", "+919845000106", 2), ("Salim Pasha", "Loader", "Godown", "+919845000107", 1)]
        depts = {"Sales": sales}
        for n, (name, title, dept, phone, years) in enumerate(staff, start=4):
            depts.setdefault(dept, Department.objects.get_or_create(**t, name=dept)[0])
            Employee.objects.create(**t, code=f"DT{n:03}", name=name, designation=title, department=depts[dept], phone=phone,
                                    joined_on=day - datetime.timedelta(days=365 * years - 40 * n))
        for y in (day.year, day.year + 1):
            for m, d, name in [(1, 14, "Makar Sankranti"), (1, 26, "Republic Day"), (8, 15, "Independence Day"), (10, 2, "Gandhi Jayanti"),
                               (11, 1, "Kannada Rajyotsava"), (12, 25, "Christmas")]:
                Holiday.objects.create(**t, day=datetime.date(y, m, d), name=name)
        casual = LeaveType.objects.create(**t, name="Casual leave", code="CL", days_per_year=12, carry_forward_max=0)
        LeaveType.objects.create(**t, name="Sick leave", code="SL", days_per_year=8)
        LeaveType.objects.create(**t, name="Unpaid leave", code="LOP", paid=False)

        people = {e.name: e for e in Employee.objects.all()}
        off = set(Holiday.objects.values_list("day", flat=True))
        zone = timezone.get_current_timezone()
        at = lambda d, h, m: datetime.datetime.combine(d, datetime.time(h, m), zone)  # noqa: E731
        for back in range(30, -1, -1):
            d = day - datetime.timedelta(days=back)
            if back and (d.weekday() == 6 or d in off):
                continue
            for n, e in enumerate(people.values()):
                if back == 0 and e.name in ("Ramesh K", "Salim Pasha"):  # on leave, and not in yet
                    continue
                if back and (n + back) % 23 == 0:
                    Attendance.objects.create(**t, employee=e, day=d, status="absent", source="manual")
                    continue
                came = min(now, at(d, 9, (n * 7 + back * 3) % 40))
                web = e.name == "Sunita Rao"
                Attendance.objects.create(**t, employee=e, day=d, status="half_day" if back and (n + back) % 17 == 0 else "present",
                                          check_in_at=came, check_out_at=None if back == 0 else at(d, 18, (n * 11 + back) % 45),
                                          source="web" if web else "mobile", check_in_lat=None if web else Decimal("12.969800"),
                                          check_in_lng=None if web else Decimal("77.750000"))
        leave = request_leave(people["Ramesh K"], leave_type=casual, from_day=day, to_day=day + datetime.timedelta(days=1),
                              reason="Sister's wedding in Tumakuru.", user_id=DEMO_USER_ID)
        settle_leave(leave, "approved", user_id=DEMO_USER_ID)
        request_leave(people["Manjunath B"], leave_type=casual, from_day=day + datetime.timedelta(days=6), to_day=day + datetime.timedelta(days=7),
                      reason="Family function in Mysuru.", user_id=DEMO_USER_ID)
        request_leave(people["Karthik S"], leave_type=casual, from_day=day + datetime.timedelta(days=3), to_day=day + datetime.timedelta(days=3),
                      half_day=True, reason="Bank work in the afternoon.", user_id=DEMO_USER_ID)

    @staticmethod
    def _purchases(tenant, items, main):
        """What Inventory > Purchase orders shows: one received, one part received, one on the way, and a steel order a sales
        person raised that waits for the owner (purchase orders of ₹1 lakh and up need approval)."""
        t, tid, day = {"tenant": tenant}, tenant.id, timezone.localdate()
        vendors = {c.name: c for c in Contact.objects.filter(name__in=["Deccan Cement Depot", "Sri Balaji Steel"])}

        def po(vendor, lines, ordered, expected, by=DEMO_USER_ID):
            p = PurchaseOrder.objects.create(**t, vendor=vendors[vendor], number=new_po_number(tid), warehouse=main,
                                             ordered_on=day - datetime.timedelta(days=ordered), expected_on=day + datetime.timedelta(days=expected))
            for k, q in lines:
                PurchaseOrderLine.objects.create(**t, purchase_order=p, item=items[k], qty=q, rate_paise=items[k].purchase_price_paise,
                                                 gst_rate_bp=items[k].gst_rate_bp)
            po_totals(p)
            send_po(p, user_id=by)
            return p

        done = po("Deccan Cement Depot", [("cement", 200)], 12, -9)
        receive_po(done, [{"line": done.lines.get(), "qty": 200}], user_id=DEMO_USER_ID)
        part = po("Deccan Cement Depot", [("sand", 600)], 6, -1)
        receive_po(part, [{"line": part.lines.get(), "qty": 400}], user_id=DEMO_USER_ID)
        po("Deccan Cement Depot", [("wp", 20)], 2, 2)
        ApprovalRule.objects.create(**t, kind="purchase_order", min_amount_paise=1_00_000_00)
        po("Sri Balaji Steel", [("tmt8", 5)], 0, 6, by=SELLERS[1][0])  # TMT 8 mm is below its reorder level

    @staticmethod
    def _accounts(tenant, items, now):
        """What the Accounts screens show: six months of invoices and supplier bills, money still owed both ways, a CA, and
        this week's entries waiting for the owner's review (everything older is already reviewed)."""
        t, tid, day = {"tenant": tenant}, tenant.id, timezone.localdate()
        ago = lambda n: day - datetime.timedelta(days=n)
        people = {c.name: c for c in Contact.objects.filter(name__in=["Anil Traders", "Imran Sheikh", "Harish Gowda"])}
        for name in ("Deccan Cement Depot", "Sri Balaji Steel"):
            people[name] = Contact.objects.create(**t, kind="organisation", name=name, is_vendor=True)
            Address.objects.create(**t, contact=people[name], line1="Peenya", city="Bengaluru", state_code="29")
        ca = Contact.objects.create(**t, kind="organisation", name="Mehta & Associates", email="ca@mehta-associates.in", is_vendor=True)
        Settings.objects.update_or_create(tenant=tenant, defaults={"ca_contact": ca})
        bank = account(tid, "bank")
        post_entry(tid, entry_date=ago(180), narration="Opening bank balance",
                   lines=[(bank, 6_00_000_00, 0, None, ""), (account(tid, "capital"), 0, 6_00_000_00, None, "")])

        # (kind, party, [(item, qty)], issued days ago, ₹ paid (None = all, 0 = nothing), days to pay, mode)
        for kind, name, lines, issued, paid, after, mode in [
            ("purchase_bill", "Deccan Cement Depot", [("cement", 300)], 165, None, 7, "bank"),
            ("sales_invoice", "Anil Traders", [("cement", 200)], 160, None, 10, "upi"),
            ("purchase_bill", "Sri Balaji Steel", [("tmt8", 3)], 150, None, 7, "bank"),
            ("sales_invoice", "Imran Sheikh", [("tmt8", 3)], 140, None, 12, "bank"),
            ("sales_invoice", "Anil Traders", [("cement", 150), ("sand", 100)], 120, None, 9, "upi"),
            ("purchase_bill", "Deccan Cement Depot", [("cement", 300)], 105, None, 7, "bank"),
            ("sales_invoice", "Harish Gowda", [("tiles", 800)], 100, None, 14, "upi"),
            ("purchase_bill", "Sri Balaji Steel", [("tmt8", 3)], 90, None, 7, "bank"),
            ("sales_invoice", "Imran Sheikh", [("tmt8", 2), ("cement", 100)], 75, None, 11, "bank"),
            ("sales_invoice", "Anil Traders", [("ply18", 30)], 55, None, 8, "cash"),
            ("purchase_bill", "Deccan Cement Depot", [("cement", 300)], 45, None, 7, "bank"),
            ("sales_invoice", "Imran Sheikh", [("tmt8", 4)], 40, 100000, 20, "bank"),  # part paid, overdue
            ("sales_invoice", "Anil Traders", [("cement", 120)], 30, 0, 0, ""),  # overdue
            ("purchase_bill", "Sri Balaji Steel", [("tmt8", 3)], 20, 0, 0, ""),  # due in ten days
            ("purchase_bill", "Deccan Cement Depot", [("cement", 300)], 10, 0, 0, ""),
            ("sales_invoice", "Harish Gowda", [("wp", 10)], 4, 0, 0, ""),
        ]:
            sale = kind == "sales_invoice"
            doc = Document.objects.create(**t, kind=kind, contact=people[name], issued_on=ago(issued), due_on=ago(issued - (15 if sale else 30)),
                                          supply_type="b2c" if sale else "b2b")
            doc = post_document(save_document_lines(doc, [{"item": items[k], "qty": q} for k, q in lines]))
            amount = doc.total_paise if paid is None else paid * 100
            if amount:
                p = receive_or_pay(tid, direction="in" if sale else "out", contact=people[name], paid_on=ago(issued - after),
                                   amount_paise=amount, mode=mode, account_obj=account(tid, "cash" if mode == "cash" else "bank"),
                                   reference=f"UTR{issued:04}" if mode == "bank" else "", allocations=[(doc, amount)])
                TimelineEvent.objects.filter(payload__payment_id=str(p.id)).update(occurred_at=now - datetime.timedelta(days=issued - after))
        JournalEntry.objects.filter(entry_date__lt=ago(7), reviewed_at__isnull=True).update(reviewed_at=now, reviewed_by=DEMO_USER_ID)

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
