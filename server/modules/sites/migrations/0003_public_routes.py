from django.db import migrations

# Public pages are opened before any tenant is known. raas_app has no grant on core_inboundroute, so this trigger keeps
# the routes: 'site' for every published page, plus 'site_booking' for booking pages. A row can only point at its own
# page's tenant, and slugs are globally unique, so no tenant can take another's route.
SQL = """
create function sites_page_route() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if tg_op <> 'INSERT' then
    delete from core_inboundroute
      where provider in ('site', 'site_booking') and external_id = old.slug and target_tenant_id = old.tenant_id;
  end if;
  if tg_op <> 'DELETE' and new.published then
    insert into core_inboundroute (id, created_at, provider, external_id, target_tenant_id)
      select gen_random_uuid(), now(), p, new.slug, new.tenant_id
      from unnest(case when new.kind = 'booking' then array['site', 'site_booking'] else array['site'] end) as p;
  end if;
  return null;
end $$;
revoke all on function sites_page_route() from public;
create trigger page_route after insert or update or delete on sites_page for each row execute function sites_page_route();
"""


class Migration(migrations.Migration):
    dependencies = [("sites", "0002_security")]
    operations = [migrations.RunSQL(SQL, "drop trigger page_route on sites_page; drop function sites_page_route();")]
