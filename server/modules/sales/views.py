"""Sales and POS APIs. Mounted at /api/sales/."""

from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from core.api import TenantSerializer, TenantViewSet, crud, router, serializer_for
from core.models import Contact, Item

from . import services
from .models import Order, OrderLine, Payment, Register, Shift, Table

r = router()
r.register("registers", crud(Register, "sales.register", filters=("archived_at",), ordering="name"))
r.register("tables", crud(Table, "sales.table", filters=("area",), ordering="name"))


class ShiftViewSet(TenantViewSet):
    """POST {register, opening_cash_paise} opens a shift (one open shift per register). POST {id}/close {closing_cash_paise}."""

    perm = "sales.shift"
    queryset = Shift.objects.all()
    serializer_class = serializer_for(Shift, read_only=("opened_by", "opened_at", "closed_at", "closing_cash_paise"))
    filters = ("register", "opened_by")
    ordering = "-opened_at"
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        qs = super().get_queryset()
        return qs.filter(closed_at__isnull=True) if self.request.query_params.get("open") else qs

    def perform_create(self, s):
        if services.open_shift(s.validated_data["register"]):
            raise ValidationError({"register": "This register already has an open shift"})
        s.save(tenant_id=self.request.user.tenant_id, opened_by=self.request.user.id, opened_at=timezone.now())

    @action(detail=True, methods=["post"], verb="edit")
    def close(self, request, pk=None):
        cash = serializers.IntegerField(min_value=0).run_validation(request.data.get("closing_cash_paise"))
        return Response(services.close_shift(self.get_object(), cash))


r.register("shifts", ShiftViewSet, basename="shift")


class OrderLineSerializer(serializers.ModelSerializer):
    item = serializers.PrimaryKeyRelatedField(queryset=Item.objects.all())
    options = serializers.ListField(child=serializers.UUIDField(), required=False, write_only=True)
    chosen_options = serializers.JSONField(source="options", read_only=True)

    class Meta:
        model = OrderLine
        fields = ["id", "item", "lot_id", "serial_id", "qty", "rate_paise", "discount_paise", "gst_rate_bp", "options",
                  "chosen_options", "kitchen_status", "notes"]
        read_only_fields = ["id"]
        extra_kwargs = {"rate_paise": {"required": False}, "gst_rate_bp": {"required": False}}


class OrderSerializer(TenantSerializer):
    lines = OrderLineSerializer(many=True, required=False)
    contact = serializers.PrimaryKeyRelatedField(queryset=Contact.objects.all(), required=False, allow_null=True)
    contact_name = serializers.CharField(source="contact.name", read_only=True, default=None)
    paid_paise = serializers.SerializerMethodField()

    class Meta(TenantSerializer.Meta):
        model = Order
        read_only_fields = [*TenantSerializer.Meta.read_only_fields, "number", "status", "payment_status", "shift", "subtotal_paise",
                            "discount_paise", "tax_paise", "total_paise"]

    def get_paid_paise(self, order):
        return sum(p.amount_paise for p in order.payments.all())

    def create(self, data):
        lines = data.pop("lines", [])
        register = data.get("register")
        if register:
            data["shift"] = services.open_shift(register)
            if not data["shift"]:
                raise ValidationError({"register": "Open a shift on this register first"})
            data.setdefault("warehouse_id", register.warehouse_id)
        order = Order.objects.create(number=services.new_order_number(data["tenant_id"]), **data)
        return services.save_lines(order, lines)

    def update(self, order, data):
        if order.status not in ("draft", "confirmed"):
            raise ValidationError(f"Order is {order.status}")
        lines = data.pop("lines", None)
        for k, v in data.items():
            setattr(order, k, v)
        order.save()
        if lines is None:  # header change only: keep the lines, reprice tax (the contact may have changed)
            lines = [{f: getattr(ln, f) for f in ("item", "lot_id", "serial_id", "qty", "rate_paise", "discount_paise", "gst_rate_bp",
                                                  "kitchen_status", "notes")} | {"options": [o["id"] for o in ln.options]}
                     for ln in order.lines.select_related("item")]
        return services.save_lines(order, lines)


class OrderViewSet(TenantViewSet):
    perm = "sales.order"
    queryset = Order.objects.select_related("contact").prefetch_related("lines", "payments")
    serializer_class = OrderSerializer
    filters = ("status", "payment_status", "channel", "contact", "register", "shift", "table", "ref_type", "ref_id")
    search = ("number", "contact__name", "contact__phone")

    def perform_destroy(self, order):
        if order.status != "draft" or order.payments.exists():
            raise ValidationError("Only a draft order without payments can be deleted")
        order.delete()

    def _done(self, order):
        order = self.get_queryset().get(id=order.id)
        return Response(self.get_serializer(order).data)

    @action(detail=True, methods=["post"], verb="edit")
    def confirm(self, request, pk=None):
        return self._done(services.confirm(self.get_object(), user_id=request.user.id))

    @action(detail=True, methods=["post"], verb="edit")
    def pay(self, request, pk=None):
        """{mode: cash/upi/card/other, amount_paise, reference?}"""
        d = request.data
        mode = serializers.ChoiceField(["cash", "upi", "card", "other"]).run_validation(d.get("mode"))
        amount = serializers.IntegerField(min_value=1).run_validation(d.get("amount_paise"))
        order = self.get_object()
        services.add_payment(order, mode=mode, amount_paise=amount, reference=d.get("reference", ""), user_id=request.user.id)
        return self._done(order)

    @action(detail=True, methods=["post"], verb="complete")
    def complete(self, request, pk=None):
        return self._done(services.complete(self.get_object(), user_id=request.user.id))

    @action(detail=True, methods=["post"], verb="edit")
    def fulfil(self, request, pk=None):
        order = self.get_object()
        if order.status != "confirmed":
            raise ValidationError(f"Order is {order.status}")
        order.status = "fulfilled"
        order.save(update_fields=["status", "updated_at"])
        return self._done(order)

    @action(detail=True, methods=["post"], verb="cancel")
    def cancel(self, request, pk=None):
        return self._done(services.cancel(self.get_object(), user_id=request.user.id))


r.register("orders", OrderViewSet, basename="order")


class KitchenViewSet(TenantViewSet):
    """Kitchen display: open orders' lines. `?kitchen_status=queued,preparing`; PATCH {kitchen_status}."""

    perm = "sales.kitchen"
    queryset = OrderLine.objects.select_related("order", "item").filter(order__status__in=services.OPEN)
    serializer_class = serializer_for(OrderLine, read_only=("order", "item", "lot_id", "serial_id", "qty", "rate_paise", "discount_paise",
                                                            "gst_rate_bp", "options", "notes"))
    filters = ("kitchen_status", "order")
    ordering = "created_at"
    http_method_names = ["get", "patch", "head", "options"]


r.register("kitchen", KitchenViewSet, basename="kitchen")
r.register("payments", crud(Payment, "sales.order", filters=("order", "mode"), http_method_names=["get", "head", "options"]))

urlpatterns = r.urls
