"""Sales orders and POS (retail, restaurants, trading). Completed orders become invoices and stock moves via events."""

from django.db import models

from core.models import Contact, Item, PriceList, Ref, TenantModel, Updated, enum, paise, qty


class Register(TenantModel):
    name = models.CharField(max_length=60)
    warehouse_id = models.UUIDField(null=True, blank=True, help_text="inventory_warehouse")
    archived_at = models.DateTimeField(null=True, blank=True)


class Shift(TenantModel):
    register = models.ForeignKey(Register, on_delete=models.RESTRICT, related_name="shifts")
    opened_by = models.UUIDField()
    opened_at = models.DateTimeField()
    opening_cash_paise = paise()
    closed_at = models.DateTimeField(null=True, blank=True)
    closing_cash_paise = paise(null=True, blank=True, default=None)


class Table(TenantModel):
    name = models.CharField(max_length=30)
    area = models.CharField(max_length=60, blank=True)
    seats = models.PositiveSmallIntegerField(default=4)


class Order(TenantModel, Ref, Updated):
    number = models.CharField(max_length=30)
    contact = models.ForeignKey(Contact, null=True, blank=True, on_delete=models.RESTRICT, related_name="+", help_text="Null = walk-in")
    channel = enum("pos online phone whatsapp dealer", default="pos")
    register = models.ForeignKey(Register, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    shift = models.ForeignKey(Shift, null=True, blank=True, on_delete=models.RESTRICT, related_name="orders")
    table = models.ForeignKey(Table, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    warehouse_id = models.UUIDField(null=True, blank=True, help_text="inventory_warehouse")
    pricelist = models.ForeignKey(PriceList, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    status = enum("draft confirmed fulfilled completed cancelled", default="draft")
    payment_status = enum("unpaid partial paid", default="unpaid")
    subtotal_paise = paise()
    discount_paise = paise()
    tax_paise = paise()
    total_paise = paise()
    notes = models.TextField(blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "number"], name="order_number_unique")]
        indexes = [models.Index(fields=["tenant", "status", "-created_at"], name="order_status_idx")]


class OrderLine(TenantModel):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="lines")
    item = models.ForeignKey(Item, on_delete=models.RESTRICT, related_name="+")
    lot_id = models.UUIDField(null=True, blank=True, help_text="inventory_lot")
    serial_id = models.UUIDField(null=True, blank=True, help_text="inventory_serial")
    qty = qty(default=1)
    rate_paise = paise()
    discount_paise = paise()
    gst_rate_bp = models.PositiveIntegerField(default=0)
    options = models.JSONField(default=list, blank=True, help_text="Chosen add-ons, frozen at sale")
    kitchen_status = enum("queued preparing ready served", null=True, blank=True)
    notes = models.CharField(max_length=300, blank=True)


class Payment(TenantModel):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="payments")
    mode = enum("cash upi card other")
    amount_paise = paise()
    reference = models.CharField(max_length=100, blank=True)

    class Meta:
        constraints = [models.CheckConstraint(condition=models.Q(amount_paise__gt=0), name="sales_payment_positive")]
