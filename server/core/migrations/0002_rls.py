from django.db import migrations

from core.rls import APP_ROLE_GRANTS, membership_rls, tenant_rls, tenant_table_rls


class Migration(migrations.Migration):
    dependencies = [("core", "0001_initial")]

    operations = [
        APP_ROLE_GRANTS,
        tenant_table_rls("core_tenant", "core_membership"),
        membership_rls("core_membership"),
        tenant_rls("core_contact"),
        tenant_rls("core_contactidentity"),
        tenant_rls("core_timelineevent"),
        tenant_rls("core_result"),
    ]
