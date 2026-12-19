from django.db import migrations

from core.rls import append_only, tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('inventory', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("inventory_warehouse"),
        tenant_rls("inventory_lot"),
        tenant_rls("inventory_serial"),
        tenant_rls("inventory_stockmove"),
        tenant_rls("inventory_stocklevel"),
        tenant_rls("inventory_itemsetting"),
        tenant_rls("inventory_purchaseorder"),
        tenant_rls("inventory_purchaseorderline"),
        tenant_rls("inventory_delivery"),
        tenant_rls("inventory_deliveryline"),
        tenant_rls("inventory_bom"),
        tenant_rls("inventory_bomline"),
        tenant_rls("inventory_production"),
        tenant_fks(
            "inventory_warehouse",
            "inventory_lot",
            "inventory_serial",
            "inventory_stockmove",
            "inventory_stocklevel",
            "inventory_itemsetting",
            "inventory_purchaseorder",
            "inventory_purchaseorderline",
            "inventory_delivery",
            "inventory_deliveryline",
            "inventory_bom",
            "inventory_bomline",
            "inventory_production",
        ),
        append_only("inventory_stockmove"),
    ]
