"""Item prices: the contact's price list (highest min_qty not above qty), else the item's sale price."""

from decimal import Decimal

from .models import PriceListItem


def price_for(item, *, contact=None, qty=1, pricelist_id=None):
    pricelist_id = pricelist_id or (contact.pricelist_id if contact else None)
    if pricelist_id:
        entry = (PriceListItem.objects.filter(pricelist_id=pricelist_id, item=item, min_qty__lte=Decimal(str(qty)))
                 .order_by("-min_qty").first())
        if entry:
            return entry.price_paise
    return item.sale_price_paise
