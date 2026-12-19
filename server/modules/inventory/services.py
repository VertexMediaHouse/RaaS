"""Stock moves. Every change of stock goes through move(): append-only ledger row, cached level, weighted-average cost
per item and warehouse (owner decision), lot/serial rules. Stock may not go below zero (not decided otherwise)."""

from decimal import Decimal

from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core import approvals, gst
from core.events import record
from core.numbering import next_number

from .models import ItemSetting, Lot, PurchaseOrder, PurchaseOrderLine, Serial, StockLevel, StockMove, Warehouse


def default_warehouse(tenant_id):
    wh = Warehouse.objects.filter(tenant_id=tenant_id).order_by("-is_default", "created_at").first()
    return wh or Warehouse.objects.create(tenant_id=tenant_id, name="Main", is_default=True)


def on_hand(item, warehouse, lot=None, *, any_lot=False):
    qs = StockLevel.objects.filter(item=item, warehouse=warehouse)
    if not any_lot:
        qs = qs.filter(lot=lot)
    return sum((lv.on_hand for lv in qs), Decimal(0))


def move(tenant_id, *, item, warehouse, qty, kind, unit_cost_paise=None, lot=None, serial=None, ref_type="", ref_id=None,
         moved_at=None, source_event=None):
    qty = Decimal(str(qty))
    if not item.track_stock:
        raise ValidationError({"item": f"{item.name} does not track stock"})
    if qty == 0:
        raise ValidationError({"qty": "Quantity cannot be zero"})
    if item.tracking == "batch" and lot is None:
        raise ValidationError({"lot": f"{item.name} is tracked by batch: give a lot"})
    if item.tracking == "serial":
        if serial is None or abs(qty) != 1:
            raise ValidationError({"serial": f"{item.name} is tracked by serial: one serial per move, qty 1"})
        if qty > 0 and serial.warehouse_id:
            raise ValidationError({"serial": f"Serial {serial.serial_no} is already in stock"})
        if qty < 0 and serial.warehouse_id != warehouse.id:
            raise ValidationError({"serial": f"Serial {serial.serial_no} is not in {warehouse.name}"})
    if lot and qty > 0 and item.has_expiry and lot.expires_on is None:
        raise ValidationError({"lot": f"{item.name} has expiry: the lot needs an expiry date"})

    setting, _ = ItemSetting.objects.select_for_update().get_or_create(tenant_id=tenant_id, item=item, warehouse=warehouse)
    level, _ = StockLevel.objects.select_for_update().get_or_create(tenant_id=tenant_id, item=item, warehouse=warehouse, lot=lot)
    if qty < 0:
        if level.on_hand + qty < 0:
            raise ValidationError({"qty": f"Only {level.on_hand.normalize():f} of {item.name} in {warehouse.name}"})
        cost = setting.avg_cost_paise
    else:
        cost = setting.avg_cost_paise if unit_cost_paise is None else unit_cost_paise
        total = on_hand(item, warehouse, any_lot=True)
        setting.avg_cost_paise = cost if total <= 0 else gst.rnd((total * setting.avg_cost_paise + qty * cost) / (total + qty))
        setting.save(update_fields=["avg_cost_paise", "updated_at"])
    level.on_hand += qty
    level.save(update_fields=["on_hand", "updated_at"])
    if serial:
        if qty > 0:
            serial.status, serial.warehouse = "in_stock", warehouse
        else:  # a transfer's second row puts it back in stock
            serial.status, serial.warehouse = {"delivery": "sold", "transfer": "in_stock"}.get(kind, "scrapped"), None
        serial.save(update_fields=["status", "warehouse"])
    return StockMove.objects.create(tenant_id=tenant_id, item=item, warehouse=warehouse, lot=lot, serial=serial, qty=qty, kind=kind,
                                    unit_cost_paise=cost, ref_type=ref_type, ref_id=ref_id, source_event=source_event,
                                    moved_at=moved_at or timezone.now())


