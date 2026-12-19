from decimal import Decimal

from core.events import on
from core.models import Item

from .models import Lot, PurchaseOrder, Serial, Warehouse
from .services import default_warehouse, mark_po_sent, move


@on("core.approval_decided")
def purchase_order_decided(event):
    """Approved: the order is sent. Rejected: it goes back to draft (approval cleared) for the requester to change."""
    p = event.payload
    if p.get("ref_type") != "inventory.purchase_order":
        return
    po = PurchaseOrder.objects.filter(id=p["ref_id"], status="draft").first()
    if not po:
        return
    PurchaseOrder.objects.filter(id=po.id).update(approval_id=None)
    if p.get("status") == "approved":
        mark_po_sent(po, user_id=event.actor_user_id)


@on("sales.order_completed")
def stock_out_for_order(event):
    """Not enough stock fails the completion."""
    _lines_out(event, "sales.order", event.payload["order_id"])


@on("service.job_completed")
def stock_out_for_job(event):
    """Parts used on a job, billable or not."""
    _lines_out(event, "service.job", event.payload["job_id"])


def _lines_out(event, ref_type, ref_id):
    """Stock-tracked lines leave the event's warehouse (else the default one)."""
    p, tid = event.payload, event.tenant_id
    wh = Warehouse.objects.filter(id=p["warehouse_id"]).first() if p.get("warehouse_id") else None
    wh = wh or default_warehouse(tid)
    for ln in p["lines"]:
        item = Item.objects.get(id=ln["item_id"])
        if not item.track_stock:
            continue
        move(tid, item=item, warehouse=wh, qty=-Decimal(ln["qty"]), kind="delivery", ref_type=ref_type, ref_id=ref_id,
             lot=Lot.objects.filter(id=ln["lot_id"]).first() if ln.get("lot_id") else None,
             serial=Serial.objects.filter(id=ln["serial_id"]).first() if ln.get("serial_id") else None, source_event=event)
