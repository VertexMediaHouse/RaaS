"""L3 Events: listings from CSV, registrations, leads. L3 Marketplace: two businesses, who sees and changes what."""

import datetime

import pytest
from django.core.management import CommandError, call_command
from django.utils import timezone

from core import jobs
from core.models import Contact, Notification
from core.tenancy import tenant_context
from modules.crm.models import Deal
from modules.events.models import Listing

from .conftest import client_for, make_tenant, set_role
from .test_core_api import add_member, results

E, M = "/api/events", "/api/marketplace"


@pytest.mark.django_db
def test_event_listing_registration_and_leads(two_tenants, tmp_path):
    a, ua, b, ub = two_tenants
    f = tmp_path / "l.csv"
    future = timezone.localdate() + datetime.timedelta(days=20)
    f.write_text(f"external_id,title,starts_at,city,fee_rupees\n1,Expo,{future} 10:00,Surat,499.50\n2,Old fair,2020-01-01,Surat,\n", encoding="utf-8")
    set_role("raas_owner")  # listings are platform data: the command runs as the owner
    call_command("load_listings", str(f), verbosity=0)
    call_command("load_listings", str(f), verbosity=0)
    assert Listing.objects.count() == 2
    f.write_text("external_id,title,starts_at\n3,Good,2027-01-01 10:00\n4,Bad,soon\n", encoding="utf-8")
    with pytest.raises(CommandError, match="Row 2"):
        call_command("load_listings", str(f))
    assert Listing.objects.count() == 2

    set_role("raas_app")
    c = client_for(ua, a)
    [expo] = results(c.get(f"{E}/listings?city=Surat"))
    assert expo["title"] == "Expo" and expo["fee_paise"] == 49950
    assert len(results(c.get(f"{E}/listings?past=1"))) == 2
    assert c.post(f"{E}/listings", {"title": "x"}, format="json").status_code == 405
    reg = c.post(f"{E}/registrations", {"listing": expo["id"]}, format="json").json()
    assert c.post(f"{E}/registrations", {"listing": expo["id"]}, format="json").status_code == 400
    assert c.patch(f"{E}/registrations/{reg['id']}", {"attendee_user_ids": [str(ub)]}, format="json").status_code == 400
    assert c.patch(f"{E}/registrations/{reg['id']}", {"status": "registered", "attendee_user_ids": [str(ua)]}, format="json").json()["registered_at"]
    assert c.post(f"{E}/registrations/{reg['id']}/leads", {"name": "No way to reach"}, format="json").status_code == 400
    assert c.post(f"{E}/registrations/{reg['id']}/leads", {"name": "Meena", "phone": "9876511111"}, format="json").json()["created"]
    with tenant_context(a.id):
        assert Deal.objects.get(contact__name="Meena").source == f"events:{expo['id']}"
    assert c.get(f"{E}/registrations/{reg['id']}").json()["leads_captured"] == 1
    assert results(client_for(ub, b).get(f"{E}/registrations")) == []


@pytest.mark.django_db
def test_marketplace_between_two_businesses(two_tenants):
    a, ua, b, ub = two_tenants
    uc = add_member(b)
    other = make_tenant("C Traders", uc)
    buyer, seller, third = client_for(ua, a), client_for(ub, b), client_for(uc, other)
    need = {"title": "500 chairs", "budget_min_paise": 100, "budget_max_paise": 5000000}
    assert buyer.post(f"{M}/requirements", need, format="json").status_code == 400  # no profile yet
    for c, name in ((buyer, "A Traders"), (seller, "B Furniture"), (third, "C")):
        assert c.put(f"{M}/profile", {"display_name": name, "gstin_verified": True}, format="json").json()["gstin_verified"] is False
    assert buyer.post(f"{M}/requirements", {**need, "budget_max_paise": 1}, format="json").status_code == 400
    req = buyer.post(f"{M}/requirements", need, format="json").json()

    [seen] = results(seller.get(f"{M}/requirements"))
    assert seen["buyer"] == "A Traders" and seen["buyer_verified"] is False and seen["mine"] is False and "posted_by" not in seen
    assert results(seller.get(f"{M}/requirements?mine=1")) == []
    assert seller.patch(f"{M}/requirements/{req['id']}", {"title": "hijack"}, format="json").status_code == 403
    assert buyer.post(f"{M}/responses", {"requirement": req["id"], "message": "me"}, format="json").status_code == 400
    sent = seller.post(f"{M}/responses", {"requirement": req["id"], "message": "We make them", "price_paise": 4500000}, format="json")
    assert sent.status_code == 201, sent.content
    resp = sent.json()
    assert seller.post(f"{M}/responses", {"requirement": req["id"], "message": "again"}, format="json").status_code == 400
    assert results(third.get(f"{M}/responses")) == []  # only the two parties see it
    assert third.post(f"{M}/messages", {"response": resp["id"], "body": "psst"}, format="json").status_code == 400
    [got] = results(buyer.get(f"{M}/responses"))
    assert (got["seller"], got["requirement_title"], got["mine"]) == ("B Furniture", "500 chairs", False)
    with tenant_context(a.id):
        assert Contact.objects.get(is_vendor=True).name == "B Furniture"
        assert Notification.objects.filter(user_id=ua, kind="marketplace_response").count() == 1
    with tenant_context(b.id):
        deal = Deal.objects.get()
        assert (deal.contact.name, deal.value_paise) == ("A Traders", 4500000)

    assert seller.post(f"{M}/responses/{resp['id']}/accept").status_code == 403  # the buyer decides
    assert buyer.patch(f"{M}/responses/{resp['id']}", {"price_paise": 1}, format="json").status_code == 403
    assert buyer.delete(f"{M}/requirements/{req['id']}").status_code == 400
    assert buyer.post(f"{M}/responses/{resp['id']}/accept").json()["status"] == "accepted"
    assert buyer.post(f"{M}/responses/{resp['id']}/decline").status_code == 400
    assert seller.patch(f"{M}/responses/{resp['id']}", {"price_paise": 1}, format="json").status_code == 400

    yesterday = timezone.localdate() - datetime.timedelta(days=1)
    buyer.patch(f"{M}/requirements/{req['id']}", {"closes_on": str(yesterday)}, format="json")
    jobs.run(tenants=[b.id], only=["marketplace.close_requirements"])
    assert buyer.get(f"{M}/requirements/{req['id']}").json()["status"] == "open"  # another business's job leaves it alone
    assert jobs.run(tenants=[a.id], only=["marketplace.close_requirements"]) == 0
    assert buyer.get(f"{M}/requirements/{req['id']}").json()["status"] == "closed"
    assert results(seller.get(f"{M}/requirements")) == []
    [mine] = results(seller.get(f"{M}/responses"))  # still there after the requirement closed
    assert mine["requirement_title"] is None
    assert seller.post(f"{M}/messages", {"response": resp["id"], "body": "Delivery on Monday"}, format="json").status_code == 201
    assert buyer.post(f"{M}/messages", {"response": resp["id"], "body": "Good"}, format="json").status_code == 201
    chat = results(buyer.get(f"{M}/messages?response={resp['id']}"))
    assert [(m["sender"], m["mine"]) for m in chat] == [("B Furniture", False), ("A Traders", True)] and "sender_user_id" not in chat[0]
    with tenant_context(a.id):
        assert Notification.objects.filter(user_id=ua, kind="marketplace_message").count() == 1
