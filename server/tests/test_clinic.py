"""Clinics: the waiting-room queue (with the doctor), a visit's bill, patient consent, and the clinic signup template."""

import uuid

import pytest
from django.utils import timezone

from core.models import Contact
from core.tenancy import tenant_context

from .conftest import client_for
from .test_booking import B, at, clinic, next_weekday  # noqa: F401 (clinic is a fixture)


@pytest.mark.django_db
def test_queue_waiting_with_doctor_done(clinic):
    _, c, p1, p2, _, _, svc, day = clinic
    visit = c.post(f"{B}/bookings", {"contact": str(p1.id), "service": svc["id"], "starts_at": at(day, 10)}, format="json").json()
    assert visit["resource"] == svc["resource_ids"][0] and "contact_phone" in visit  # the doctor's queue; the WhatsApp link
    go = lambda action: c.post(f"{B}/bookings/{visit['id']}/{action}")  # noqa: E731
    assert go("start").status_code == 400  # not arrived yet
    assert go("check-in").json()["status"] == "checked_in"  # waiting
    assert go("start").json()["status"] == "in_progress"  # with the doctor
    assert go("no-show").status_code == 400 and go("cancel").status_code == 400
    assert [s[11:16] for s in [x["starts_at"] for x in c.get(f"{B}/slots?service={svc['id']}&date={day}&step=10").json()["slots"]]] \
        == ["10:30", "10:40"]  # the slot stays taken while the patient is in
    assert go("complete").json()["status"] == "completed"
    types = [e["type"] for e in c.get(f"/api/contacts/{p1.id}/timeline").json()]
    assert {"booking_checked_in", "booking_in_progress", "attended"} <= set(types)


@pytest.mark.django_db
def test_visit_bill_found_by_its_visit(clinic):
    _, c, p1, p2, item, _, _, _ = clinic
    visit = str(uuid.uuid4())
    for contact, ref in ((p1, visit), (p2, str(uuid.uuid4()))):
        made = c.post("/api/sales/orders", {"contact": str(contact.id), "ref_type": "booking.attendee", "ref_id": ref,
                                            "lines": [{"item": item["id"], "qty": 1}]}, format="json")
        assert made.status_code == 201, made.content
    found = c.get(f"/api/sales/orders?ref_type=booking.attendee&ref_id={visit}").json()["results"]
    assert [(o["contact"], o["total_paise"]) for o in found] == [(str(p1.id), 50000)]


@pytest.mark.django_db
def test_consent_is_an_append_only_ledger(two_tenants):
    a, ua, b, ub = two_tenants
    with tenant_context(a.id):
        p = Contact.objects.create(tenant=a, name="Patient")
    c = client_for(ua, a)
    yes = c.post("/api/marketing/consents", {"contact": str(p.id), "channel": "whatsapp", "status": "opted_in",
                                             "source": "clinic:front_desk", "captured_at": "2001-01-01T00:00:00Z"}, format="json")
    assert yes.status_code == 201, yes.content
    assert yes.json()["captured_at"][:4] == str(timezone.now().year)  # the server's clock, not the client's
    c.post("/api/marketing/consents", {"contact": str(p.id), "channel": "whatsapp", "status": "opted_out", "source": "whatsapp:STOP"},
           format="json")
    rows = c.get(f"/api/marketing/consents?contact={p.id}&channel=whatsapp").json()["results"]
    assert [r["status"] for r in rows] == ["opted_out", "opted_in"]  # latest first: the current answer
    assert c.patch(f"/api/marketing/consents/{rows[0]['id']}", {"status": "opted_in"}, format="json").status_code == 405
    assert c.delete(f"/api/marketing/consents/{rows[0]['id']}").status_code == 405
    assert client_for(ub, b).get("/api/marketing/consents").json()["results"] == []


@pytest.mark.django_db
def test_clinic_signup_gets_patient_fields_and_roles(db):
    user = uuid.uuid4()
    made = client_for(user).post("/api/tenants", {"name": "Shah Clinic", "industry": "clinic", "owner_name": "Dr. Shah"}, format="json")
    assert made.status_code == 201, made.content
    assert client_for(user).get("/api/me").json()["tenants"][0]["industry"] == "clinic"

    class T:
        id = made.json()["id"]
    c = client_for(user, T)
    assert {r["name"] for r in c.get("/api/roles").json()["results"]} >= {"Doctor", "Receptionist"}
    ok = c.post("/api/contacts", {"name": "Meera", "phone": "9879012233", "custom": {"dob": "1990-01-09", "gender": "Female"}},
                format="json")
    assert ok.status_code == 201, ok.content
    assert c.post("/api/contacts", {"name": "X", "custom": {"gender": "F"}}, format="json").status_code == 400
