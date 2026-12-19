import django.db.models.deletion
from django.db import migrations, models

# One default "Sales" pipeline per tenant that has deals; other tenants get one lazily (Pipeline.default_for).
# crm_deal has FORCE RLS and no app.tenant_id is set here, so force is lifted for the backfill only.
BACKFILL = """
set constraints all immediate;
alter table crm_deal no force row level security;
insert into crm_pipeline (id, created_at, tenant_id, name, is_default)
  select gen_random_uuid(), now(), tenant_id, 'Sales', true from (select distinct tenant_id from crm_deal) d;
insert into crm_stage (id, created_at, tenant_id, pipeline_id, key, name, kind, colour, position)
  select gen_random_uuid(), now(), p.tenant_id, p.id, s.key, s.name, s.kind, s.colour, s.pos
  from crm_pipeline p cross join (values
    ('new', 'New', 'open', 'slate', 0), ('contacted', 'Contacted', 'open', 'blue', 1),
    ('qualified', 'Qualified', 'qualified', 'violet', 2), ('won', 'Won', 'won', 'green', 3),
    ('lost', 'Lost', 'lost', 'red', 4)) s(key, name, kind, colour, pos);
update crm_deal d set pipeline_id = p.id, stage_id = s.id
  from crm_pipeline p join crm_stage s on s.pipeline_id = p.id
  where p.tenant_id = d.tenant_id and s.key = d.stage_old;
alter table crm_deal force row level security;
"""


class Migration(migrations.Migration):
    # Separate from 0003 so Django's new FKs are created (and validated) on empty tables first:
    # FK validation by ALTER TABLE as owner does not see FORCE RLS rows, row inserts' FK checks do.
    dependencies = [("crm", "0003_pipelines_quotes")]

    operations = [
        migrations.RunSQL(BACKFILL, migrations.RunSQL.noop),
        migrations.AlterField(
            model_name='deal',
            name='pipeline',
            field=models.ForeignKey(on_delete=django.db.models.deletion.RESTRICT, related_name='deals', to='crm.pipeline'),
        ),
        migrations.AlterField(
            model_name='deal',
            name='stage',
            field=models.ForeignKey(on_delete=django.db.models.deletion.RESTRICT, related_name='deals', to='crm.stage'),
        ),
        migrations.RemoveField(model_name='deal', name='stage_old'),
    ]
