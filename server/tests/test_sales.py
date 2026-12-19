"""L3 Sales/POS: shifts, orders priced with add-ons and GST, payments, completion moves stock and posts an invoice, kitchen."""

import pytest

from core.models import Address, Contact, Tenant
from core.tenancy import tenant_context
from modules.accounting.models import Document, Payment as BookPayment

from .conftest import client_for

S = "/api/sales"


@pytest.fixture
def shop(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        Tenant.objects.filter(id=a.id).update(state_code="24")
        buyer = Contact.objects.create(tenant=a, name="Dealer", gstin="27AAAAA0000A1Z5")
        Address.objects.create(tenant=a, contact=buyer, line1="1", city="Pune", state_code="27")
    c = client_for(ua, a)
    wh = c.post("/api/inventory/warehouses", {"name": "Shop", "is_default": True}, format="json").json()
    tea = c.post("/api/items", {"name": "Tea", "sale_price_paise": 2000, "gst_rate_bp": 500, "track_stock": True}, format="json").json()
    extra = c.post("/api/item-options", {"item": tea["id"], "group_name": "Add", "name": "Ginger", "price_delta_paise": 500},
                   format="json").json()
    c.post("/api/inventory/moves", {"item": tea["id"], "warehouse": wh["id"], "qty": "10", "kind": "opening", "unit_cost_paise": 800},
           format="json")
    reg = c.post(f"{S}/registers", {"name": "Counter", "warehouse_id": wh["id"]}, format="json").json()
    return a, ua, c, wh, tea, extra, reg, buyer


@pytest.mark.django_db
def test_pos_sale_moves_stock_and_posts_invoice(shop):
    a, _, c, wh, tea, extra, reg, _ = shop
    assert c.post(f"{S}/orders", {"register": reg["id"], "lines": [{"item": tea["id"]}]}, format="json").status_code == 400  # no shift
    shift = c.post(f"{S}/shifts", {"register": reg["id"], "opening_cash_paise": 10000}, format="json").json()
    assert c.post(f"{S}/shifts", {"register": reg["id"], "opening_cash_paise": 0}, format="json").status_code == 400

    order = c.post(f"{S}/orders", {"register": reg["id"], "lines": [{"item": tea["id"], "qty": "2", "options": [extra["id"]]}]},
                   format="json")
    assert order.status_code == 201, order.content
    order = order.json()
    assert order["number"].startswith("SO/") and order["shift"] == shift["id"]
    assert order["lines"][0]["rate_paise"] == 2500 and order["lines"][0]["chosen_options"][0]["name"] == "Ginger"
    assert (order["subtotal_paise"], order["tax_paise"], order["total_paise"]) == (5000, 250, 5250)

    oid = order["id"]
    assert c.post(f"{S}/orders/{oid}/complete").status_code == 400  # confirm first
    assert c.post(f"{S}/orders/{oid}/confirm").json()["status"] == "confirmed"
    assert c.post(f"{S}/orders/{oid}/pay", {"mode": "cash", "amount_paise": 6000}, format="json").status_code == 400  # over
    assert c.post(f"{S}/orders/{oid}/pay", {"mode": "cash", "amount_paise": 5000}, format="json").json()["payment_status"] == "partial"
    done = c.post(f"{S}/orders/{oid}/complete")
    assert done.status_code == 200 and done.json()["status"] == "completed"
    assert c.post(f"{S}/orders/{oid}/pay", {"mode": "upi", "amount_paise": 250}, format="json").json()["payment_status"] == "paid"

    levels = c.get(f"/api/inventory/levels?item={tea['id']}").json()["results"]
    assert float(levels[0]["on_hand"]) == 8
    with tenant_context(a.id):
        doc = Document.objects.get(ref_type="sales.order", ref_id=oid)
        assert (doc.status, doc.total_paise, doc.amount_paid_paise, doc.supply_type) == ("posted", 5250, 5250, "b2c")
        assert doc.contact.source == "walk_in" and doc.cgst_paise == doc.sgst_paise == 125
        assert sorted(BookPayment.objects.filter(ref_type="sales.payment").values_list("account__system_key", flat=True)) == ["bank", "cash"]

    closed = c.post(f"{S}/shifts/{shift['id']}/close", {"closing_cash_paise": 14900}, format="json").json()
    assert closed == {"expected_cash_paise": 15000, "closing_cash_paise": 14900, "difference_paise": -100}


@pytest.mark.django_db
def test_order_rules_and_kitchen(shop):
    a, _, c, wh, tea, _, _, buyer = shop
    order = c.post(f"{S}/orders", {"contact": str(buyer.id), "channel": "dealer", "lines": [{"item": tea["id"], "qty": "20"}]},
                   format="json").json()
    assert order["tax_paise"] == 2000  # another state: IGST 5% of 40000
    oid = order["id"]
    c.post(f"{S}/orders/{oid}/confirm")
    assert c.post(f"{S}/orders/{oid}/complete").status_code == 400  # only 10 in stock: nothing happens
    with tenant_context(a.id):
        assert not Document.objects.filter(ref_id=oid).exists()
    assert c.get(f"{S}/orders/{oid}").json()["status"] == "confirmed"

    resp = c.patch(f"{S}/orders/{oid}", {"lines": [{"item": tea["id"], "qty": "1"}]}, format="json").json()
    assert resp["total_paise"] == 2100 and len(resp["lines"]) == 1
    line = resp["lines"][0]["id"]
    assert c.patch(f"{S}/kitchen/{line}", {"kitchen_status": "preparing"}, format="json").status_code == 200
    assert [x["id"] for x in c.get(f"{S}/kitchen?kitchen_status=preparing").json()["results"]] == [line]
    c.post(f"{S}/orders/{oid}/pay", {"mode": "card", "amount_paise": 100}, format="json")
    assert c.post(f"{S}/orders/{oid}/cancel").status_code == 400  # has a payment
    assert c.delete(f"{S}/orders/{oid}").status_code == 400
    c.post(f"{S}/orders/{oid}/complete")
    with tenant_context(a.id):
        doc = Document.objects.get(ref_id=oid)
        assert (doc.contact_id, doc.supply_type, doc.igst_paise, doc.amount_paid_paise) == (buyer.id, "b2b", 100, 100)
