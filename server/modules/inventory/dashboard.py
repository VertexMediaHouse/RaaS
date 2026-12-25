"""Inventory on the dashboard: items at or below their reorder level (the same test as the reorder_alerts job)."""

from django.db.models import DecimalField, F, OuterRef, Subquery, Sum, Value
from django.db.models.functions import Coalesce

from core.dashboard import attention, section

from .models import ItemSetting, StockLevel


@section("inventory", "inventory.stock.view")
def inventory(user, period):
    have = (StockLevel.objects.filter(item=OuterRef("item"), warehouse=OuterRef("warehouse")).order_by()
            .values("item").annotate(t=Sum("on_hand")).values("t"))
    low = list(ItemSetting.objects.filter(reorder_level__isnull=False).select_related("item", "warehouse")
               .annotate(have=Coalesce(Subquery(have), Value(0), output_field=DecimalField()))
               .filter(have__lte=F("reorder_level")).order_by("item__name", "warehouse__name"))
    rows = [{"item": s.item_id, "item_name": s.item.name, "warehouse": s.warehouse_id, "warehouse_name": s.warehouse.name,
             "on_hand": f"{s.have:f}", "reorder_level": f"{s.reorder_level:f}",
             "reorder_qty": f"{s.reorder_qty:f}" if s.reorder_qty else None} for s in low]
    data = {"low_stock": {"count": len(rows), "items": rows[:10]}}
    if rows:
        first = rows[0]
        title = (f"{first['item_name']} is running low" if len(rows) == 1
                 else f"{len(rows)} items are running low")
        body = (f"{first['on_hand']} left in {first['warehouse_name']}, reorder level {first['reorder_level']}" if len(rows) == 1
                else ", ".join(r["item_name"] for r in rows[:3]))
        data["attention"] = [attention("inventory.low_stock", title, body, count=len(rows), ref_type="inventory.itemsetting",
                                       ref_id=low[0].id if len(rows) == 1 else None)]
    return data
