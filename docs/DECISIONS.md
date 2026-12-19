# Decisions

Newest last. "To verify" items must get an official-doc link before code depends on them.

## 2026-12-17: Product answers (owner)
- No prior spec or mockup; docs/SPEC.md holds the owner's module list.
- Pricing: hybrid (subscription + result fees). Payment gateway: decide later.
- Supabase = Postgres + Auth + Storage. Django owns every business API; web and mobile call Django only.
- Hosting: India region. Mobile: field companion.
- Integrations wanted: WhatsApp Business, GST e-invoice / e-way bill, Tally export.
- Launch with Marketing. Marketing order (chosen by lead dev, owner said "pick an order"): WhatsApp → Email → Social → Google → AI voice.
- Inventory depth: batches, expiry and serial numbers; weighted-average valuation (decided 2026-12-17, see below).

## 2026-12-17: Engineering
- **Python env**: venv + pip with pinned requirements (uv not installed).
- **Local DB**: `embedded-postgres` 17 (npm, pinned `17.12.0-beta.19`), port 5433, UTF8 + C locale (Windows default WIN1252 rejected ₹). No Docker on the dev machine.
- **Tenancy**: Postgres RLS with transaction-local `app.tenant_id` / `app.user_id`, FORCE RLS, app role without BYPASSRLS. Dropped the planned ORM tenant manager: RLS plus the forced-RLS test is the enforcement; a second layer can be added if a bypass path appears.
- **Events**: synchronous in-process bus in the writer's transaction. Move to outbox + worker (Procrastinate planned) when a handler calls an external API.
- **Results**: written only with a `source_event`. Qualified-lead result is guarded by `Deal.qualified_at` so it counts once per deal.
- **Phones**: E.164; bare 10-digit and 0-prefixed numbers are taken as Indian.
- **Dev sign-in**: `/api/dev/token` signs an HS256 token for a fixed demo user. Only with DEBUG=1 and DEV_AUTH=1.
- **API types**: OpenAPI generation (drf-spectacular + openapi-typescript) skipped for now; web types are hand-written in `client/web/src/api.ts`. Add when a second client (mobile) consumes the API.
- **Web**: no router or data-fetching library; hash routes and a small `useApi` hook. Vite proxies /api, so Django needs no CORS config in dev.
- **Mobile**: Expo skeleton deferred to the first mobile feature.

## 2026-12-17: Redesign (owner: "too simple and plain")
- Added `lucide-react` for icons rather than hand-drawn paths.
- Results chart shows a running total: daily qualified leads are sparse (0 or 1 a day), so a daily line read as spikes.
- `seed_demo --reset` rebuilds three weeks of backdated demo history so the charts have a shape.

## To verify (doc checks failed this session: web tools unavailable)
| Item | Needed before |
|---|---|
| Supabase JWT: signing keys / JWKS URL format, `aud` claim value (assumed `authenticated`), algorithms | real sign-in |
| Supabase: transaction pooler (6543) with `set_config` (Mumbai region and session pooler done 2026-12-17) | deploy |
| WhatsApp Cloud API: webhook payload + signature header, message ids, send endpoint, 24-hour window, template rules, pricing in INR, tech provider / embedded signup for per-tenant numbers | 1a webhook and send |
| GST e-invoice (IRP) / e-way bill access route (direct vs GSP), sandbox | Accounting |
| TallyPrime XML import format | Accounting |
| Payment gateway options for subscriptions / e-mandate | Billing |

## 2026-12-17: Folder layout (owner)
- Frontend lives in `client/` (pnpm workspace: `web`, `tokens`, later `mobile`). Backend lives in `server/` (Django + its own `.venv`; `server/package.json` only holds the local-Postgres tool).
- Claude material lives in `.claude/`: `CLAUDE.md` moved there (Claude Code loads `.claude/CLAUDE.md`), plus `settings.json`.
- `.env` stays at the root, shared by both sides. Plans stay in `docs/plans/`.
- `docs/plans/phase-0-plan.md` keeps the old paths: it is a historical plan.

