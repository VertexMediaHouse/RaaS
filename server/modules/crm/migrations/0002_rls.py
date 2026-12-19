from django.db import migrations

from core.rls import tenant_rls


class Migration(migrations.Migration):
    dependencies = [("crm", "0001_initial")]
    operations = [tenant_rls("crm_deal")]
