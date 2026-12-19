from django.db import migrations


class Migration(migrations.Migration):
    """Contact merge re-points consent rows to the surviving contact (core/contacts.py)."""

    dependencies = [("marketing", "0004_security")]
    operations = [migrations.RunSQL(
        "grant update (contact_id) on marketing_consent to raas_app;",
        "revoke update (contact_id) on marketing_consent from raas_app;",
    )]
