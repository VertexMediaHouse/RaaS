"""Demo clinic for local dev: `python manage.py seed_clinic [--reset]`. Run as RAAS_DB_ROLE=owner. Safe to re-run.

Shah Family Clinic, opened by the same dev user as Demo Traders (switch business in the sidebar): two doctors, patients
with consent, today's queue in every state, tomorrow's visits (reminders), a month of paid visits, dues and new leads.
"""

import datetime
import uuid

from django.core.management.base import BaseCommand
from django.db import connection, transaction
from django.utils import timezone

from core.contacts import find_or_create_contact, normalize_phone
from core.endpoints import apply_template
from core.events import record
from core.models import Contact, IndustryTemplate, Item, Membership, Result, Tenant
from core.tenancy import tenant_context
from core.views import DEMO_USER_ID
from modules.booking import services as booking
from modules.booking.models import Attendee, Availability, Resource, Service, Session
from modules.crm.models import Deal
from modules.crm.services import create_lead, move_stage
from modules.marketing.models import AdCampaign, AdMetric, Campaign, ChannelAccount, Consent, Review, Sequence
from modules.marketing.services import ingest_inbound
from modules.sales import services as sales
from modules.sales.models import Order

CLINIC_TENANT_ID = uuid.UUID("00000000-0000-4000-8000-0000000000c1")
DOCTORS = [("Dr. Nirav Shah", "General physician", 50000), ("Dr. Priya Mehta", "Paediatrician", 70000)]
# name, phone, date of birth, gender, WhatsApp consent (None = not asked yet)
PATIENTS = [
    ("Ramesh Patel", "9825012345", "1961-03-14", "Male", True), ("Sunita Desai", "9898123456", "1979-07-02", "Female", True),
    ("Aarav Joshi", "9727001122", "2019-11-20", "Male", True), ("Meera Trivedi", "9879012233", "1990-01-09", "Female", True),
    ("Harsh Vyas", "9426034455", "1985-05-30", "Male", False), ("Kiran Bhatt", "9824556677", "1972-09-17", "Female", True),
    ("Vihaan Shah", "9909887766", "2021-04-04", "Male", True), ("Nisha Parmar", "9737445566", "1995-12-25", "Female", None),
    ("Jayesh Rana", "9825778899", "1968-08-08", "Male", True), ("Pooja Soni", "9714332211", "1988-02-14", "Female", True),
    ("Dhruv Chauhan", "9998112233", "2016-06-18", "Male", True), ("Hetal Panchal", "9601223344", "1982-10-11", "Female", False),
]
# Today's queue, (patient index, doctor index, minutes from the anchor, status)
TODAY = [(0, 0, -90, "completed"), (1, 0, -75, "completed"), (2, 1, -60, "completed"), (3, 0, -15, "in_progress"),
         (4, 1, -15, "in_progress"), (5, 0, 0, "checked_in"), (6, 1, 0, "checked_in"), (7, 0, 15, "booked"),
         (8, 0, 30, "confirmed"), (9, 1, 45, "booked"), (10, 1, -30, "no_show")]
MOVES = {"confirmed": ["confirmed"], "checked_in": ["checked_in"], "in_progress": ["checked_in", "in_progress"],
         "completed": ["checked_in", "in_progress", "completed"], "no_show": ["no_show"]}
LEADS = [("Riya Kapoor", "9824001100", ["Hi, is Dr. Priya available on Saturday for my son?"], "new"),
         ("Manish Gohil", "9712003300", ["What are the clinic timings?", "Do you take walk-ins?"], "new"),
         ("Bhavna Raval", "9879005500", ["Need an appointment for fever and cold"], "qualified"),
         ("Tushar Modi", "9638007700", ["Fees for consultation?"], "lost"),
         ("Kavya Thakkar", "9909334455", ["My son has swelling on his face since morning, can we come now?"], "new")]
# Extras billed after a consultation. Health care is GST-exempt; cosmetic work is not (18%).
EXTRAS = [("Dressing", 15000, 0), ("ECG", 30000, 0), ("Skin glow facial (cosmetic)", 120000, 1800)]
# The follow-up switches on the mobile Follow-ups screen: one Sequence per trigger.
FOLLOW_UPS = [("Visit reminder, a day before", "clinic.visit_reminder", True), ("Payment reminder", "clinic.payment_reminder", True),
              ("Check-up due, every 6 months", "clinic.checkup_due", False)]


