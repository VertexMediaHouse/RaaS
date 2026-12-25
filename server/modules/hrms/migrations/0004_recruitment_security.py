from django.db import migrations

from core.rls import audited, tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [("hrms", "0003_recruitment")]

    operations = [
        tenant_rls("hrms_jobopening"),
        tenant_rls("hrms_candidate"),
        tenant_fks("hrms_jobopening", "hrms_candidate"),
        audited("hrms_jobopening"),
        audited("hrms_candidate"),
    ]
