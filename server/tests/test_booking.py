"""L3 Booking: free slots from availability, appointments, no double booking, classes with seats, attendance and sessions."""

import datetime

import pytest
from django.utils import timezone

from core.models import Contact
from core.tenancy import tenant_context

from .conftest import client_for

B = "/api/booking"


def next_weekday(wd):
    today = timezone.localdate()
    return today + datetime.timedelta(days=(wd - today.weekday()) % 7 or 7)


def at(day, hh, mm=0):
    return datetime.datetime.combine(day, datetime.time(hh, mm), timezone.get_current_timezone()).isoformat()


@pytest.fixture
def clinic(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        p1, p2 = Contact.objects.create(tenant=a, name="P1"), Contact.objects.create(tenant=a, name="P2")
    c = client_for(ua, a)
    item = c.post("/api/items", {"name": "Consult", "kind": "service", "sale_price_paise": 50000}, format="json").json()
    doc = c.post(f"{B}/resources", {"name": "Dr A"}, format="json").json()
    day = next_weekday(0)  # a Monday
    c.post(f"{B}/availability", {"resource": doc["id"], "weekday": 0, "start_time": "10:00", "end_time": "11:00"}, format="json")
    svc = c.post(f"{B}/services", {"item": item["id"], "duration_min": 20, "buffer_min": 10, "resource_ids": [doc["id"]]},
                 format="json").json()
    return a, c, p1, p2, item, doc, svc, day


def slots(c, svc, day):
    return [s["starts_at"] for s in c.get(f"{B}/slots?service={svc['id']}&date={day}&step=10").json()["slots"]]


@pytest.mark.django_db
def test_appointment_slots_and_no_double_booking(clinic):
    a, c, p1, p2, _, doc, svc, day = clinic
    free = slots(c, svc, day)
    assert len(free) == 5 and free[0].startswith(f"{day}T10:00")  # 10:00..10:40 (20 min + 10 buffer before 11:00 not needed at the end)
    resp = c.post(f"{B}/bookings", {"contact": str(p1.id), "service": svc["id"], "starts_at": at(day, 10)}, format="json")
    assert resp.status_code == 201, resp.content
    booking = resp.json()
    assert c.post(f"{B}/bookings", {"contact": str(p2.id), "service": svc["id"], "starts_at": at(day, 10, 20)},
                  format="json").status_code == 400  # inside the buffer
    assert [s[11:16] for s in slots(c, svc, day)] == ["10:30", "10:40"]
    assert c.post(f"{B}/bookings", {"contact": str(p2.id), "service": svc["id"], "starts_at": at(day, 12)}, format="json").status_code == 400

    other = c.post(f"{B}/services", {"item": svc["item"], "duration_min": 60, "resource_ids": [doc["id"]]}, format="json").json()
    clash = c.post(f"{B}/sessions", {"service": other["id"], "resource": doc["id"], "starts_at": at(day, 10, 10),
                                     "ends_at": at(day, 10, 50)}, format="json")
    assert clash.status_code == 409  # the database refuses two sessions on one resource at once

    assert c.post(f"{B}/bookings/{booking['id']}/cancel").json()["status"] == "cancelled"
    assert len(slots(c, svc, day)) == 5  # the slot is free again
    c.post(f"{B}/time-off", {"resource": doc["id"], "starts_at": at(day, 9), "ends_at": at(day, 10, 30)}, format="json")
    assert [s[11:16] for s in slots(c, svc, day)] == ["10:30", "10:40"]


@pytest.mark.django_db
def test_class_seats_attendance_and_subscription_sessions(clinic):
    a, c, p1, p2, item, doc, _, day = clinic
    yoga = c.post(f"{B}/services", {"item": item["id"], "duration_min": 60, "capacity": 1, "resource_ids": [doc["id"]]}, format="json").json()
    c.patch(f"{B}/services/{yoga['id']}", {"capacity": 10}, format="json")
    session = c.post(f"{B}/sessions", {"service": yoga["id"], "resource": doc["id"], "starts_at": at(day, 18), "ends_at": at(day, 19),
                                       "capacity": 1}, format="json").json()
    listed = c.get(f"{B}/slots?service={yoga['id']}&date={day}").json()
    assert listed["kind"] == "class" and listed["sessions"][0]["seats_left"] == 1

    plan = c.post("/api/subscriptions/plans", {"name": "5 classes", "item": item["id"], "kind": "package", "interval": "none",
                                               "price_paise": 100000, "sessions_included": 1}, format="json").json()
    sub = c.post("/api/subscriptions/subscriptions", {"contact": str(p1.id), "plan": plan["id"]}, format="json").json()
    b1 = c.post(f"{B}/bookings", {"contact": str(p1.id), "session": session["id"], "subscription_id": sub["id"]}, format="json")
    assert b1.status_code == 201, b1.content
    assert c.post(f"{B}/bookings", {"contact": str(p2.id), "session": session["id"]}, format="json").status_code == 400  # full
    assert c.post(f"{B}/bookings", {"contact": str(p2.id), "service": yoga["id"], "starts_at": at(day, 18)},
                  format="json").status_code == 400  # classes are booked by session

    bid = b1.json()["id"]
    assert c.post(f"{B}/bookings/{bid}/check-in").json()["status"] == "checked_in"
    assert c.post(f"{B}/bookings/{bid}/no-show").status_code == 400
    assert c.post(f"{B}/bookings/{bid}/complete").json()["status"] == "completed"
    assert c.get(f"/api/subscriptions/subscriptions/{sub['id']}").json()["sessions_left"] == 0
    assert c.get(f"{B}/bookings?from={day}&to={day}").json()["results"][0]["id"] == bid

    assert c.delete(f"{B}/sessions/{session['id']}").status_code == 400  # has bookings
    assert c.post(f"{B}/sessions/{session['id']}/cancel").json()["status"] == "cancelled"


@pytest.mark.django_db
def test_staff_book_a_salesperson_with_no_timings_at_any_free_time(clinic):
    a, c, p1, p2, item, _, _, day = clinic
    rep = c.post(f"{B}/resources", {"name": "Rep"}, format="json").json()  # no availability rows
    call = c.post(f"{B}/services", {"item": item["id"], "duration_min": 30, "resource_ids": [rep["id"]], "online_bookable": False},
                  format="json").json()
    book = lambda p, hh, mm=0, **kw: c.post(f"{B}/bookings", {"contact": str(p.id), "service": call["id"], "resource": rep["id"],
                                                              "starts_at": at(day, hh, mm), **kw}, format="json")
    first = book(p1, 19, 30, notes="Price list")
    assert first.status_code == 201, first.content
    assert first.json()["ends_at"].startswith(f"{day}T20:00") and first.json()["notes"] == "Price list"
    assert book(p2, 19, 45).status_code == 400  # still no double booking
    assert book(p2, 21, source="ai").status_code == 400  # only staff skip the timings
    assert book(p2, 21).status_code == 201
