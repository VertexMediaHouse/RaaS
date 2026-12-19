from django.db import migrations

from core.rls import tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('assistant', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("assistant_thread"),
        tenant_rls("assistant_message"),
        tenant_fks(
            "assistant_thread",
            "assistant_message",
        ),
    ]
