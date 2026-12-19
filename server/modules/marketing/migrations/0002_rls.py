from django.db import migrations

from core.rls import tenant_rls


class Migration(migrations.Migration):
    dependencies = [("marketing", "0001_initial")]
    operations = [
        tenant_rls("marketing_channelaccount"),
        tenant_rls("marketing_conversation"),
        tenant_rls("marketing_message"),
    ]
