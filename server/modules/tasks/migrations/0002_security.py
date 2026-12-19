from django.db import migrations

from core.rls import tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('tasks', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("tasks_project"),
        tenant_rls("tasks_task"),
        tenant_rls("tasks_comment"),
        tenant_fks(
            "tasks_project",
            "tasks_task",
            "tasks_comment",
        ),
    ]
