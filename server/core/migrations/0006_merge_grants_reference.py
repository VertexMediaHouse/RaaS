from django.db import migrations

# Contact merge (core/contacts.py) re-points ledger rows to the surviving contact. Facts stay unchanged.
GRANTS = migrations.RunSQL(
    "grant update (contact_id) on core_timelineevent, core_result to raas_app;",
    "revoke update (contact_id) on core_timelineevent, core_result from raas_app;",
)

# GST state codes. Source to verify against the GST portal list (docs/DECISIONS.md).
STATES = [
    ("01", "Jammu and Kashmir"), ("02", "Himachal Pradesh"), ("03", "Punjab"), ("04", "Chandigarh"), ("05", "Uttarakhand"),
    ("06", "Haryana"), ("07", "Delhi"), ("08", "Rajasthan"), ("09", "Uttar Pradesh"), ("10", "Bihar"), ("11", "Sikkim"),
    ("12", "Arunachal Pradesh"), ("13", "Nagaland"), ("14", "Manipur"), ("15", "Mizoram"), ("16", "Tripura"),
    ("17", "Meghalaya"), ("18", "Assam"), ("19", "West Bengal"), ("20", "Jharkhand"), ("21", "Odisha"),
    ("22", "Chhattisgarh"), ("23", "Madhya Pradesh"), ("24", "Gujarat"),
    ("26", "Dadra and Nagar Haveli and Daman and Diu"), ("27", "Maharashtra"), ("29", "Karnataka"), ("30", "Goa"),
    ("31", "Lakshadweep"), ("32", "Kerala"), ("33", "Tamil Nadu"), ("34", "Puducherry"),
    ("35", "Andaman and Nicobar Islands"), ("36", "Telangana"), ("37", "Andhra Pradesh"), ("38", "Ladakh"),
    ("97", "Other Territory"),
]
# GST unit quantity codes (UQC), common subset. To verify against the GST portal list.
UNITS = [
    ("BAG", "Bags"), ("BOX", "Box"), ("BTL", "Bottles"), ("CTN", "Cartons"), ("DOZ", "Dozens"), ("GMS", "Grammes"),
    ("KGS", "Kilograms"), ("KLR", "Kilolitre"), ("LTR", "Litres"), ("MLT", "Millilitre"), ("MTR", "Metres"),
    ("NOS", "Numbers"), ("OTH", "Others"), ("PAC", "Packs"), ("PCS", "Pieces"), ("PRS", "Pairs"), ("QTL", "Quintal"),
    ("ROL", "Rolls"), ("SET", "Sets"), ("SQF", "Square feet"), ("SQM", "Square metres"), ("TON", "Tonnes"), ("UNT", "Units"),
]
# Industries the owner selected (docs/DECISIONS.md, 2026-12-17).
INDUSTRIES = [
    ("clinic", "Clinic"), ("salon", "Salon"), ("gym", "Gym"), ("retail", "Retail"), ("restaurant", "Restaurant"),
    ("education", "Education and coaching"), ("agency", "Agency"), ("manufacturing", "Manufacturing"),
    ("trading", "Trading"), ("field_service", "Field service"),
]


def load(apps, schema_editor):
    for model, rows, key in (("State", STATES, "code"), ("Unit", UNITS, "code"), ("Industry", INDUSTRIES, "key")):
        M = apps.get_model("core", model)
        for k, name in rows:
            M.objects.update_or_create(**{key: k}, defaults={"name": name})


class Migration(migrations.Migration):
    dependencies = [("core", "0005_active_tenant_ids")]
    operations = [GRANTS, migrations.RunPython(load, migrations.RunPython.noop)]
