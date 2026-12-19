from django.db import migrations

from core.rls import tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('support', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("support_ticket"),
        tenant_rls("support_ticketcomment"),
        tenant_fks(
            "support_ticket",
            "support_ticketcomment",
        ),
    ]
