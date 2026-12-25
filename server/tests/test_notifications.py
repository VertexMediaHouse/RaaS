"""L4 notifications from events: new leads, deal assignment, bookings, overdue invoices."""

import datetime

import pytest
from django.utils import timezone

from core import jobs
from core.models import Notification, TimelineEvent
from core.tenancy import tenant_context
from modules.booking import services as booking
from modules.booking.models import Resource, Service
from modules.crm.services import create_lead

from .test_accounting import books, invoice, post  # noqa: F401  (books is a fixture)
from .test_booking import at, clinic  # noqa: F401  (clinic is a fixture)
from .test_core_api import add_member


def inbox(tenant, user):
    with tenant_context(tenant.id):
        return list(Notification.objects.filter(user_id=user).order_by("created_at").values_list("kind", "title"))


@pytest.mark.django_db
def test_new_lead_and_assignment(books):
    a, ua, c, buyer, *_ = books
    rep, rep2 = add_member(a), add_member(a)
    with tenant_context(a.id):
        create_lead(buyer, source="marketing:whatsapp", title="From chat")  # nobody added it: owners and admins hear
    deal = c.post("/api/crm/deals", {"contact": str(buyer.id), "title": "Mine"}, format="json").json()  # ua added it: silent
    c.post("/api/crm/deals", {"contact": str(buyer.id), "title": "Rep's", "owner_user_id": str(rep)}, format="json")
    assert inbox(a, ua) == [("crm.lead", "New lead: From chat")]
    assert inbox(a, rep) == [("crm.lead", "New lead: Rep's")]

    url = f"/api/crm/deals/{deal['id']}"
    c.patch(url, {"owner_user_id": str(rep2)}, format="json")
    c.patch(url, {"title": "Mine, renamed", "owner_user_id": str(rep2)}, format="json")  # same owner: no second notice
    c.patch(url, {"owner_user_id": str(ua)}, format="json")  # taking it yourself: no notice
    assert inbox(a, rep2) == [("crm.deal_assigned", "Lead for you: Mine")]
    assert inbox(a, ua) == [("crm.lead", "New lead: From chat")]


@pytest.mark.django_db
def test_booking_tells_the_staff_member(clinic):
    a, c, p1, p2, _, doc, svc, day = clinic
    staff = add_member(a)
    assert c.patch(f"/api/booking/resources/{doc['id']}", {"user_id": str(staff)}, format="json").status_code == 200
    assert c.post("/api/booking/bookings", {"contact": str(p1.id), "service": svc["id"], "starts_at": at(day, 10)},
                  format="json").status_code == 201
    [(kind, title)] = inbox(a, staff)
    assert (kind, title) == ("booking.booked", "Booking: P1, Consult")

    # No staff member on the resource: a public-page booking goes to owners and admins, a team booking to nobody
    with tenant_context(a.id):
        Resource.objects.filter(id=doc["id"]).update(user_id=None)
        booking.book(a.id, contact=p2, service=Service.objects.get(id=svc["id"]),
                     starts_at=datetime.datetime.fromisoformat(at(day, 10, 30)), source="booking_page", slug="home")
    [owner] = _owners(a)
    assert inbox(a, owner) == [("booking.booked", "Booking: P2, Consult")]
    assert c.patch(f"/api/booking/resources/{doc['id']}", {"user_id": "00000000-0000-4000-8000-000000000999"},
                   format="json").status_code == 400  # not a member


def _owners(tenant):
    from core.notify import admins
    with tenant_context(tenant.id):
        return admins(tenant.id)


@pytest.mark.django_db
def test_overdue_invoice_once(books):
    a, ua, c, buyer, _, _, item = books
    today = timezone.localdate()
    late = post(c, invoice(c, buyer, item, due_on=str(today - datetime.timedelta(days=1))))
    post(c, invoice(c, buyer, item, due_on=str(today)))  # due today: not yet late
    for _ in range(2):  # tick runs every few minutes: the second run adds nothing
        assert jobs.run(only=["accounting.overdue_invoices"], tenants=[a.id]) == 0
    assert inbox(a, ua) == [("accounting.overdue", f"Overdue: {late['number']}, Buyer")]
    with tenant_context(a.id):
        [e] = TimelineEvent.objects.filter(type="invoice_overdue")
        assert (e.contact_id, e.payload["document_id"], e.payload["due_paise"]) == (buyer.id, late["id"], late["total_paise"])