## 2026-12-17: Database design (owner)
Target schema in docs/DATABASE.md; tables are created per module, in ROADMAP order. Owner answers:
- One GSTIN per business for now. INR only. App in English, messages in any language. Mobile online only.
- Inventory: batches, expiry, serial numbers; weighted-average valuation.
- Payroll runs salaries and exports for the CA; no PF/ESI/PT/TDS calculation in the app.
- Marketplace: RaaS tenants only; a response creates a lead for the seller and a vendor contact for the buyer. Events feed entered by the platform team.
- Record access per role (own / team / all). Custom fields: yes. Audit log on accounting and HRMS only.
- Automatic accounting documents post immediately; the owner reviews and reverses. Approvals: leave, payroll run, purchase orders, expenses and quote discounts above limits.
- Leaving tenants: export, then delete after a grace period (length not decided) (accounting retention to verify).
- Engineering: Postgres FK checks bypass RLS, so every FK between tenant tables gets a composite `(tenant_id, x_id)` twin (https://www.postgresql.org/docs/17/ddl-rowsecurity.html).

## 2026-12-17: Industries and cross-industry modules (owner)
- Target industries: clinics, salons, gyms; retail, restaurants; education, coaching; agencies; manufacturing, trading; field service. Real estate not selected.
- Industry-specific records use custom objects (tenant-defined types and fields), seeded from industry templates at signup. People stay contacts.
- New modules added to the design (docs/DATABASE.md section 16): booking, sales orders and POS, memberships and subscriptions, field service, website forms and booking pages. Owner picked these; they are not yet in SPEC.md or ROADMAP order.

## 2026-12-17: Supabase project (owner: India region)
- New project `raas`, ref `knzbfgejggzirwudotvx`, region ap-south-1 (Mumbai), Postgres 17. Created with the Supabase CLI (`npx supabase`). The older London project (eu-west-2) is not used.
- Same role model as local: `raas_owner` (owns tables, runs migrations) and `raas_app` (no BYPASSRLS), created by the `postgres` user. Credentials live only in the gitignored root `.env.supabase`; copy `DATABASE_URL` and `DATABASE_URL_OWNER` from it into `.env`.
- Connection: session pooler `aws-0-ap-south-1.pooler.supabase.com:5432`, user `<role>.<project_ref>`, `?sslmode=require` (settings now pass URL query options to psycopg). Custom roles log in through the pooler (checked by running migrations through it). Transaction pooler (6543) not tried yet.
- Checked after migrating: every tenant table has RLS enabled and forced, owner `raas_owner`; `anon`/`authenticated` have no grants on public tables; `raas_app` sees 0 rows without tenant context.
- Django's own tables (`django_migrations`, `auth_*`, `django_content_type`) have no RLS and no tenant data; the Supabase dashboard may warn about them, but `anon`/`authenticated` have no access.

## 2026-12-17: Supabase project, revised (owner)
- Owner chose their existing project `vcbmroqvrjyfzxaexdsk` (eu-west-2, London) over the Mumbai project `knzbfgejggzirwudotvx` created earlier the same day. This overrides "Hosting: India region" for now; moving region later means a new project and a data copy.
- Same setup as the entry above: `raas_owner` / `raas_app` roles, migrations through the session pooler `aws-0-eu-west-2.pooler.supabase.com:5432`, RLS forced on every tenant table, no `anon`/`authenticated` grants.
- The Mumbai project is unused; its credentials are in the root `.env.supabase`.

## 2026-12-17: Full database built (owner asked for all tables at once)
- Every table in docs/DATABASE.md now exists, locally and in Supabase project `vcbmroqvrjyfzxaexdsk`. This replaces "migrate per module": modules still get APIs and screens one at a time.
- `core_membership.role` stays a text field (owner/admin/member/accountant); custom roles are an optional `custom_role` FK. Avoids rewriting auth now.
- CRM stages are rows (`crm_pipeline`, `crm_stage`) instead of a fixed text list; results key on `stage.kind`. Existing deals moved to a default "Sales" pipeline with the old five stages.
- FKs use Django `RESTRICT`, not `PROTECT`: a lone delete is still blocked, but deleting a tenant cascades (needed for "export then delete").
- Audit rows use `clock_timestamp()`, so several changes in one transaction keep their order.
- Engineering: `ALTER TABLE ... ADD FOREIGN KEY` run by the owner validates under FORCE RLS and misses hidden parent rows (seen locally: valid rows rejected). So data backfills go in a migration after the one that creates the FK (`crm/0004_stage_backfill`). Row inserts are unaffected (RI checks bypass RLS, https://www.postgresql.org/docs/17/ddl-rowsecurity.html).
- Supabase: `btree_gist` (booking overlap constraint) is created in schema `extensions` by `postgres` before migrating; `raas_owner` cannot create extensions.

## 2026-12-17: Backend kernel and core APIs (L1, L2)
- Permissions: owner and admin can do everything. A member with no custom role can also do everything; a custom role limits them to its permission codes (`crm.deal.edit`, patterns like `crm.*`) and its record scope (own/team/all). Default permission sets per role are **not decided**; none are shipped.
- Approvals: a requester cannot decide their own request, except the owner. Approvers are the rule's role members, else owners and admins.
- Contact merge moves every row pointing at the loser (any module, found from Django model metadata) to the winner. So `raas_app` gets `update (contact_id)` on the append-only ledgers (`core_timelineevent`, `core_result`, `marketing_consent`); other columns stay frozen.
- Background jobs list tenants through `active_tenant_ids()` (security definer). Under FORCE RLS a definer function is still filtered, so `raas_owner` gets a select-only policy on `core_tenant`.
- Auth reads the member's custom role after setting the tenant context: before it, RLS hides `core_role` and the role was silently skipped (full access). Covered by `test_custom_role_limits_actions_and_records`.
- Reference data loaded by core 0006: GST state codes, unit quantity codes (UQC), the owner's industries. **To verify** against the GST portal lists before invoices go live.
- GST math in `core/gst.py` (CGST+SGST inside the state, IGST across states and for export/SEZ, rounding half up per line): **to verify with a CA**.
- Lists are cursor-paginated (`{next, previous, results}`). `/api/contacts` changed shape accordingly.
- CRM quotes: subtotal = taxable value after line discounts, discount = sum of line discounts, tax = CGST+SGST+IGST+cess, total = subtotal + tax. Place of supply = buyer's billing address state, else the business's own state (to verify with a CA). A discounted quote goes through the `quote_discount` approval rule when one exists.
- Not decided, so not built: whether a won deal or a paid invoice makes a contact a "customer".
- Tasks: recurring rules support `FREQ` (daily/weekly/monthly/yearly) and `INTERVAL` only; the next task is created when one is marked done. No automatic tasks from events (which events should create tasks is not decided).
- Accounting:
  - A starting chart of 17 system accounts (cash, bank, receivable, payable, input/output CGST/SGST/IGST/cess, capital, sales, purchases, expenses, round off) is created at signup. Codes and names are a starting point **to review with a CA**; tenants add their own accounts.
  - Documents post a balanced journal entry when posted; numbers per kind per financial year (INV, CN, BILL, DN, EXP). Purchase bills get our own number; the vendor's bill number has no field yet.
  - Sales place of supply = buyer's billing state; purchases: IGST when the vendor's state differs from ours. Reverse charge posting is refused until the treatment is **verified with a CA**.
  - A credit/debit note settles its original document first. Voiding needs payments and notes removed first. A payment is undone by deleting it (a reversal entry is posted; nothing is edited).
  - Review queue: entries posted by anyone but the owner wait for the owner's review ("post, owner reviews").
  - Bank statements: the client parses the bank's file and sends rows; supported file formats are not decided.
- Inventory:
  - Weighted-average cost per item and warehouse (owner decision). Inbound moves re-average; outbound and transfers move at the current average; production output costs what it consumed.
  - Stock may not go below zero: refused for now. Whether to allow negative stock is **not decided**.
  - Receipts and deliveries post no accounting entries: the purchase bill posts to purchases. Perpetual stock accounting (stock as an asset, cost of goods sold) is **not decided**.
  - Batch items need a lot on every move; expiry items need the lot's expiry date. Serial items move one serial at a time. Pick order for batches (e.g. earliest expiry first) is **not decided**; the user picks the lot.
  - Purchase order tax is an estimate (CGST+SGST split); the vendor's bill in accounting is the tax document.
  - A rejected purchase order approval returns it to draft; sending again asks again.
- Sales/POS:
  - Completing an order does not require full payment (credit sales). Whether POS orders must be paid first is **not decided**.
  - Completion fails when stock is short (inventory refuses negative stock, above). Cancelling an order with payments is refused: refunds are **not decided**.
  - Accounting turns a completed order into a posted sales invoice (owner reviews it) and receives its payments: cash to the Cash account, UPI/card/other to the Bank account. Payment accounts per mode are a default to revisit when tenants have several bank accounts.
  - Orders without a customer are invoiced to one shared "Walk-in customer" contact (`source = walk_in`), created on first use; the invoice is B2C. Invoices to contacts with a GSTIN are B2B.
  - Place of supply for quotes, orders and documents comes from `core.contacts.billing_state` (billing address state, else the business's state).
- Subscriptions (open points marked):
  - Plan prices and installment amounts are pre-tax, like item rates; the invoice adds GST. Whether gym/clinic plan prices are tax-inclusive is **not decided**.
  - A fee plan's price is the total fee, split evenly into its installments, remainder on the first: **to confirm**.
  - An installment is invoiced (posted sales invoice, owner reviews) on its due date; paying it receives the money against that invoice, any excess stays as an advance. Only unbilled installments can be waived; credit notes for billed ones are **not decided**.
  - Pausing stops billing; on resume billing restarts that day. Whether paused days extend a fixed end date is **not decided** (they do not).
  - Fixed-length plans (`duration_days`) renew for another term when `auto_renew` is on (fresh sessions/visits, new installment), else expire. Recurring plans bill each period until cancelled or `ends_on`.
- Module `apps.py` must `from core import modules` and subclass `modules.ModuleConfig`; importing the class directly leaves two AppConfigs in the file and Django silently skips `ready()` (event handlers never load).

## 2026-12-18: Remaining business modules (L3)
- Permissions, revised: "a member with no custom role can do everything" let any member make themselves admin, read the audit log and decide approvals. Those actions and all of `hrms.*` now need owner, admin or a custom role that lists them. Members without `core.approval.decide` see only their own approval requests.
- Contacts are archived or merged, not deleted: timeline, results and consent are append-only for `raas_app`, so the API refuses DELETE. Merge had the same fault (it failed for `raas_app`, and passed tests that ran as the table owner); fixed, and API tests now run as `raas_app`. Erasing a person's data on request is **not decided**.
- Public pages and forms:
  - The slug is unique across all businesses. An unpublished page answers 404.
  - A submission never changes or reveals an existing contact: anyone can type anyone's phone number. Different answers stay on the submission.
  - Spam protection is a hidden field (`website`) and a limit per IP. A captcha is **not decided**.
  - The consent text a visitor accepted is kept on the event. Which channels it covers is **not decided**, so nothing is written to the marketing consent ledger.
- Field service: a technician can be given overlapping jobs; whether to refuse that is **not decided**. Completing a job fails when stock is short, like an order.
- HRMS:
  - Payroll is arithmetic on the entered salary lines (owner decision: no statutory calculation). Earnings follow days payable / days in the month; deductions stay as entered.
  - Weekly offs are not modelled: unmarked days are payable, and leave counts calendar days minus holidays (HR may set the count). **Not decided.**
  - Leave year = calendar year; someone joining mid-year gets the full year's days; a raise inside a month applies to the whole month. Defaults, **to confirm**.
  - Aadhaar is not accepted by the API until the rules for storing it are **verified**.
  - New system accounts: 2300 Salaries payable, 2310 Payroll deductions payable, 5300 Salaries. **To review with a CA.**
- Business events: listings are loaded from a CSV by the platform team. Any outside feed is **to verify**.
- Marketplace: `gstin_verified` stays false; no verification source is chosen. Accepting a response does not close the requirement or create an order: **not decided**. A requirement closes by itself after `closes_on`.

## 2026-12-19: Screens from the owner's design exports
- The owner's design exports (12 files, 43 screens) are kept in `docs/designs/`. `client/web/scripts/design2tsx.py` turns 32 of them into React pages with the designs' inline styles. It drops each design's own sidebar and top bar, because `App.tsx` draws them, and points links at hash routes. The script overwrites its output. Once a page is wired to the API, take that page out of `SCREENS` in the script.
- These pages are static mock-ups. Their figures are the designs' sample data, and nothing reads the API yet. Wiring them is the next step for each module.
- Not generated, because they were already built: Dashboard, Monthly report, Module map, Marketing overview, WhatsApp home and new bulk message, Google home and setup. Inbox, Pipeline (the leads board) and Contacts were not generated either, because they already use the API. They do not match the new designs yet.
- The font stays Instrument Sans (tokens), not the designs' Inter and Bricolage Grotesque, so the new pages match the existing ones.
- The mobile designs are shown as a web preview at `#/mobile` until the Expo app exists.

## 2026-12-19: Tasks screen on real data, and tasks RaaS creates by itself
- `#/tasks` is hand-written (`client/web/src/pages/Tasks.tsx`) on `/api/tasks/tasks`, `/api/tasks/comments` and `/api/members`. It has three views: My tasks (today, overdue, later), Team board (to do, doing, done this week) and Recurring. Users can add and edit a task, tick it done or reopen it, stop a repeat, cancel a task and comment on it. Ticking a repeating task done creates the next one through the existing `services.on_status`.
- The page loads up to 500 open tasks and the 200 most recent done tasks. A bigger tenant needs paging or a `completed_at` filter.
- Tasks RaaS creates by itself (`server/modules/tasks/handlers.py`):
  - `core.approval_requested` creates "Approve: …" for the approver, or for the first owner or admin, due in one day. `core.approval_decided` closes that task.
  - `inventory.stock_low` creates one reorder task per item and warehouse while one is still open. It is a new event that the `reorder_alerts` job records.
  - A hot lead not called in 2 hours, and an invoice overdue, are shown as "Not yet". There is no lead score and no overdue-invoice event yet.

## 2026-12-19: Generated screens work on their sample data until they are wired
- The owner asked for every button, input and calendar to work now, with the sample data kept. Wiring all screens to the API first would take one module at a time, so each generated page is wrapped in `<Mock>` (`client/web/src/mock.tsx`) instead. The converter adds the wrapper. Nothing is saved: a reload brings the sample data back.
- `Mock` reads what was clicked from the markup and changes only that page's DOM. React leaves those changes alone because the generated pages have no state:
  - Tabs (`aria-pressed`, `role=tab`) and switches (`role=switch`) toggle.
  - Filter chips open a menu built from the table column of the same name, or a date, month or text box. They hide rows or cards that do not match.
  - Add, new and invite buttons open a form built from the table's columns and add a row. View and edit open the same form filled in, with Delete.
  - Approve, reject, remind, register, connect and manage change the row or card and its status pill.
  - Export downloads the visible rows as CSV. Import adds rows from a CSV file. Upload opens the file picker.
  - Set targets, stock in/out, stock count, record payment and assign each have their own form. Audit log lists what was done on the demo screens this session.
- Buttons for outside channels (WhatsApp, Tally, GoDaddy, integrations) say "demo: nothing was sent" or "to verify". They never claim a real send.
- Meetings (`#/meetings`) is hand-written instead, because a calendar needs real dates: day, week and month views, previous, next and today, a date picker, booking, editing, status and reminder switches. Its meetings are sample data kept in the page.
- When a screen is wired to the API, it is taken out of `SCREENS` and the wrapper goes with it. The Marketing screens are already wired and do not use `Mock`.

## 2026-12-19: Repository
- Code lives at https://github.com/VertexMediaHouse/Raas (owner's choice).
- `.env.example` is not committed (owner's choice). It is gitignored with every other `.env.*` file and was removed from the first commit. The README lists the variable names instead; ask a maintainer for values.
- Web deploy: Cloudflare Workers static assets (Workers Builds, root directory `/client`, build `pnpm run build`, deploy `npx wrangler deploy`). `client/wrangler.jsonc` points `assets.directory` at `web/dist`. A config file is needed because Wrangler's auto-detection refuses to run at a pnpm workspace root. No SPA fallback: routes are hash routes, and `/api/*` must 404 rather than return `index.html`. Docs: https://developers.cloudflare.com/workers/static-assets/
- The deployed web app has no backend yet: it calls relative `/api`, which only the Vite dev proxy serves. Hosting the Django API and routing `/api` to it is still open.
