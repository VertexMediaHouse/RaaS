"""Stock ledger (append-only moves) with cached levels. Weighted-average valuation; batches, expiry, serials."""

from django.db import models
from django.db.models import Q

from core.models import Address, Contact, Item, Ref, TenantModel, TimelineEvent, Updated, enum, paise, qty


class Warehouse(TenantModel):
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=20, blank=True)
    address_line = models.CharField(max_length=300, blank=True)
    city = models.CharField(max_length=100, blank=True)
    state_code = models.CharField(max_length=2, blank=True)
    pincode = models.CharField(max_length=6, blank=True)
    is_default = models.BooleanField(default=False)


class Lot(TenantModel):
    item = models.ForeignKey(Item, on_delete=models.RESTRICT, related_name="+")
    lot_no = models.CharField(max_length=60)
    manufactured_on = models.DateField(null=True, blank=True)
    expires_on = models.DateField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "item", "lot_no"], name="lot_unique")]
        indexes = [models.Index(fields=["tenant", "expires_on"], name="lot_expiry_idx")]


class Serial(TenantModel, Ref):
    item = models.ForeignKey(Item, on_delete=models.RESTRICT, related_name="+")
    serial_no = models.CharField(max_length=100)
    lot = models.ForeignKey(Lot, null=True, blank=True, on_delete=models.RESTRICT, related_name="serials")
    warehouse = models.ForeignKey(Warehouse, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    status = enum("in_stock sold returned scrapped", default="in_stock")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "item", "serial_no"], name="serial_unique")]


class StockMove(TenantModel, Ref):
    """Append-only. qty is signed (+ in, - out). A transfer is two rows."""

    item = models.ForeignKey(Item, on_delete=models.RESTRICT, related_name="+")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.RESTRICT, related_name="+")
    lot = models.ForeignKey(Lot, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    serial = models.ForeignKey(Serial, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    qty = qty()
    kind = enum("opening receipt delivery transfer adjustment return production_in production_out")
    unit_cost_paise = paise()
    source_event = models.ForeignKey(TimelineEvent, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    moved_at = models.DateTimeField()

    class Meta:
        constraints = [models.CheckConstraint(condition=~Q(qty=0), name="stockmove_qty_nonzero")]
        indexes = [models.Index(fields=["tenant", "item", "warehouse", "moved_at"], name="stockmove_item_idx")]


class StockLevel(TenantModel, Updated):
    """Cache of sum(stockmove.qty), written in the same transaction as each move."""

    item = models.ForeignKey(Item, on_delete=models.CASCADE, related_name="+")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.CASCADE, related_name="+")
    lot = models.ForeignKey(Lot, null=True, blank=True, on_delete=models.CASCADE, related_name="+")
    on_hand = qty(default=0)
    reserved = qty(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["item", "warehouse", "lot"], name="stocklevel_unique", nulls_distinct=False)
        ]


class ItemSetting(TenantModel, Updated):
    item = models.ForeignKey(Item, on_delete=models.CASCADE, related_name="+")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.CASCADE, related_name="+")
    avg_cost_paise = paise()
    reorder_level = qty(null=True, blank=True)
    reorder_qty = qty(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["item", "warehouse"], name="itemsetting_unique")]


class PurchaseOrder(TenantModel, Updated):
    vendor = models.ForeignKey(Contact, on_delete=models.RESTRICT, related_name="+")
    number = models.CharField(max_length=30)
    status = enum("draft sent partial received cancelled", default="draft")
    ordered_on = models.DateField(null=True, blank=True)
    expected_on = models.DateField(null=True, blank=True)
    warehouse = models.ForeignKey(Warehouse, on_delete=models.RESTRICT, related_name="+")
    subtotal_paise = paise()
    tax_paise = paise()
    total_paise = paise()
    approval_id = models.UUIDField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "number"], name="purchaseorder_number_unique")]


class PurchaseOrderLine(TenantModel):
    purchase_order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name="lines")
    item = models.ForeignKey(Item, on_delete=models.RESTRICT, related_name="+")
    received_qty = qty(default=0)
    qty = qty()
    rate_paise = paise()
    gst_rate_bp = models.PositiveIntegerField(default=0)


class Delivery(TenantModel, Ref, Updated):
    contact = models.ForeignKey(Contact, on_delete=models.RESTRICT, related_name="+")
    address = models.ForeignKey(Address, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.RESTRICT, related_name="+")
    status = enum("pending packed dispatched delivered returned cancelled", default="pending")
    carrier = models.CharField(max_length=100, blank=True)
    tracking_no = models.CharField(max_length=100, blank=True)
    dispatched_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)


class DeliveryLine(TenantModel):
    delivery = models.ForeignKey(Delivery, on_delete=models.CASCADE, related_name="lines")
    item = models.ForeignKey(Item, on_delete=models.RESTRICT, related_name="+")
    lot = models.ForeignKey(Lot, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    serial = models.ForeignKey(Serial, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    qty = qty()


class Bom(TenantModel):
    """Bill of materials for a manufactured item."""

    item = models.ForeignKey(Item, on_delete=models.RESTRICT, related_name="+")
    version = models.CharField(max_length=20, default="1")
    output_qty = qty(default=1)
    is_active = models.BooleanField(default=True)


class BomLine(TenantModel):
    bom = models.ForeignKey(Bom, on_delete=models.CASCADE, related_name="lines")
    component = models.ForeignKey(Item, on_delete=models.RESTRICT, related_name="+")
    qty = qty()
    scrap_bp = models.PositiveIntegerField(default=0)


class Production(TenantModel, Updated):
    bom = models.ForeignKey(Bom, on_delete=models.RESTRICT, related_name="runs")
    qty = qty()
    warehouse = models.ForeignKey(Warehouse, on_delete=models.RESTRICT, related_name="+")
    status = enum("planned in_progress done cancelled", default="planned")
    started_at = models.DateTimeField(null=True, blank=True)
    done_at = models.DateTimeField(null=True, blank=True)
