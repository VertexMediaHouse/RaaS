"""Orders: lines priced like quotes (price lists, add-ons frozen at sale, GST), payments, completion. A completed order
is announced as `sales.order_completed` with everything other modules need (inventory moves stock, accounting invoices)."""

from django.db.models import Sum
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core import gst
from core.catalog import price_for
from core.contacts import billing_state
from core.events import record
from core.models import ItemOption, Tenant
from core.numbering import next_number

from .models import Order, OrderLine, Payment, Shift

OPEN = ("draft", "confirmed", "fulfilled")


def new_order_number(tenant_id):
    return next_number(tenant_id, "sales.order", prefix="SO")


def open_shift(register):
    return Shift.objects.filter(register=register, closed_at__isnull=True).first()


def save_lines(order, lines):
    """Replace the lines of an open order. Item fills rate (price list) and GST; options are ItemOption ids, frozen with
    their price, which adds to the rate."""
    if order.status not in ("draft", "confirmed"):
        raise ValidationError(f"Order is {order.status}")
    tenant = Tenant.objects.get(id=order.tenant_id)
    interstate = gst.inter_state(tenant.state_code, billing_state(order.contact, tenant))
    OrderLine.objects.filter(order=order).delete()
    order._prefetched_objects_cache = {}
    rows, computed = [], []
    for ln in lines:
        ln, item = dict(ln), ln["item"]
        chosen = list(ItemOption.objects.filter(item=item, id__in=ln.pop("options", None) or []))
        ln["options"] = [{"id": str(o.id), "group": o.group_name, "name": o.name, "price_delta_paise": o.price_delta_paise} for o in chosen]
        if "rate_paise" not in ln:
            ln["rate_paise"] = price_for(item, contact=order.contact, qty=ln.get("qty", 1), pricelist_id=order.pricelist_id) \
                + sum(o.price_delta_paise for o in chosen)
        ln.setdefault("gst_rate_bp", item.gst_rate_bp)
        computed.append(gst.line(qty=ln.get("qty", 1), rate_paise=ln["rate_paise"], discount_paise=ln.get("discount_paise", 0),
                                 gst_rate_bp=ln["gst_rate_bp"], cess_rate_bp=item.cess_rate_bp, interstate=interstate))
        rows.append(OrderLine(tenant_id=order.tenant_id, order=order, **ln))
    OrderLine.objects.bulk_create(rows)
    t = gst.totals(computed)
    order.subtotal_paise = t["subtotal_paise"]
    order.discount_paise = sum(r.discount_paise for r in rows)
    order.tax_paise = t["total_paise"] - t["subtotal_paise"]
    order.total_paise = t["total_paise"]
    order.save(update_fields=["subtotal_paise", "discount_paise", "tax_paise", "total_paise", "updated_at"])
    _payment_status(order)
    return order


def _paid(order):
    return Payment.objects.filter(order=order).aggregate(s=Sum("amount_paise"))["s"] or 0


def _payment_status(order):
    paid = _paid(order)
    status = "unpaid" if paid == 0 else "paid" if paid >= order.total_paise else "partial"
    if status != order.payment_status:
        order.payment_status = status
        order.save(update_fields=["payment_status", "updated_at"])


def _announce(order, type, user_id, **payload):
    record(tenant_id=order.tenant_id, module="sales", type=type, contact=order.contact, actor_user_id=user_id,
           payload={"order_id": str(order.id), "number": order.number, "total_paise": order.total_paise, **payload})


def confirm(order, *, user_id=None):
    if order.status != "draft":
        raise ValidationError(f"Order is {order.status}")
    if not order.lines.exists():
        raise ValidationError("Add at least one line")
    order.status = "confirmed"
    order.save(update_fields=["status", "updated_at"])
    _announce(order, "order_confirmed", user_id)
    return order


def add_payment(order, *, mode, amount_paise, reference="", user_id=None):
    if order.status not in OPEN and order.status != "completed":
        raise ValidationError(f"Order is {order.status}")
    if amount_paise <= 0 or _paid(order) + amount_paise > order.total_paise:
        raise ValidationError({"amount_paise": f"At most {order.total_paise - _paid(order)} is due"})
    p = Payment.objects.create(tenant_id=order.tenant_id, order=order, mode=mode, amount_paise=amount_paise, reference=reference)
    _payment_status(order)
    _announce(order, "payment_received", user_id, payment_id=str(p.id), mode=mode, amount_paise=amount_paise, reference=reference,
              order_status=order.status)
    return p


def complete(order, *, user_id=None):
    """Confirmed or fulfilled -> completed. Payment in full is not required (credit sales; whether to require it is not decided)."""
    order = Order.objects.select_for_update(of=("self",)).select_related("contact").get(id=order.id)  # completed once only
    if order.status not in ("confirmed", "fulfilled"):
        raise ValidationError(f"Order is {order.status}")
    order.status = "completed"
    order.save(update_fields=["status", "updated_at"])
    lines = [{"item_id": str(ln.item_id), "description": ln.item.name, "qty": str(ln.qty), "rate_paise": ln.rate_paise,
              "discount_paise": ln.discount_paise, "gst_rate_bp": ln.gst_rate_bp,
              "lot_id": str(ln.lot_id) if ln.lot_id else None, "serial_id": str(ln.serial_id) if ln.serial_id else None}
             for ln in order.lines.select_related("item").order_by("id")]
    payments = [{"payment_id": str(p.id), "mode": p.mode, "amount_paise": p.amount_paise, "reference": p.reference}
                for p in order.payments.order_by("created_at")]
    _announce(order, "order_completed", user_id, on=str(timezone.localdate()), lines=lines, payments=payments,
              warehouse_id=str(order.warehouse_id) if order.warehouse_id else None)
    return order


def cancel(order, *, user_id=None):
    if order.status not in ("draft", "confirmed"):
        raise ValidationError(f"Order is {order.status}")
    if order.payments.exists():
        raise ValidationError("Refund and remove its payments first")  # refunds are not decided
    order.status = "cancelled"
    order.save(update_fields=["status", "updated_at"])
    _announce(order, "order_cancelled", user_id)
    return order


def close_shift(shift, closing_cash_paise):
    """Expected cash = opening float + cash taken on the shift's orders."""
    if shift.closed_at:
        raise ValidationError("Shift is already closed")
    shift.closed_at, shift.closing_cash_paise = timezone.now(), closing_cash_paise
    shift.save(update_fields=["closed_at", "closing_cash_paise"])
    cash = Payment.objects.filter(order__shift=shift, mode="cash").aggregate(s=Sum("amount_paise"))["s"] or 0
    expected = shift.opening_cash_paise + cash
    return {"expected_cash_paise": expected, "closing_cash_paise": closing_cash_paise, "difference_paise": closing_cash_paise - expected}
