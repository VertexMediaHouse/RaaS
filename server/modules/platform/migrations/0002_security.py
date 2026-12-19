from django.db import migrations

from core.rls import global_table, tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('platform', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("platform_subscription"),
        global_table("platform_plan"),
        global_table("platform_planfee"),
        tenant_fks(
            "platform_subscription",
        ),
    ]
