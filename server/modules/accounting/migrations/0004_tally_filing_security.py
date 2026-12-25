from django.db import migrations

from core.rls import audited, tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [("accounting", "0003_tally_filing")]

    operations = [
        tenant_rls("accounting_tallysync"),
        tenant_rls("accounting_tallyledger"),
        tenant_rls("accounting_filing"),
        tenant_fks("accounting_tallysync", "accounting_tallyledger", "accounting_filing"),
        audited("accounting_tallysync"),
        audited("accounting_filing"),
    ]
