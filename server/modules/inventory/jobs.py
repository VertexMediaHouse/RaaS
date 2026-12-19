from decimal import Decimal

from django.db.models import Sum

from core.events import record
from core.jobs import every
from core.models import Notification
from core.notify import admins, notify

from .models import ItemSetting, StockLevel


@every("inventory.reorder_alerts")
def reorder_alerts(tenant_id, now):
    """Tell owners and admins when stock is at or below the reorder level. One unread alert per item and warehouse.
    The 'stock_low' event lets other modules act (tasks makes a reorder task)."""
    for s in ItemSetting.objects.filter(reorder_level__isnull=False).select_related("item", "warehouse"):
        have = StockLevel.objects.filter(item=s.item, warehouse=s.warehouse).aggregate(t=Sum("on_hand"))["t"] or Decimal(0)
        if have > s.reorder_level:
            continue
        if Notification.objects.filter(kind="inventory.reorder", ref_id=s.id, read_at__isnull=True).exists():
            continue
        event = record(tenant_id=tenant_id, module="inventory", type="stock_low", payload={
            "item_setting_id": str(s.id), "item_id": str(s.item_id), "warehouse_id": str(s.warehouse_id),
            "item": s.item.name, "warehouse": s.warehouse.name, "on_hand": f"{have:f}",
            "reorder_level": f"{s.reorder_level:f}", "reorder_qty": f"{s.reorder_qty:f}" if s.reorder_qty else None})
        notify(tenant_id, admins(tenant_id), kind="inventory.reorder", ref_type="inventory.itemsetting", ref_id=s.id, event=event,
               title=f"Low stock: {s.item.name} in {s.warehouse.name}",
               body=f"{have:f} left, reorder level {s.reorder_level:f}" + (f", reorder {s.reorder_qty:f}" if s.reorder_qty else ""))