def transfer(tenant_id, *, item, source, target, qty, lot=None, serial=None, user_id=None):
    if source == target:
        raise ValidationError({"to": "Choose another warehouse"})
    out = move(tenant_id, item=item, warehouse=source, qty=-Decimal(str(qty)), kind="transfer", lot=lot, serial=serial)
    move(tenant_id, item=item, warehouse=target, qty=Decimal(str(qty)), kind="transfer", lot=lot, serial=serial,
         unit_cost_paise=out.unit_cost_paise, ref_type="inventory.stockmove", ref_id=out.id)
    return out


def lot_for(tenant_id, item, lot_no, expires_on=None):
    if not lot_no:
        return None
    lot, created = Lot.objects.get_or_create(tenant_id=tenant_id, item=item, lot_no=lot_no, defaults={"expires_on": expires_on})
    if not created and expires_on and lot.expires_on != expires_on:
        raise ValidationError({"expires_on": f"Lot {lot_no} already has expiry {lot.expires_on}"})
    return lot


# ---------------------------------------------------------------- purchase orders


def po_totals(po):
    """Estimate with a CGST+SGST split. The vendor's bill (accounting) is the tax document."""
    sub = tax = 0
    for ln in PurchaseOrderLine.objects.filter(purchase_order=po):
        t = gst.line(qty=ln.qty, rate_paise=ln.rate_paise, gst_rate_bp=ln.gst_rate_bp)
        sub += t["taxable_paise"]
        tax += t["cgst_paise"] + t["sgst_paise"]
    po.subtotal_paise, po.tax_paise, po.total_paise = sub, tax, sub + tax
    po.save(update_fields=["subtotal_paise", "tax_paise", "total_paise", "updated_at"])


def new_po_number(tenant_id):
    return next_number(tenant_id, "inventory.purchase_order", prefix="PO")


def send_po(po, *, user_id=None):
    """Draft -> sent, unless a purchase_order approval rule applies: then it waits (handlers.po_decided)."""
    if po.status != "draft":
        raise ValidationError(f"Purchase order is {po.status}")
    if not po.lines.exists():
        raise ValidationError("Add at least one line")
    if po.approval_id:
        raise ValidationError("Waiting for approval")
    approval = approvals.request(po.tenant_id, kind="purchase_order", title=f"Purchase order {po.number}", ref_type="inventory.purchase_order",
                                 ref_id=po.id, amount_paise=po.total_paise, requested_by=user_id)
    if approval:
        PurchaseOrder.objects.filter(id=po.id).update(approval_id=approval.id)
        return approval
    mark_po_sent(po, user_id=user_id)
    return None


def mark_po_sent(po, *, user_id=None):
    po.status, po.ordered_on = "sent", po.ordered_on or timezone.localdate()
    po.save(update_fields=["status", "ordered_on", "updated_at"])
    record(tenant_id=po.tenant_id, module="inventory", type="purchase_order_sent", contact=po.vendor, actor_user_id=user_id,
           payload={"purchase_order_id": str(po.id), "number": po.number, "total_paise": po.total_paise})


def receive_po(po, receipts, *, user_id=None):
    """receipts: [{line, qty, lot_no?, expires_on?, serials?: [...]}]. Moves stock in at the PO rate."""
    if po.status not in ("sent", "partial"):
        raise ValidationError(f"Purchase order is {po.status}")
    value = 0
    for r in receipts:
        ln, qty = r["line"], Decimal(str(r["qty"]))
        if ln.purchase_order_id != po.id or qty <= 0 or ln.received_qty + qty > ln.qty:
            raise ValidationError({"lines": f"{ln.item.name}: receive more than 0 and at most {ln.qty - ln.received_qty:f}"})
        lot = lot_for(po.tenant_id, ln.item, r.get("lot_no"), r.get("expires_on"))
        common = dict(item=ln.item, warehouse=po.warehouse, kind="receipt", unit_cost_paise=ln.rate_paise, lot=lot,
                      ref_type="inventory.purchase_order", ref_id=po.id)
        if ln.item.tracking == "serial":
            serials = r.get("serials") or []
            if len(serials) != qty:
                raise ValidationError({"serials": f"{ln.item.name}: give {qty:f} serial numbers"})
            for no in serials:
                s = Serial.objects.create(tenant_id=po.tenant_id, item=ln.item, serial_no=no, lot=lot)
                move(po.tenant_id, qty=1, serial=s, **common)
        else:
            move(po.tenant_id, qty=qty, **common)
        ln.received_qty += qty
        ln.save(update_fields=["received_qty"])
        value += gst.rnd(qty * ln.rate_paise)
    po.status = "partial" if PurchaseOrderLine.objects.filter(purchase_order=po, received_qty__lt=F("qty")).exists() else "received"
    po.save(update_fields=["status", "updated_at"])
    record(tenant_id=po.tenant_id, module="inventory", type="goods_received", contact=po.vendor, actor_user_id=user_id,
           payload={"purchase_order_id": str(po.id), "number": po.number, "value_paise": value})
    return po


