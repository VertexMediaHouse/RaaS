"""L3 Sites: public page and form without sign-in, leads, consent, no leak or overwrite of contacts; public booking page."""

import pytest
from rest_framework.test import APIClient

from core.models import Contact, Notification
from core.tenancy import tenant_context
from modules.crm.models import Deal

from .conftest import client_for
from .test_booking import at, clinic  # noqa: F401  (fixture)
from .test_core_api import results

S = "/api/sites"
FIELDS = [{"key": "name", "label": "Name", "type": "text", "required": True, "maps_to": "contact.name"},
          {"key": "mobile", "label": "Mobile", "type": "phone", "required": True, "maps_to": "contact.phone"},
          {"key": "plan", "label": "Plan", "type": "select", "options": ["Gold", "Silver"], "maps_to": "deal.title"}]


@pytest.mark.django_db
def test_public_form_makes_a_lead(two_tenants):
    a, ua, b, ub = two_tenants
    c, anon = client_for(ua, a), APIClient()
    page = c.post(f"{S}/pages", {"slug": "gym-join", "kind": "form", "title": "Join"}, format="json").json()
    assert c.post(f"{S}/forms", {"page": page["id"], "fields": [{"key": "x", "label": "X", "type": "text", "maps_to": "contact.gstin"}]},
                  format="json").status_code == 400
    form = c.post(f"{S}/forms", {"page": page["id"], "fields": FIELDS, "consent_text": "You may contact me", "notify_user_ids": [str(ua)]},
                  format="json")
    assert form.status_code == 201, form.content
    url = f"{S}/public/gym-join"
    assert anon.get(url).status_code == 404  # not published
    assert c.patch(f"{S}/pages/{page['id']}", {"published": True}, format="json").status_code == 200
    shown = anon.get(url).json()
    assert shown["title"] == "Join" and "maps_to" not in shown["forms"][0]["fields"][0]
    assert client_for(ub, b).post(f"{S}/pages", {"slug": "gym-join", "kind": "form", "title": "Copy", "published": True},
                                  format="json").status_code == 409  # slugs are global

    body = {"form": form.json()["id"], "consent": True, "utm": {"utm_source": "insta", "junk": "x"},
            "data": {"name": "Asha", "mobile": "98765 43210", "plan": "Gold", "extra": "dropped"}}
    assert anon.post(f"{url}/submit", {**body, "consent": False}, format="json").status_code == 400
    assert anon.post(f"{url}/submit", {**body, "data": {"name": "Asha", "mobile": "12"}}, format="json").status_code == 400
    assert anon.post(f"{url}/submit", {**body, "data": {**body["data"], "plan": "Iron"}}, format="json").status_code == 400
    assert anon.post(f"{url}/submit", {**body, "website": "http://spam"}, format="json").status_code == 201  # bot: nothing stored
    assert results(c.get(f"{S}/submissions")) == []
    assert anon.post(f"{url}/submit", body, format="json").json() == {"status": "received"}
    again = anon.post(f"{url}/submit", {**body, "data": {**body["data"], "name": "Mallory"}}, format="json")
    assert again.json() == {"status": "received"}

    subs = results(c.get(f"{S}/submissions"))
    assert len(subs) == 2 and subs[0]["utm"] == {"utm_source": "insta"} and "extra" not in subs[0]["data"]
    with tenant_context(a.id):
        contact = Contact.objects.get(phone="+919876543210")
        assert (contact.name, contact.source) == ("Asha", "site:gym-join")  # the second submission changed nothing
        assert [(d.title, d.source) for d in Deal.objects.filter(contact=contact)] == [("Gold", "site:gym-join")]
        assert Notification.objects.filter(user_id=ua, kind="form_submitted").count() == 2
    with tenant_context(b.id):
        assert not Contact.objects.exists()

    c.patch(f"{S}/pages/{page['id']}", {"slug": "gym-new"}, format="json")
    assert (anon.get(url).status_code, anon.get(f"{S}/public/gym-new").status_code) == (404, 200)
    assert c.delete(f"{S}/pages/{page['id']}").status_code == 204
    assert anon.get(f"{S}/public/gym-new").status_code == 404


