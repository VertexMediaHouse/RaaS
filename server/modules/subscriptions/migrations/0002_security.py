from django.db import migrations

from core.rls import tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('subscriptions', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("subscriptions_plan"),
        tenant_rls("subscriptions_subscription"),
        tenant_rls("subscriptions_installment"),
        tenant_fks(
            "subscriptions_plan",
            "subscriptions_subscription",
            "subscriptions_installment",
        ),
    ]