class Command(BaseCommand):
    help = "Create the Shah Family Clinic demo tenant for the dev demo user."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete the demo clinic first")

    def handle(self, *args, reset=False, **options):
        with tenant_context(CLINIC_TENANT_ID, DEMO_USER_ID):
            if reset:
                _delete_clinic()
            if Tenant.objects.filter(id=CLINIC_TENANT_ID).exists():
                self.stdout.write("Demo clinic already exists. Use --reset to rebuild it.")
                return
            tid = CLINIC_TENANT_ID
            tenant = Tenant.objects.create(id=tid, name="Shah Family Clinic", industry="clinic", city="Ahmedabad", state_code="24",
                                           languages=["gu", "hi", "en"])
            Membership.objects.create(tenant=tenant, user_id=DEMO_USER_ID, role="owner", display_name="Dr. Nirav Shah")
            template = IndustryTemplate.objects.get(key="clinic").definition
            apply_template(tid, template)
            record(tenant_id=tid, module="core", type="tenant_created", actor_user_id=DEMO_USER_ID,
                   payload={"industry": "clinic", "template": template})  # accounting seeds its chart of accounts

            services = []
            for name, speciality, fee in DOCTORS:
                item = Item.objects.create(tenant=tenant, kind="service", name=f"Consultation, {name}", sale_price_paise=fee,
                                           category="Consultation")
                doc = Resource.objects.create(tenant=tenant, kind="staff", name=name)
                for wd in range(6):  # Monday to Saturday, morning and evening
                    Availability.objects.create(tenant=tenant, resource=doc, weekday=wd, start_time=datetime.time(10), end_time=datetime.time(13))
                    Availability.objects.create(tenant=tenant, resource=doc, weekday=wd, start_time=datetime.time(17), end_time=datetime.time(20))
                services.append(Service.objects.create(tenant=tenant, item=item, duration_min=15, resource_ids=[doc.id]))

            for name, price, gst_bp in EXTRAS:  # billed on top of the consultation (phone app Bill screen)
                Item.objects.create(tenant=tenant, kind="service", name=name, sale_price_paise=price, gst_rate_bp=gst_bp, category="Procedure")

            patients = []
            for name, phone, dob, gender, consent in PATIENTS:
                c, _ = find_or_create_contact(tid, phone=normalize_phone(phone), name=name, source="clinic:front_desk")  # E.164, as the API stores
                Contact.objects.filter(id=c.id).update(lifecycle_stage="customer", custom={"dob": dob, "gender": gender, **({"allergies": "Penicillin"} if name == "Ramesh Patel" else {})})
                if consent is not None:
                    Consent.objects.create(tenant=tenant, contact=c, channel="whatsapp", status="opted_in" if consent else "opted_out",
                                           source="clinic:front_desk", evidence="Asked at the front desk", captured_at=timezone.now())
                patients.append(c)

            now = timezone.localtime()
            anchor = now.replace(minute=now.minute // 15 * 15, second=0, microsecond=0)
            if not 10 <= anchor.hour < 19:
                anchor = anchor.replace(hour=11, minute=0)
            for i, (p, d, mins, status) in enumerate(TODAY):
                att = self._visit(services[d], patients[p], anchor + datetime.timedelta(minutes=mins), status)
                if status == "completed":
                    self._bill(att, paid=i != 1)  # one visit left unpaid: a due
            tomorrow = anchor + datetime.timedelta(days=1)
            for n, p in enumerate((1, 4, 7, 9)):  # Harsh said no, Nisha was not asked: no reminder for them
                self._visit(services[n % 2], patients[p], tomorrow.replace(hour=10, minute=0) + datetime.timedelta(minutes=30 * n), "booked")
            for n in range(14):  # the last month of visits, so patient pages have history
                day = anchor - datetime.timedelta(days=2 + n * 2)
                att = self._visit(services[n % 2], patients[n % len(patients)], day.replace(hour=17, minute=15 * (n % 4)), "completed")
                self._bill(att, paid=n != 5)

            account = ChannelAccount.objects.create(tenant=tenant, channel="whatsapp", external_id="demo-clinic-whatsapp",
                                                    display_name="Shah Family Clinic", display_phone="+91 79 4000 0000")
            for i, (name, phone, texts, stage) in enumerate(LEADS):
                for n, text in enumerate(texts):
                    ingest_inbound(account, from_phone=phone, text=text, external_id=f"clinic-{i}-{n}", profile_name=name)
                deal = Deal.objects.get(contact__phone=f"+91{phone}")
                for s in {"qualified": ["contacted", "qualified"], "lost": ["contacted", "lost"]}.get(stage, []):
                    move_stage(deal, s, actor_user_id=DEMO_USER_ID)
            ads, _ = find_or_create_contact(tid, phone=normalize_phone("9825660011"), name="Sneha Kothari", source="marketing:google_ads")
            create_lead(ads, source="marketing:google_ads", title="Sneha Kothari (Google Ads)")

            # Mobile app demo: ad accounts, one live Google ad with a week of numbers, reviews, follow-ups, a draft reminder.
            # Nothing here talks to Google or Meta.
            gads = ChannelAccount.objects.create(tenant=tenant, channel="google_ads", external_id="demo-clinic-google-ads",
                                                 display_name="Shah Family Clinic Ads")
            ChannelAccount.objects.create(tenant=tenant, channel="instagram", external_id="demo-clinic-instagram",
                                          display_name="@shahfamilyclinic")
            gbp = ChannelAccount.objects.create(tenant=tenant, channel="google_business", external_id="demo-clinic-gbp",
                                                display_name="Shah Family Clinic")
            ad = AdCampaign.objects.create(tenant=tenant, channel_account=gads, name="Book a visit · 5 km", status="live",
                                           goal="more_patients", radius_km=5, monthly_budget_paise=10_000_00, daily_budget_paise=33333,
                                           approved_at=now - datetime.timedelta(days=7), approved_by_user_id=DEMO_USER_ID,
                                           started_at=now - datetime.timedelta(days=7),
                                           spec={"headlines": ["Shah Family Clinic", "Doctor in Ahmedabad", "Book a visit today"],
                                                 "keywords": ["doctor near me", "clinic ahmedabad", "paediatrician ahmedabad"]})
            for d in range(7):
                AdMetric.objects.create(tenant=tenant, ad_campaign=ad, day=(now - datetime.timedelta(days=d + 1)).date(),
                                        impressions=900 + 40 * d, clicks=38 + d, spend_paise=30000 + 1500 * d, conversions=d % 2)
            for i, (who, stars, text) in enumerate([("Alpa Shah", 5, "Dr. Priya was very patient with my daughter."),
                                                    ("Rakesh M", 3, "Good doctor but had to wait 40 minutes.")]):
                Review.objects.create(tenant=tenant, channel_account=gbp, external_id=f"demo-review-{i}", rating=stars, author_name=who,
                                      body=text, posted_at=now - datetime.timedelta(days=i + 1))
            for name, trigger, on in FOLLOW_UPS:
                Sequence.objects.create(tenant=tenant, name=name, trigger=trigger, is_active=on)
            Campaign.objects.create(tenant=tenant, kind="broadcast", name="Check-up reminder", channel_account=account,
                                    body="Namaste {name}, it has been 6 months since your last check-up at Shah Family Clinic. "
                                         "Reply BOOK to pick a time. Reply STOP to stop these messages.")
        self.stdout.write(self.style.SUCCESS("Seeded Shah Family Clinic."))

    def _visit(self, service, contact, at, status):
        """A visit at any time (past ones too), so it skips the free-slot check that booking.services.book makes."""
        session = Session.objects.create(tenant_id=service.tenant_id, service=service, resource_id=service.resource_ids[0],
                                         starts_at=at, ends_at=at + datetime.timedelta(minutes=service.duration_min))
        att = Attendee.objects.create(tenant_id=service.tenant_id, session=session, contact=contact)
        booking._event(att, "booked", DEMO_USER_ID, source="staff")
        for s in MOVES.get(status, []):
            booking.set_status(att, s, user_id=DEMO_USER_ID)
        return att

    def _bill(self, att, paid=True):
        order = Order.objects.create(tenant_id=att.tenant_id, number=sales.new_order_number(att.tenant_id), contact=att.contact,
                                     ref_type="booking.attendee", ref_id=att.id)
        sales.save_lines(order, [{"item": att.session.service.item, "qty": 1}])
        sales.confirm(order, user_id=DEMO_USER_ID)
        if paid:
            sales.add_payment(order, mode="upi" if order.number[-1] in "02468" else "cash", amount_paise=order.total_paise, user_id=DEMO_USER_ID)
        sales.complete(order, user_id=DEMO_USER_ID)


@transaction.atomic
def _delete_clinic():
    """Posted ledgers refuse deletes (guard triggers). The table owner switches user triggers off for this one transaction."""
    with connection.cursor() as c:
        c.execute("select distinct event_object_table from information_schema.triggers where trigger_schema = current_schema()")
        tables = [t for (t,) in c.fetchall()]
        for t in tables:
            c.execute(f'alter table "{t}" disable trigger user')
        Result.objects.all().delete()  # Result.source_event is RESTRICT, so results go first
        Tenant.objects.filter(id=CLINIC_TENANT_ID).delete()
        c.execute("set constraints all immediate")  # run the deferred foreign key checks now: ALTER TABLE refuses pending ones
        for t in tables:
            c.execute(f'alter table "{t}" enable trigger user')
