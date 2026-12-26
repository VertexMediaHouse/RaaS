-- One-time setup of a Neon database for RaaS (docs/DECISIONS.md, "Hosting on free plans").
-- Run it in the Neon SQL editor as the project's own role (neondb_owner), on database neondb. Replace both passwords.
-- Roles made here with SQL, not in the Neon console: console roles join neon_superuser, which can bypass RLS.
-- Same roles as local (scripts/db.mjs): raas_owner owns tables and runs migrations, raas_app is what Django uses.

create role raas_owner login password 'CHANGE-ME-owner';
create role raas_app login nosuperuser nobypassrls password 'CHANGE-ME-app';
grant raas_app to raas_owner;                       -- migrations and tests use SET ROLE raas_app
grant usage, create on schema public to raas_owner with grant option;  -- it passes usage on to raas_app
create extension if not exists btree_gist;          -- booking overlap rule; raas_owner cannot create extensions

-- Check: both rows must show rolsuper = f and rolbypassrls = f.
select rolname, rolsuper, rolbypassrls from pg_roles where rolname in ('raas_owner', 'raas_app');

-- Then build the two connection strings from the Neon "Connect" dialog (direct connection, not pooled):
--   DATABASE_URL_OWNER = postgresql://raas_owner:<password>@<endpoint host>/neondb?sslmode=require
--   DATABASE_URL       = postgresql://raas_app:<password>@<endpoint host>/neondb?sslmode=require
