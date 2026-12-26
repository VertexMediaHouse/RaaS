"""Inventory APIs. Mounted at /api/inventory/. Stock only changes through services.move()."""

import datetime
from decimal import Decimal

from django.db.models import Sum
from django.urls import path
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from core.access import can
from core.api import TenantSerializer, TenantViewSet, crud, router, serializer_for
from core.models import Item

from . import services
from .models import (Bom, BomLine, Delivery, DeliveryLine, ItemSetting, Lot, Production, PurchaseOrder, PurchaseOrderLine,
                     Serial, StockLevel, StockMove, Warehouse)

r = router()
r.register("warehouses", crud(Warehouse, "inventory.warehouse", ordering="name"))
r.register("lots", crud(Lot, "inventory.stock", filters=("item",), search=("lot_no",), ordering="expires_on"))
r.register("serials", crud(Serial, "inventory.stock", filters=("item", "status", "warehouse", "lot"), search=("serial_no",),
                           read_only=("status", "warehouse"), http_method_names=["get", "patch", "head", "options"]))
r.register("item-settings", crud(ItemSetting, "inventory.settings", filters=("item", "warehouse"), read_only=("avg_cost_paise",),
                                 ordering="created_at"))
r.register("levels", crud(StockLevel, "inventory.stock", filters=("item", "warehouse", "lot"), ordering="created_at",
                          http_method_names=["get", "head", "options"]))


class _Lines(TenantSerializer):
    """Parent with nested lines: replace all lines on write."""

    line_model = parent_field = None

    def _save_lines(self, parent, lines):
        if lines is None:
            return parent
        parent._prefetched_objects_cache = {}  # the viewset prefetches lines: drop the stale copy
        parent.lines.all().delete()
        self.line_model.objects.bulk_create(self.line_model(tenant_id=parent.tenant_id, **{self.parent_field: parent}, **ln)
                                            for ln in lines)
        return parent

    def create(self, data):
        lines = data.pop("lines", [])
        return self._save_lines(self.Meta.model.objects.create(**data), lines)

    def update(self, obj, data):
        lines = data.pop("lines", None)
        obj = super().update(obj, data)
        return self._save_lines(obj, lines)


class MoveInput(serializers.Serializer):
    item = serializers.PrimaryKeyRelatedField(queryset=Item.objects.all())
    warehouse = serializers.PrimaryKeyRelatedField(queryset=Warehouse.objects.all())
    qty = serializers.DecimalField(max_digits=14, decimal_places=3)
    kind = serializers.ChoiceField(["opening", "adjustment"])
    unit_cost_paise = serializers.IntegerField(min_value=0, required=False)
    lot_no = serializers.CharField(max_length=60, required=False)
    expires_on = serializers.DateField(required=False)
    serial_no = serializers.CharField(max_length=100, required=False)


class MoveViewSet(TenantViewSet):
    """GET the ledger. POST an opening balance or an adjustment (signed qty). POST transfer {item, from, to, qty, lot_no?, serial_no?}."""

    perm = "inventory.stock"
    queryset = StockMove.objects.select_related("item", "lot", "serial")
    serializer_class = serializer_for(StockMove)
    filters = ("item", "warehouse", "lot", "serial", "kind", "ref_type", "ref_id")
    ordering = "-moved_at"
    http_method_names = ["get", "post", "head", "options"]

    def _lot_serial(self, tid, item, d, qty_in):
        lot = services.lot_for(tid, item, d.get("lot_no"), d.get("expires_on"))
        serial = None
        if no := d.get("serial_no"):
            if qty_in:
                serial, _ = Serial.objects.get_or_create(tenant_id=tid, item=item, serial_no=no, defaults={"lot": lot})
            else:
                serial = Serial.objects.filter(item=item, serial_no=no).first()
                if not serial:
                    raise ValidationError({"serial_no": f"No serial {no}"})
        return lot, serial

    def create(self, request):
        d = MoveInput(data=request.data)
        d.is_valid(raise_exception=True)
        d, tid = d.validated_data, request.user.tenant_id
        if d["kind"] == "opening" and d["qty"] <= 0:
            raise ValidationError({"qty": "An opening balance is positive"})
        lot, serial = self._lot_serial(tid, d["item"], d, d["qty"] > 0)
        m = services.move(tid, item=d["item"], warehouse=d["warehouse"], qty=d["qty"], kind=d["kind"], lot=lot, serial=serial,
                          unit_cost_paise=d.get("unit_cost_paise"))
        return Response(self.get_serializer(m).data, status=201)

    @action(detail=False, methods=["post"], verb="create")
    def transfer(self, request):
        p, tid = request.data, request.user.tenant_id
        item = Item.objects.filter(id=p.get("item")).first()
        source = Warehouse.objects.filter(id=p.get("from")).first()
        target = Warehouse.objects.filter(id=p.get("to")).first()
        if not (item and source and target and p.get("qty")):
            raise ValidationError("Give item, from, to and qty")
        lot, serial = self._lot_serial(tid, item, p, False)
        out = services.transfer(tid, item=item, source=source, target=target, qty=p["qty"], lot=lot, serial=serial)
        return Response(self.get_serializer(out).data, status=201)


