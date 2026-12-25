# RaaS: rules for this repo

Multi-tenant business OS, India first. Read docs/ARCHITECTURE.md before changing structure; docs/DATABASE.md before adding tables; docs/SPEC.md for scope; docs/ROADMAP.md for order.

## Rules
- Never claim an external API capability without an official-doc link recorded in docs/DECISIONS.md. Unverified = "to verify".
- One module at a time, with tests. Update docs (ROADMAP status, DECISIONS, ARCHITECTURE if structure changed) after each task.
- Core never imports modules. Modules import core and talk to each other only through events (`core.events.record` / `@on`).
- Every table with `tenant_id` gets `tenant_rls()` in a migration. `test_every_tenant_table_has_forced_rls` must stay green.
- Contacts are the only customer record. Modules link to `contact_id`; never copy customer fields.
- Results (`core.Result`) are derived only from timeline events, with `source_event` set.
- Money is integer paise (`*_paise`), currency INR. Phones are E.164.
- Plans go in docs/plans/. Keep `plansDirectory` in .claude/settings.json.
- Layout: frontend in `client/` (web, tokens, later mobile), backend in `server/`, Claude material in `.claude/`. Docs in `docs/`.
- Never read or commit `.env`. Service-role and owner DB credentials are backend-only.

## Run
- DB: `cd server && pnpm db` (Postgres 17 on :5433, keep running)
- Server (from server/): `RAAS_DB_ROLE=owner .venv/Scripts/python manage.py migrate`, `RAAS_DB_ROLE=owner .venv/Scripts/python manage.py seed_demo` (owner: it rewrites append-only ledgers), `.venv/Scripts/python manage.py runserver`
- Client: `cd client && pnpm dev` (http://localhost:5173, proxies /api and /auth to :8000; test code 123456 or "Open the demo")
- Tests: `cd server && .venv/Scripts/python -m pytest`; `cd client && pnpm test && pnpm typecheck`
