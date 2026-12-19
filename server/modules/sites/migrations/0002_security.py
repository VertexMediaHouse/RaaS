from django.db import migrations

from core.rls import tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('sites', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("sites_page"),
        tenant_rls("sites_form"),
        tenant_rls("sites_submission"),
        tenant_fks(
            "sites_page",
            "sites_form",
            "sites_submission",
        ),
    ]