r.register("moves", MoveViewSet, basename="stockmove")


# ---------------------------------------------------------------- purchase orders


class POLineSerializer(serializers.ModelSerializer):
    class Meta:
        model = PurchaseOrderLine
        fields = ["id", "item", "qty", "rate_paise", "gst_rate_bp", "received_qty"]
        read_only_fields = ["id", "received_qty"]
        extra_kwargs = {"rate_paise": {"required": False}, "gst_rate_bp": {"required": False}}

    def validate(self, attrs):  # defaults from the item
        attrs.setdefault("rate_paise", attrs["item"].purchase_price_paise or 0)
        attrs.setdefault("gst_rate_bp", attrs["item"].gst_rate_bp)
        return attrs


class POSerializer(_Lines):
    line_model, parent_field = PurchaseOrderLine, "purchase_order"
    lines = POLineSerializer(many=True, required=False)
    vendor_name = serializers.CharField(source="vendor.name", read_only=True)
    warehouse = serializers.PrimaryKeyRelatedField(queryset=Warehouse.objects.all(), required=False)

    class Meta(TenantSerializer.Meta):
        model = PurchaseOrder
        read_only_fields = [*TenantSerializer.Meta.read_only_fields, "number", "status", "ordered_on", "subtotal_paise",
                            "tax_paise", "total_paise", "approval_id"]

    def create(self, data):
        data.setdefault("warehouse", services.default_warehouse(data["tenant_id"]))
        data["number"] = services.new_po_number(data["tenant_id"])
        po = super().create(data)
        services.po_totals(po)
        return po

    def update(self, po, data):
        if po.status != "draft" or po.approval_id:
            raise ValidationError("Only a draft purchase order, not waiting for approval, can change")
        po = super().update(po, data)
        services.po_totals(po)
        return po


class PurchaseOrderViewSet(TenantViewSet):
    perm = "inventory.purchase_order"
    queryset = PurchaseOrder.objects.select_related("vendor").prefetch_related("lines")
    serializer_class = POSerializer
    filters = ("status", "vendor", "warehouse")
    search = ("number", "vendor__name")

    def perform_destroy(self, po):
        if po.status != "draft":
            raise ValidationError("Only a draft purchase order can be deleted")
        po.delete()

    def _done(self, po):
        po.refresh_from_db()
        return Response(self.get_serializer(po).data)

    @action(detail=True, methods=["post"], verb="send")
    def send(self, request, pk=None):
        po = self.get_object()
        approval = services.send_po(po, user_id=request.user.id)
        if approval:
            return Response({"status": "awaiting_approval", "approval": str(approval.id)}, status=202)
        return self._done(po)

    @action(detail=True, methods=["post"], verb="receive")
    def receive(self, request, pk=None):
        """{lines: [{line, qty, lot_no?, expires_on?, serials?}]}"""
        po = self.get_object()
        by_id = {str(ln.id): ln for ln in po.lines.select_related("item")}
        rows = []
        for x in request.data.get("lines") or []:
            if str(x.get("line")) not in by_id:
                raise ValidationError({"lines": f"Unknown line {x.get('line')}"})
            expires = serializers.DateField(required=False).to_internal_value(x["expires_on"]) if x.get("expires_on") else None
            rows.append({**x, "line": by_id[str(x["line"])], "expires_on": expires})
        if not rows:
            raise ValidationError({"lines": "Nothing to receive"})
        return self._done(services.receive_po(po, rows, user_id=request.user.id))

    @action(detail=True, methods=["post"], verb="edit")
    def cancel(self, request, pk=None):
        po = self.get_object()
        if po.status not in ("draft", "sent"):
            raise ValidationError(f"A {po.status} purchase order cannot be cancelled")
        po.status = "cancelled"
        po.save(update_fields=["status", "updated_at"])
        return self._done(po)


