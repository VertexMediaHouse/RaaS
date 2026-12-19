from django.db import migrations

from core.rls import tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('sales', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("sales_register"),
        tenant_rls("sales_shift"),
        tenant_rls("sales_table"),
        tenant_rls("sales_order"),
        tenant_rls("sales_orderline"),
        tenant_rls("sales_payment"),
        tenant_fks(
            "sales_register",
            "sales_shift",
            "sales_table",
            "sales_order",
            "sales_orderline",
            "sales_payment",
        ),
    ]
