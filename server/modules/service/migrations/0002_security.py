from django.db import migrations

from core.rls import tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('service', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("service_job"),
        tenant_rls("service_jobpart"),
        tenant_fks(
            "service_job",
            "service_jobpart",
        ),
    ]