r.register("purchase-orders", PurchaseOrderViewSet, basename="purchaseorder")


# ---------------------------------------------------------------- deliveries


class DeliveryLineSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryLine
        fields = ["id", "item", "lot", "serial", "qty"]
        read_only_fields = ["id"]


class DeliverySerializer(_Lines):
    line_model, parent_field = DeliveryLine, "delivery"
    lines = DeliveryLineSerializer(many=True, required=False)
    contact_name = serializers.CharField(source="contact.name", read_only=True)
    warehouse = serializers.PrimaryKeyRelatedField(queryset=Warehouse.objects.all(), required=False)

    class Meta(TenantSerializer.Meta):
        model = Delivery
        read_only_fields = [*TenantSerializer.Meta.read_only_fields, "status", "dispatched_at", "delivered_at"]

    def create(self, data):
        data.setdefault("warehouse", services.default_warehouse(data["tenant_id"]))
        return super().create(data)

    def update(self, d, data):
        if "lines" in data and d.status not in ("pending", "packed"):
            raise ValidationError("Lines change only before dispatch")
        return super().update(d, data)


class DeliveryViewSet(TenantViewSet):
    perm = "inventory.delivery"
    queryset = Delivery.objects.select_related("contact").prefetch_related("lines")
    serializer_class = DeliverySerializer
    filters = ("status", "contact", "warehouse", "ref_type", "ref_id")
    search = ("contact__name", "tracking_no")

    def perform_destroy(self, d):
        if d.status not in ("pending", "packed"):
            raise ValidationError("Only a delivery not yet dispatched can be deleted")
        d.delete()

    def _status(self, d, to, allowed, **extra):
        if d.status not in allowed:
            raise ValidationError(f"Delivery is {d.status}")
        d.status = to
        for k, v in extra.items():
            setattr(d, k, v)
        d.save(update_fields=["status", "updated_at", *extra])
        return self._done(d)

    def _done(self, d):
        d.refresh_from_db()
        return Response(self.get_serializer(d).data)

    @action(detail=True, methods=["post"], verb="edit")
    def pack(self, request, pk=None):
        return self._status(self.get_object(), "packed", ("pending",))

    @action(detail=True, methods=["post"], verb="dispatch", url_path="dispatch")  # a method named dispatch would shadow View.dispatch
    def dispatch_(self, request, pk=None):
        d = self.get_object()
        services.dispatch(d, user_id=request.user.id)
        return self._done(d)

    @action(detail=True, methods=["post"], verb="edit")
    def delivered(self, request, pk=None):
        return self._status(self.get_object(), "delivered", ("dispatched",), delivered_at=timezone.now())

    @action(detail=True, methods=["post"], verb="dispatch")
    def returned(self, request, pk=None):
        d = self.get_object()
        services.return_delivery(d, user_id=request.user.id)
        return self._done(d)

    @action(detail=True, methods=["post"], verb="edit")
    def cancel(self, request, pk=None):
        return self._status(self.get_object(), "cancelled", ("pending", "packed"))


r.register("deliveries", DeliveryViewSet, basename="delivery")


