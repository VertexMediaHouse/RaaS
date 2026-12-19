"""Row Level Security SQL for migrations. Every table with a tenant_id column must use tenant_rls()."""

from django.db import migrations

TENANT = "nullif(current_setting('app.tenant_id', true), '')::uuid"
USER = "nullif(current_setting('app.user_id', true), '')::uuid"


def _force(table):
    return f"alter table {table} enable row level security; alter table {table} force row level security;"


def _unforce(table):
    return f"alter table {table} no force row level security; alter table {table} disable row level security;"


def tenant_rls(table):
    return migrations.RunSQL(
        _force(table)
        + f"create policy tenant_isolation on {table} using (tenant_id = {TENANT}) with check (tenant_id = {TENANT});",
        f"drop policy tenant_isolation on {table};" + _unforce(table),
    )


def membership_rls(table):
    # A user can list their own memberships before choosing a tenant; writes stay tenant-bound.
    return migrations.RunSQL(
        _force(table)
        + f"create policy membership_read on {table} for select using (user_id = {USER} or tenant_id = {TENANT});"
        + f"create policy membership_write on {table} for all using (tenant_id = {TENANT}) with check (tenant_id = {TENANT});",
        f"drop policy membership_read on {table}; drop policy membership_write on {table};" + _unforce(table),
    )


def tenant_table_rls(table, membership_table):
    # Visible: tenants the user belongs to, or the active tenant. Insert only the active tenant id (signup).
    return migrations.RunSQL(
        _force(table)
        + f"create policy tenant_read on {table} for select using (id = {TENANT} or id in (select tenant_id from {membership_table} where user_id = {USER}));"
        + f"create policy tenant_write on {table} for all using (id = {TENANT}) with check (id = {TENANT});",
        f"drop policy tenant_read on {table}; drop policy tenant_write on {table};" + _unforce(table),
    )


APP_ROLE_GRANTS = migrations.RunSQL(
    """
    grant usage on schema public to raas_app;
    grant select, insert, update, delete on all tables in schema public to raas_app;
    grant usage, select on all sequences in schema public to raas_app;
    alter default privileges in schema public grant select, insert, update, delete on tables to raas_app;
    alter default privileges in schema public grant usage, select on sequences to raas_app;
    -- Supabase exposes public via its Data API; clients must go through Django only.
    do $$ begin
      if exists (select 1 from pg_roles where rolname = 'anon') then
        revoke all on all tables in schema public from anon, authenticated;
        alter default privileges in schema public revoke all on tables from anon, authenticated;
      end if;
    end $$;
    """,
    migrations.RunSQL.noop,
)


def tenant_fks(*tables, skip=()):
    """Composite twins for every FK between two tenant tables: Postgres FK checks skip RLS, so (tenant_id, x_id)
    must match the parent's (tenant_id, id). docs/DATABASE.md section 3. skip: 'table.column' allowed to cross tenants."""
    names = ", ".join(f"'{t}'" for t in tables)
    skipped = ", ".join(f"'{s}'" for s in skip) or "''"
    forward = f"""
    do $$
    declare r record; fk text; uq text;
    begin
      for r in
        select con.conrelid::regclass::text as child, con.confrelid::regclass::text as parent, a.attname as col, pa.attname as pcol
        from pg_constraint con
        join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1]
        join pg_attribute pa on pa.attrelid = con.confrelid and pa.attnum = con.confkey[1]
        where con.contype = 'f' and cardinality(con.conkey) = 1 and a.attname <> 'tenant_id'
          and con.conrelid::regclass::text in ({names})
          and con.conrelid::regclass::text || '.' || a.attname not in ({skipped})
          and exists (select 1 from pg_attribute t where t.attrelid = con.conrelid and t.attname = 'tenant_id' and not t.attisdropped)
          and exists (select 1 from pg_attribute t where t.attrelid = con.confrelid and t.attname = 'tenant_id' and not t.attisdropped)
      loop
        uq := left(r.parent || '_tenant_' || r.pcol || '_key', 63);
        if not exists (select 1 from pg_constraint where conname = uq) then
          execute format('alter table %s add constraint %I unique (tenant_id, %I)', r.parent, uq, r.pcol);
        end if;
        fk := left(r.child || '_' || r.col || '_tfk', 63);
        if not exists (select 1 from pg_constraint where conname = fk) then
          execute format('alter table %s add constraint %I foreign key (tenant_id, %I) references %s (tenant_id, %I) deferrable initially deferred',
                         r.child, fk, r.col, r.parent, r.pcol);
        end if;
      end loop;
    end $$;"""
    reverse = f"""
    do $$
    declare r record;
    begin
      for r in select conrelid::regclass::text as t, conname from pg_constraint
               where conname like '%\\_tfk' and conrelid::regclass::text in ({names})
      loop execute format('alter table %s drop constraint %I', r.t, r.conname); end loop;
    end $$;"""
    return migrations.RunSQL(forward, reverse)


def global_table(table):
    """Platform-written table without tenant_id: the app role may only read it."""
    return migrations.RunSQL(
        f"revoke insert, update, delete, truncate on {table} from raas_app;",
        f"grant insert, update, delete on {table} to raas_app;",
    )


def append_only(table, updatable=()):
    """Ledger: the app role can insert and read, never change or delete. Corrections are new rows."""
    cols = f"grant update ({', '.join(updatable)}) on {table} to raas_app;" if updatable else ""
    return migrations.RunSQL(
        f"revoke update, delete, truncate on {table} from raas_app;" + cols,
        f"grant update, delete on {table} to raas_app;",
    )


AUDIT_FUNCTION = migrations.RunSQL(
    """
    create or replace function core_audit() returns trigger language plpgsql as $$
    declare
      o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
      n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
      diff jsonb;
    begin
      if tg_op = 'UPDATE' then
        select coalesce(jsonb_object_agg(k, jsonb_build_array(o -> k, n -> k)), '{}'::jsonb) into diff
        from jsonb_object_keys(n) as k where n -> k is distinct from o -> k and k <> 'updated_at';
        if diff = '{}'::jsonb then return null; end if;
      else
        diff := coalesce(n, o);
      end if;
      insert into core_auditlog (id, tenant_id, created_at, table_name, row_id, action, changes, user_id)
      values (gen_random_uuid(), (coalesce(n, o) ->> 'tenant_id')::uuid, clock_timestamp(), tg_table_name,
              (coalesce(n, o) ->> 'id')::uuid, lower(tg_op), diff, nullif(current_setting('app.user_id', true), '')::uuid);
      return null;
    end $$;
    """,
    "drop function core_audit();",
)


def audited(table):
    return migrations.RunSQL(
        f"create trigger {table}_audit after insert or update or delete on {table} for each row execute function core_audit();",
        f"drop trigger {table}_audit on {table};",
    )
