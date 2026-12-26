"""L3 Inventory: moves with weighted-average cost, no negative stock, lots/serials, transfers, purchase orders with approval
and receipts, deliveries, production from a BOM, reorder alerts."""

from decimal import Decimal

import pytest
from django.utils import timezone

from core import jobs
from core.models import ApprovalRule, Contact, Notification
from core.tenancy import tenant_context
from modules.inventory.models import ItemSetting, StockLevel, StockMove

from .conftest import client_for

INV = "/api/inventory"


@pytest.fixture
def stock(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        vendor = Contact.objects.create(tenant=a, name="Vendor", is_vendor=True)
        buyer = Contact.objects.create(tenant=a, name="Buyer")
    c = client_for(ua, a)
    wh = c.post(f"{INV}/warehouses", {"name": "Main", "is_default": True}, format="json").json()
    wh2 = c.post(f"{INV}/warehouses", {"name": "Shop"}, format="json").json()
    item = c.post("/api/items", {"name": "Chair", "track_stock": True, "gst_rate_bp": 1800}, format="json").json()
    return a, ua, c, wh, wh2, item, vendor, buyer


def mv(c, item, wh, qty, kind="adjustment", **extra):
    return c.post(f"{INV}/moves", {"item": item["id"], "warehouse": wh["id"], "qty": qty, "kind": kind, **extra}, format="json")


def on_hand(c, item, wh):
    rows = c.get(f"{INV}/levels?item={item['id']}&warehouse={wh['id']}").json()["results"]
    return sum(Decimal(x["on_hand"]) for x in rows)


def avg(c, item, wh):
    return c.get(f"{INV}/item-settings?item={item['id']}&warehouse={wh['id']}").json()["results"][0]["avg_cost_paise"]


@pytest.mark.django_db
def test_weighted_average_and_no_negative_stock(stock):
    a, _, c, wh, wh2, item, *_ = stock
    assert mv(c, item, wh, "10", "opening", unit_cost_paise=1000).status_code == 201
    assert mv(c, item, wh, "10", unit_cost_paise=2000).status_code == 201
    assert avg(c, item, wh) == 1500
    out = mv(c, item, wh, "-5")
    assert out.status_code == 201 and out.json()["unit_cost_paise"] == 1500  # out at average, average unchanged
    assert avg(c, item, wh) == 1500 and on_hand(c, item, wh) == 15
    assert mv(c, item, wh, "-16").status_code == 400
    assert mv(c, item, wh, "-1", "opening").status_code == 400

    resp = c.post(f"{INV}/moves/transfer", {"item": item["id"], "from": wh["id"], "to": wh2["id"], "qty": "5"}, format="json")
    assert resp.status_code == 201, resp.content
    assert on_hand(c, item, wh) == 10 and on_hand(c, item, wh2) == 5 and avg(c, item, wh2) == 1500

    service = c.post("/api/items", {"name": "Repair", "kind": "service"}, format="json").json()
    assert mv(c, service, wh, "1").status_code == 400  # not stock-tracked
    with tenant_context(a.id):
        assert StockMove.objects.filter(item_id=item["id"]).count() == 5  # 2 in, 1 out, transfer = 2 rows


@pytest.mark.django_db
def test_batch_expiry_and_serials(stock):
    _, _, c, wh, wh2, *_ = stock
    med = c.post("/api/items", {"name": "Syrup", "track_stock": True, "tracking": "batch", "has_expiry": True}, format="json").json()
    assert mv(c, med, wh, "5").status_code == 400  # needs a lot
    assert mv(c, med, wh, "5", lot_no="B1").status_code == 400  # needs an expiry
    assert mv(c, med, wh, "5", lot_no="B1", expires_on="2027-06-30").status_code == 201
    assert mv(c, med, wh, "-6", lot_no="B1").status_code == 400
    assert mv(c, med, wh, "-2", lot_no="B1").status_code == 201
    assert on_hand(c, med, wh) == 3

    phone = c.post("/api/items", {"name": "Phone", "track_stock": True, "tracking": "serial"}, format="json").json()
    assert mv(c, phone, wh, "2", serial_no="S1").status_code == 400  # one serial, qty 1
    assert mv(c, phone, wh, "1", serial_no="S1").status_code == 201
    assert mv(c, phone, wh2, "1", serial_no="S1").status_code == 400  # already in stock
    resp = c.post(f"{INV}/moves/transfer", {"item": phone["id"], "from": wh["id"], "to": wh2["id"], "qty": "1", "serial_no": "S1"},
                  format="json")
    assert resp.status_code == 201, resp.content
    serial = c.get(f"{INV}/serials?item={phone['id']}").json()["results"][0]
    assert serial["status"] == "in_stock" and serial["warehouse"] == wh2["id"]
    assert mv(c, phone, wh, "-1", serial_no="S1").status_code == 400  # not in that warehouse


@pytest.mark.django_db
def test_purchase_order_approval_and_receipts(stock):
    a, ua, c, wh, _, item, vendor, _ = stock
    with tenant_context(a.id):
        ApprovalRule.objects.create(tenant=a, kind="purchase_order", min_amount_paise=100000)
    po = c.post(f"{INV}/purchase-orders", {"vendor": str(vendor.id), "lines": [{"item": item["id"], "qty": "10", "rate_paise": 20000}]},
                format="json")
    assert po.status_code == 201, po.content
    po = po.json()
    assert po["number"].startswith("PO/") and po["warehouse"] == wh["id"]
    assert (po["subtotal_paise"], po["tax_paise"], po["total_paise"]) == (200000, 36000, 236000)

    line = po["lines"][0]["id"]
    assert c.post(f"{INV}/purchase-orders/{po['id']}/receive", {"lines": [{"line": line, "qty": "1"}]}, format="json").status_code == 400
    resp = c.post(f"{INV}/purchase-orders/{po['id']}/send")
    assert resp.status_code == 202
    assert c.patch(f"{INV}/purchase-orders/{po['id']}", {"expected_on": "2026-12-30"}, format="json").status_code == 400
    assert c.post(f"/api/approvals/{resp.json()['approval']}/decide", {"status": "approved"}, format="json").status_code == 200
    assert c.get(f"{INV}/purchase-orders/{po['id']}").json()["status"] == "sent"

    rec = lambda q: c.post(f"{INV}/purchase-orders/{po['id']}/receive", {"lines": [{"line": line, "qty": q}]}, format="json")  # noqa: E731
    assert rec("4").json()["status"] == "partial"
    assert rec("7").status_code == 400  # more than ordered
    assert rec("6").json()["status"] == "received"
    assert on_hand(c, item, wh) == 10 and avg(c, item, wh) == 20000
    with tenant_context(a.id):
        from core.models import TimelineEvent
        assert TimelineEvent.objects.filter(module="inventory", type="goods_received").count() == 2


@pytest.mark.django_db
def test_delivery_dispatch_and_return(stock):
    _, _, c, wh, _, item, _, buyer = stock
    mv(c, item, wh, "3", "opening", unit_cost_paise=500)
    d = c.post(f"{INV}/deliveries", {"contact": str(buyer.id), "lines": [{"item": item["id"], "qty": "5"}]}, format="json").json()
    assert c.post(f"{INV}/deliveries/{d['id']}/dispatch").status_code == 400  # only 3 on hand
    assert c.patch(f"{INV}/deliveries/{d['id']}", {"lines": [{"item": item["id"], "qty": "2"}]}, format="json").status_code == 200
    resp = c.post(f"{INV}/deliveries/{d['id']}/dispatch")
    assert resp.status_code == 200 and resp.json()["status"] == "dispatched"
    assert on_hand(c, item, wh) == 1
    assert c.patch(f"{INV}/deliveries/{d['id']}", {"lines": []}, format="json").status_code == 400
    assert c.post(f"{INV}/deliveries/{d['id']}/returned").json()["status"] == "returned"
    assert on_hand(c, item, wh) == 3 and avg(c, item, wh) == 500


@pytest.mark.django_db
def test_production_consumes_components(stock):
    _, _, c, wh, _, item, *_ = stock
    wood = c.post("/api/items", {"name": "Wood", "track_stock": True}, format="json").json()
    mv(c, wood, wh, "100", "opening", unit_cost_paise=100)
    bom = c.post(f"{INV}/boms", {"item": item["id"], "lines": [{"component": wood["id"], "qty": "4", "scrap_bp": 2500}]},
                 format="json").json()
    run = c.post(f"{INV}/productions", {"bom": bom["id"], "qty": "2", "warehouse": wh["id"]}, format="json").json()
    resp = c.post(f"{INV}/productions/{run['id']}/complete")
    assert resp.status_code == 200 and resp.json()["status"] == "done"
    assert on_hand(c, wood, wh) == 90  # 2 x 4 x 1.25
    assert on_hand(c, item, wh) == 2 and avg(c, item, wh) == 500  # 10 wood x 100 / 2 chairs
    assert c.post(f"{INV}/productions/{run['id']}/complete").status_code == 400


@pytest.mark.django_db
def test_reorder_alert_once(stock):
    a, ua, c, wh, _, item, *_ = stock
    mv(c, item, wh, "2", "opening", unit_cost_paise=100)
    with tenant_context(a.id):
        ItemSetting.objects.filter(item_id=item["id"], warehouse_id=wh["id"]).update(reorder_level=5, reorder_qty=20)
    for _ in range(2):
        jobs.run(timezone.now(), only=["inventory.reorder_alerts"], tenants=[a.id])
    with tenant_context(a.id):
        assert Notification.objects.filter(kind="inventory.reorder", user_id=ua).count() == 1
        assert StockLevel.objects.filter(item_id=item["id"]).count() == 1


@pytest.mark.django_db
def test_stock_rows(stock, two_tenants):
    a, _, c, wh, wh2, item, _, buyer = stock
    mv(c, item, wh, "10", "opening", unit_cost_paise=100)
    mv(c, item, wh2, "4", "opening", unit_cost_paise=100)
    with tenant_context(a.id):
        ItemSetting.objects.filter(item_id=item["id"], warehouse_id=wh["id"]).update(reorder_level=8)
    d = c.post(f"{INV}/deliveries", {"contact": str(buyer.id), "lines": [{"item": item["id"], "qty": "3"}]}, format="json").json()
    c.post(f"{INV}/deliveries/{d['id']}/dispatch")
    rows = {r["warehouse_name"]: r for r in c.get(f"{INV}/stock").json()}
    main = rows["Main"]
    assert (Decimal(main["on_hand"]), Decimal(main["reorder_level"]), main["value_paise"], Decimal(main["sold_30d"])) == (7, 8, 700, 3)
    assert Decimal(rows["Shop"]["on_hand"]) == 4 and rows["Shop"]["reorder_level"] is None and Decimal(rows["Shop"]["sold_30d"]) == 0
    assert client_for(two_tenants[3], two_tenants[2]).get(f"{INV}/stock").json() == []  # tenant B sees none of it
