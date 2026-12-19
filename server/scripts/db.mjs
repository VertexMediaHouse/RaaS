// Local Postgres 17 for development (no Docker needed). Leave it running.
// Roles mirror production: raas_owner owns tables and runs migrations,
// raas_app is what Django connects as (no superuser, no BYPASSRLS).
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dataDir = fileURLToPath(new URL('../.pgdata', import.meta.url));
const port = Number(process.env.PGPORT ?? 5433);
// UTF8 + C locale like Supabase; without it Windows initdb picks WIN1252 and rejects '₹'.
const pg = new EmbeddedPostgres({
  databaseDir: dataDir, user: 'postgres', password: 'postgres', port, persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
});

if (!existsSync(dataDir)) await pg.initialise();
await pg.start();

const client = pg.getPgClient();
await client.connect();
const roleExists = async (r) => (await client.query('select 1 from pg_roles where rolname = $1', [r])).rowCount > 0;
if (!(await roleExists('raas_owner'))) await client.query("create role raas_owner login createdb password 'raas_owner'");
if (!(await roleExists('raas_app'))) await client.query("create role raas_app login nosuperuser nobypassrls password 'raas_app'");
// Lets migrations/tests run `SET ROLE raas_app` to prove RLS holds for the app role.
await client.query('grant raas_app to raas_owner');
if ((await client.query("select 1 from pg_database where datname = 'raas'")).rowCount === 0) {
  await client.query('create database raas owner raas_owner');
}
await client.end();

console.log(`Postgres ready on localhost:${port} (db raas). Ctrl+C to stop.`);
const stop = async () => { await pg.stop(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
