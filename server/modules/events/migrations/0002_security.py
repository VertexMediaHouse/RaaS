from django.db import migrations

from core.rls import global_table, tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('events', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("events_registration"),
        global_table("events_listing"),
        tenant_fks(
            "events_registration",
        ),
    ]