@pytest.mark.django_db
def test_public_posts_are_rate_limited(two_tenants):
    codes = [APIClient().post(f"{S}/public/none/submit", {}, format="json").status_code for _ in range(11)]
    assert codes == [404] * 10 + [429]


@pytest.mark.django_db
def test_public_booking_page(clinic):  # noqa: F811
    a, c, _, _, _, doc, svc, day = clinic
    anon, url = APIClient(), "/api/booking/public/dr-a"
    page = c.post(f"{S}/pages", {"slug": "dr-a", "kind": "booking", "title": "Dr A", "published": True}, format="json")
    assert page.status_code == 201, page.content
    c.patch(f"/api/booking/services/{svc['id']}", {"online_bookable": False}, format="json")
    assert anon.get(f"{url}/services").json() == []
    body = {"service": svc["id"], "starts_at": at(day, 10), "name": "Ravi", "phone": "9876500000"}
    assert anon.post(f"{url}/book", body, format="json").status_code == 404
    c.patch(f"/api/booking/services/{svc['id']}", {"online_bookable": True}, format="json")
    assert [s["name"] for s in anon.get(f"{url}/services").json()] == ["Consult"]
    assert len(anon.get(f"{url}/slots?service={svc['id']}&date={day}&step=10").json()["slots"]) == 5
    assert anon.get(f"{url}/slots?service={svc['id']}&date=tomorrow").status_code == 400
    assert anon.get(f"{url}/slots?service=x&date={day}").status_code == 400
    booked = anon.post(f"{url}/book", body, format="json")
    assert booked.status_code == 201 and set(booked.json()) == {"status", "starts_at", "ends_at"}, booked.content
    assert anon.post(f"{url}/book", {**body, "phone": "9876500001"}, format="json").status_code == 400  # taken
    with tenant_context(a.id):
        assert [d.source for d in Deal.objects.filter(contact__phone="+919876500000")] == ["site:dr-a"]
        assert not Contact.objects.filter(phone="+919876500001").exists()  # a failed booking leaves nothing behind


@pytest.mark.django_db
def test_cancelled_class_seat_can_be_booked_again(clinic):  # noqa: F811
    _, c, p1, _, _, doc, svc, day = clinic
    c.patch(f"/api/booking/services/{svc['id']}", {"capacity": 5}, format="json")
    session = c.post("/api/booking/sessions", {"service": svc["id"], "resource": doc["id"], "starts_at": at(day, 18), "ends_at": at(day, 19),
                                               "capacity": 5}, format="json").json()
    book = lambda: c.post("/api/booking/bookings", {"contact": str(p1.id), "session": session["id"]}, format="json")  # noqa: E731
    first = book().json()
    assert book().status_code == 400
    c.post(f"/api/booking/bookings/{first['id']}/cancel")
    assert book().json()["status"] == "booked"


def test_landing_content_shape_and_domain_stays_pending(two_tenants):
    """The website editor saves sections and a domain into page content. Domain: cleaned, always pending (no DNS check yet)."""
    a, ua, _, _ = two_tenants
    c = client_for(ua, a)
    p = c.post(f"{S}/pages", {"slug": "a-home", "kind": "landing", "title": "A", "content": {
        "headline": "Steel bottles", "sections": [{"title": "About", "body": "Since 1990", "on": False}, {"title": " Contact "}],
        "domain": {"name": "https://www.AShop.in/", "status": "connected"}}}, format="json")
    assert p.status_code == 201, p.json()
    body = p.json()["content"]
    assert body["sections"] == [{"id": "0", "title": "About", "body": "Since 1990", "on": False}, {"id": "1", "title": "Contact", "body": "", "on": True}]
    assert body["domain"] == {"name": "ashop.in", "status": "pending"}
    for bad in ({"domain": {"name": "not a domain"}}, {"sections": [{"body": "no title"}]}, {"headline": 5}, []):
        assert c.patch(f"{S}/pages/{p.json()['id']}", {"content": bad}, format="json").status_code == 400, bad
    assert "domain" not in c.patch(f"{S}/pages/{p.json()['id']}", {"content": {"domain": None}}, format="json").json()["content"]
