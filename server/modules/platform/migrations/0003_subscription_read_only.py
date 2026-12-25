from django.db import migrations

from core.rls import global_table


class Migration(migrations.Migration):
    """A business reads its own RaaS subscription (RLS) but never changes it: the plan sets what it pays.
    Operator tools write it with their own role (docs/DATABASE.md section 15)."""

    dependencies = [("platform", "0002_security")]

    operations = [global_table("platform_subscription")]
