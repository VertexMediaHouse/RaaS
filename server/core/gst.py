"""GST arithmetic in paise. Inside the supplier's state: CGST + SGST (half the rate each). Across states, export
or SEZ: IGST. Rounding: half up to the paisa, per line. Rules to verify with a CA (docs/DECISIONS.md)."""

from decimal import ROUND_HALF_UP, Decimal

TAXES = ("cgst", "sgst", "igst", "cess")


def rnd(x):
    return int(Decimal(x).quantize(Decimal(1), rounding=ROUND_HALF_UP))


def inter_state(supplier_state, place_of_supply, supply_type="b2b"):
    if supply_type in ("export", "sez"):
        return True
    return bool(supplier_state and place_of_supply and supplier_state != place_of_supply)


def line(*, qty, rate_paise, discount_paise=0, gst_rate_bp=0, cess_rate_bp=0, interstate=False):
    taxable = rnd(Decimal(str(qty)) * rate_paise) - discount_paise
    half = Decimal(taxable) * gst_rate_bp / 20000
    out = {"taxable_paise": taxable, "cgst_paise": 0, "sgst_paise": 0, "igst_paise": 0,
           "cess_paise": rnd(Decimal(taxable) * cess_rate_bp / 10000)}
    if interstate:
        out["igst_paise"] = rnd(half * 2)
    else:
        out["cgst_paise"] = out["sgst_paise"] = rnd(half)
    return out


def totals(lines):
    """Sum computed lines: subtotal (taxable), each tax, total."""
    t = {"subtotal_paise": sum(ln["taxable_paise"] for ln in lines)}
    for tax in TAXES:
        t[f"{tax}_paise"] = sum(ln[f"{tax}_paise"] for ln in lines)
    t["total_paise"] = t["subtotal_paise"] + sum(t[f"{tax}_paise"] for tax in TAXES)
    return t
