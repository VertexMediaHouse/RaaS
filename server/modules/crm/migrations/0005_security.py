from django.db import migrations

from core.rls import tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('crm', '0004_stage_backfill'), ('core', '0004_security')]

    operations = [
        tenant_rls("crm_pipeline"),
        tenant_rls("crm_stage"),
        tenant_rls("crm_quote"),
        tenant_rls("crm_quoteline"),
        tenant_fks(
            "crm_pipeline",
            "crm_stage",
            "crm_deal",
            "crm_quote",
            "crm_quoteline",
        ),
    ]
