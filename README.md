# RaaS: Result as a Service

A multi-tenant business operating system, India first (GST, INR). One platform runs the whole business, from marketing to accounting, on web and, later, mobile.

- What it does: [docs/SPEC.md](docs/SPEC.md)
- How it is built: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Database: [docs/DATABASE.md](docs/DATABASE.md)
- Build order and status: [docs/ROADMAP.md](docs/ROADMAP.md)
- Decisions and verified API facts: [docs/DECISIONS.md](docs/DECISIONS.md)

## Stack

- **Server** (`server/`): Django + Django REST Framework on Postgres 17 (Neon in production, see Deploy). Every tenant table uses row-level security.
- **Web** (`client/web/`): React 19, TypeScript, Vite, Tailwind 4.
- **Auth**: phone codes through Supabase (JWTs verified by Django), or Continue with Google (Django session cookie).

## Requirements

- Python 3 and Node.js with pnpm
- No Docker: local Postgres runs from `embedded-postgres` on port 5433

## Setup

1. Create `.env` in the repo root. It is shared by server and client and must never be committed. Ask a maintainer for values. The variables are:

   | Group | Variables |
   |---|---|
   | Django | `DJANGO_SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `NUM_PROXIES`, `PROXY_SECRET` (shared with the Cloudflare Worker) |
   | Database | `DATABASE_URL` (app role), `DATABASE_URL_OWNER` (owner role, backend only) |
   | Auth | `SUPABASE_JWKS_URL`, `SUPABASE_JWT_SECRET`, `SUPABASE_JWT_AUDIENCE`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `DEV_AUTH` |
   | Google login | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `FRONTEND_URL`, `JWT_SECRET`, `VITE_BACKEND_URL` (web app; empty in dev) |
   | Encryption | `RAAS_ENCRYPTION_KEY` (Fernet key for stored connection secrets) |
   | Google Business and Ads | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`, `GOOGLE_FRONTEND_RETURN_URL` |
   | WhatsApp (Meta) | `WHATSAPP_APP_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_CONFIG_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_GRAPH_VERSION` (default `v27.0`) |
   | Assistant | `ANTHROPIC_API_KEY` (or `ant auth login`, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart), `ASSISTANT_MODEL` (default `claude-opus-5-6`) |

2. Install dependencies:

   ```sh
   cd server
   python -m venv .venv
   .venv/Scripts/pip install -r requirements.txt   # .venv/bin/pip on macOS/Linux
   pnpm install
   cd ../client
   pnpm install
   ```

## Run

Start the database and leave it running:

```sh
cd server && pnpm db
```

In a second terminal, from `server/`, migrate, load demo data, and start the API on port 8000:

```sh
RAAS_DB_ROLE=owner .venv/Scripts/python manage.py migrate
RAAS_DB_ROLE=owner .venv/Scripts/python manage.py seed_demo
.venv/Scripts/python manage.py runserver
```

`seed_demo` needs the owner role because it rewrites append-only ledgers.

In a third terminal, start the web app:

```sh
cd client && pnpm dev
```

Open http://localhost:5173. The dev server sends `/api` and `/auth` to port 8000. Without Supabase keys, log in with any Indian mobile number and the code `123456`, or choose "Open the demo" (needs `DEBUG=1` and `DEV_AUTH=1`).

## Test

```sh
cd server && .venv/Scripts/python -m pytest
cd client && pnpm test && pnpm typecheck
```

## Deploy (free plans)

Web and API share one Cloudflare Worker address; the API runs on Render and the database on Neon. Why and the limits:
docs/DECISIONS.md, "Hosting on free plans".

1. **Neon** (neon.com): create a project in AWS Singapore (Postgres 17), set the compute to 0.25 CU, and run
   `server/scripts/neon_setup.sql` in its SQL editor with your own passwords. Build `DATABASE_URL` (raas_app) and
   `DATABASE_URL_OWNER` (raas_owner) from the direct connection string.
2. **Render** (render.com): New > Blueprint, pick this repo; it reads `render.yaml`. Fill in `DATABASE_URL`,
   `DATABASE_URL_OWNER`, `PROXY_SECRET` (any long random string), `FRONTEND_URL` (the Worker's address) and
   `RAAS_ENCRYPTION_KEY` (`python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`).
   Add the other variables above as needed. The build migrates the database.
3. **Cloudflare**: set `API_ORIGIN` in `client/wrangler.jsonc` to the Render address if it differs, add the secret
   (`cd client && npx wrangler secret put PROXY_SECRET`, same value as on Render), and push; Workers Builds deploys.
4. Open the Worker's address. `https://<worker>/api/health` should answer `{"status": "ok", "db": true}`.

## Rules for contributors

The full list is in [.claude/CLAUDE.md](.claude/CLAUDE.md). The main ones:

- Core never imports modules. Modules talk to each other only through events.
- Every table with `tenant_id` gets row-level security in its migration.
- Contacts are the only customer record. Modules link to `contact_id`.
- Money is integer paise (`*_paise`, INR). Phones are E.164.
- Never commit `.env`. Service-role and owner database credentials stay on the backend.
