"""Document numbers per tenant and financial year, e.g. INV/26-27/0001 (GST invoice numbers: max 16 chars, unique per FY)."""

import datetime
import uuid

from django.db import connection

from .models import Sequence, Tenant


def fy_label(day, start_month=4):
    y = day.year if day.month >= start_month else day.year - 1
    return f"{y % 100:02d}-{(y + 1) % 100:02d}"


def next_number(tenant_id, key, *, prefix, day=None, per_fy=True, width=4):
    """Take the next number for `key` (e.g. 'accounting.sales_invoice'). Row lock: concurrent callers queue."""
    day = day or datetime.date.today()
    label = fy_label(day, Tenant.objects.values_list("fy_start_month", flat=True).get(id=tenant_id)) if per_fy else ""
    seq_key = f"{key}.{label}" if label else key
    with connection.cursor() as cur:
        cur.execute(
            "insert into core_sequence (id, tenant_id, created_at, key, prefix, next_value) values (%s, %s, now(), %s, %s, 1)"
            " on conflict (tenant_id, key) do nothing",
            [uuid.uuid4(), tenant_id, seq_key, prefix],
        )
    seq = Sequence.objects.select_for_update().get(tenant_id=tenant_id, key=seq_key)
    n, seq.next_value = seq.next_value, seq.next_value + 1
    seq.save(update_fields=["next_value"])
    return "/".join(p for p in (seq.prefix, label, f"{n:0{width}d}") if p)
