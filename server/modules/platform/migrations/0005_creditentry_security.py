from django.db import migrations

from core.rls import append_only, tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [("platform", "0004_creditentry")]

    operations = [
        tenant_rls("platform_creditentry"),
        tenant_fks("platform_creditentry"),
        append_only("platform_creditentry"),
    ]