# ---------------------------------------------------------------- deliveries and production


def dispatch(delivery, *, user_id=None):
    if delivery.status not in ("pending", "packed"):
        raise ValidationError(f"Delivery is {delivery.status}")
    if not delivery.lines.exists():
        raise ValidationError("Add at least one line")
    for ln in delivery.lines.select_related("item", "lot", "serial"):
        move(delivery.tenant_id, item=ln.item, warehouse=delivery.warehouse, qty=-ln.qty, kind="delivery", lot=ln.lot, serial=ln.serial,
             ref_type="inventory.delivery", ref_id=delivery.id)
    delivery.status, delivery.dispatched_at = "dispatched", timezone.now()
    delivery.save(update_fields=["status", "dispatched_at", "updated_at"])
    record(tenant_id=delivery.tenant_id, module="inventory", type="delivery_dispatched", contact=delivery.contact, actor_user_id=user_id,
           payload={"delivery_id": str(delivery.id), "ref_type": delivery.ref_type, "ref_id": str(delivery.ref_id) if delivery.ref_id else None})


def return_delivery(delivery, *, user_id=None):
    if delivery.status not in ("dispatched", "delivered"):
        raise ValidationError(f"Delivery is {delivery.status}")
    for ln in delivery.lines.select_related("item", "lot", "serial"):
        out = StockMove.objects.filter(ref_type="inventory.delivery", ref_id=delivery.id, item=ln.item, lot=ln.lot, serial=ln.serial).first()
        move(delivery.tenant_id, item=ln.item, warehouse=delivery.warehouse, qty=ln.qty, kind="return", lot=ln.lot, serial=ln.serial,
             unit_cost_paise=out.unit_cost_paise if out else None, ref_type="inventory.delivery", ref_id=delivery.id)
    delivery.status = "returned"
    delivery.save(update_fields=["status", "updated_at"])
    record(tenant_id=delivery.tenant_id, module="inventory", type="delivery_returned", contact=delivery.contact, actor_user_id=user_id,
           payload={"delivery_id": str(delivery.id)})


def complete_production(run, *, user_id=None):
    """Consume components (with scrap) at average cost; the output's cost is what was consumed per unit made."""
    if run.status not in ("planned", "in_progress"):
        raise ValidationError(f"Production is {run.status}")
    factor, cost = Decimal(run.qty) / Decimal(run.bom.output_qty), 0
    for bl in run.bom.lines.select_related("component"):
        need = (bl.qty * factor * (1 + Decimal(bl.scrap_bp) / 10000)).quantize(Decimal("0.001"))
        out = move(run.tenant_id, item=bl.component, warehouse=run.warehouse, qty=-need, kind="production_out",
                   ref_type="inventory.production", ref_id=run.id)
        cost += gst.rnd(need * out.unit_cost_paise)
    move(run.tenant_id, item=run.bom.item, warehouse=run.warehouse, qty=run.qty, kind="production_in",
         unit_cost_paise=gst.rnd(Decimal(cost) / Decimal(run.qty)), ref_type="inventory.production", ref_id=run.id)
    run.status, run.done_at = "done", timezone.now()
    run.started_at = run.started_at or run.done_at
    run.save(update_fields=["status", "done_at", "started_at", "updated_at"])
    record(tenant_id=run.tenant_id, module="inventory", type="production_done", actor_user_id=user_id,
           payload={"production_id": str(run.id), "item_id": str(run.bom.item_id), "qty": str(run.qty), "cost_paise": cost})
    return run
