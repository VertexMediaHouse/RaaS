from django.db import migrations

# Periodic jobs (core/jobs.py) run without a tenant and must know which tenants to visit.
# RLS hides core_tenant from raas_app, so it gets ids only, through this function. The function runs as raas_owner,
# which FORCE RLS also filters, hence a read policy for that role only (raas_app cannot assume raas_owner).
SQL = """
create policy tenant_owner_read on core_tenant for select to raas_owner using (true);
create function active_tenant_ids() returns setof uuid
  language sql stable security definer set search_path = public as $$
  select id from core_tenant where status = 'active' order by created_at
$$;
revoke all on function active_tenant_ids() from public;
grant execute on function active_tenant_ids() to raas_app;
"""


class Migration(migrations.Migration):
    dependencies = [("core", "0004_security")]
    operations = [migrations.RunSQL(SQL, "drop function active_tenant_ids(); drop policy tenant_owner_read on core_tenant;")]
