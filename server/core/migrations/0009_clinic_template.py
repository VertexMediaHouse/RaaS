from django.db import migrations

# Applied at signup when the business picks "clinic" (core.endpoints.apply_template). Patients stay contacts
# (docs/DATABASE.md section 16); these fields live in contact.custom. Doctors and timings are set on the Doctors screen.
# Roles: what each person may do. The owner changes or assigns them on the Team screen.
CLINIC = {
    "custom_fields": [
        {"entity": "core.contact", "key": "dob", "label": "Date of birth", "type": "date", "position": 1},
        {"entity": "core.contact", "key": "gender", "label": "Gender", "type": "select", "options": ["Female", "Male", "Other"],
         "position": 2},
    ],
    "roles": [
        {"name": "Doctor", "record_scope": "all",
         "permissions": ["booking.*", "core.contact.*", "core.file.*", "crm.deal.view", "sales.order.view", "marketing.consent.view"]},
        {"name": "Receptionist", "record_scope": "all",
         "permissions": ["booking.*", "core.contact.*", "core.file.*", "core.item.view", "crm.*", "sales.order.*",
                         "marketing.consent.*", "marketing.conversation.*"]},
    ],
}


def load(apps, schema_editor):
    apps.get_model("core", "IndustryTemplate").objects.update_or_create(key="clinic", defaults={"name": "Clinic", "definition": CLINIC})


def unload(apps, schema_editor):
    apps.get_model("core", "IndustryTemplate").objects.filter(key="clinic").delete()


class Migration(migrations.Migration):
    dependencies = [("core", "0008_google_user")]
    operations = [migrations.RunPython(load, unload)]