# ---------------------------------------------------------------- manufacturing


class BomLineSerializer(serializers.ModelSerializer):
    class Meta:
        model = BomLine
        fields = ["id", "component", "qty", "scrap_bp"]
        read_only_fields = ["id"]


class BomSerializer(_Lines):
    line_model, parent_field = BomLine, "bom"
    lines = BomLineSerializer(many=True, required=False)

    class Meta(TenantSerializer.Meta):
        model = Bom


r.register("boms", crud(Bom, "inventory.bom", serializer=BomSerializer, filters=("item", "is_active")))


class ProductionViewSet(TenantViewSet):
    perm = "inventory.production"
    queryset = Production.objects.select_related("bom")
    serializer_class = serializer_for(Production, read_only=("status", "started_at", "done_at"))
    filters = ("status", "bom", "warehouse")

    def perform_update(self, s):
        if s.instance.status != "planned":
            raise ValidationError("Only a planned run can change")
        s.save()

    def perform_destroy(self, run):
        if run.status != "planned":
            raise ValidationError("Only a planned run can be deleted")
        run.delete()

    @action(detail=True, methods=["post"], verb="edit")
    def start(self, request, pk=None):
        run = self.get_object()
        if run.status != "planned":
            raise ValidationError(f"Production is {run.status}")
        run.status, run.started_at = "in_progress", timezone.now()
        run.save(update_fields=["status", "started_at", "updated_at"])
        return Response(self.get_serializer(run).data)

    @action(detail=True, methods=["post"], verb="complete")
    def complete(self, request, pk=None):
        return Response(self.get_serializer(services.complete_production(self.get_object(), user_id=request.user.id)).data)

    @action(detail=True, methods=["post"], verb="edit")
    def cancel(self, request, pk=None):
        run = self.get_object()
        if run.status not in ("planned", "in_progress"):
            raise ValidationError(f"Production is {run.status}")
        run.status = "cancelled"
        run.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(run).data)


r.register("productions", ProductionViewSet, basename="production")



@api_view(["GET"])
def stock(request):
    """Inventory > Stock: one row per item and warehouse that has stock settings (every move makes one), with on hand,
    reorder level, average cost, value and what went out on deliveries in the last 30 days (for sells a day)."""
    if not can(request.user, "inventory.stock.view"):
        raise PermissionDenied("Needs permission inventory.stock.view")
    key = ("item", "warehouse")
    have = {(r["item"], r["warehouse"]): r for r in StockLevel.objects.values(*key).annotate(on_hand=Sum("on_hand"), reserved=Sum("reserved"))}
    since = timezone.now() - datetime.timedelta(days=30)
    sold = {(r["item"], r["warehouse"]): -r["q"] for r in StockMove.objects.filter(kind="delivery", moved_at__gte=since)
            .values(*key).annotate(q=Sum("qty"))}
    rows = []
    for s in ItemSetting.objects.filter(item__archived_at__isnull=True).select_related("item", "warehouse").order_by("item__name", "warehouse__name"):
        k, lv = (s.item_id, s.warehouse_id), have.get((s.item_id, s.warehouse_id), {})
        on_hand, zero = lv.get("on_hand") or Decimal(0), Decimal(0)
        rows.append({"id": s.id, "item": s.item_id, "item_name": s.item.name, "sku": s.item.sku, "unit": s.item.unit,
                     "category": s.item.category, "warehouse": s.warehouse_id, "warehouse_name": s.warehouse.name,
                     "on_hand": f"{on_hand:f}", "reserved": f"{lv.get('reserved') or zero:f}",
                     "reorder_level": f"{s.reorder_level:f}" if s.reorder_level is not None else None,
                     "reorder_qty": f"{s.reorder_qty:f}" if s.reorder_qty is not None else None,
                     "avg_cost_paise": s.avg_cost_paise, "value_paise": round(on_hand * s.avg_cost_paise),
                     "sold_30d": f"{sold.get(k, zero):f}"})
    return Response(rows)


urlpatterns = [path("stock", stock), *r.urls]
