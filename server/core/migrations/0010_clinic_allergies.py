from django.db import migrations

from core.tenancy import tenant_context

# The phone app's patient page shows allergies (owner's mobile design). New clinics get the field at signup; clinics that
# already exist get it here, so their patient pages can save it.
FIELD = {"entity": "core.contact", "key": "allergies", "label": "Allergies", "type": "text", "position": 3}


def load(apps, schema_editor):
    Template = apps.get_model("core", "IndustryTemplate")
    t = Template.objects.filter(key="clinic").first()
    if t and all(f["key"] != "allergies" for f in t.definition["custom_fields"]):
        t.definition["custom_fields"].append(FIELD)
        t.save(update_fields=["definition"])
    CustomField = apps.get_model("core", "CustomField")
    for tenant_id in apps.get_model("core", "Tenant").objects.filter(industry="clinic").values_list("id", flat=True):
        with tenant_context(tenant_id):  # forced RLS: insert as that tenant
            CustomField.objects.get_or_create(tenant_id=tenant_id, entity=FIELD["entity"], key=FIELD["key"],
                                              defaults={"label": FIELD["label"], "type": FIELD["type"], "position": FIELD["position"]})


class Migration(migrations.Migration):
    dependencies = [("core", "0009_clinic_template")]
    operations = [migrations.RunPython(load, migrations.RunPython.noop)]
