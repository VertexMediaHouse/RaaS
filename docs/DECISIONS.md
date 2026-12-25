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
| ~~Supabase JWT: JWKS URL, `aud`, algorithms~~ verified 2026-12-19, see "Login and registration" | done |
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

## 2026-12-19: Login and registration
- Phone login uses Supabase Auth through `@supabase/auth-js` (auth only, not the full client). `signInWithOtp({phone, options: {channel}})` sends the code and `verifyOtp({phone, token, type: 'sms'})` checks it. The WhatsApp channel works only with the Twilio or Twilio Verify provider. One code per 60 seconds and a one-hour expiry are the defaults. Supabase recommends rate limits and a CAPTCHA, and India's TRAI DLT rules apply to SMS. Docs: https://supabase.com/docs/guides/auth/phone-login
- Supabase JWT: keys at `https://<project>.supabase.co/auth/v1/.well-known/jwks.json`, algorithms ES256 and RS256, `aud` is `authenticated`. Docs: https://supabase.com/docs/guides/auth/signing-keys and https://supabase.com/docs/guides/auth/jwt-fields
- Test mode: without `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` no message is sent and the code is `123456`. `/api/dev/token` accepts `{phone, code}` only with DEBUG=1 and DEV_AUTH=1.
- Registration is `POST /api/tenants` by a signed-in user without a business. It stores the owner's name, the verified phone, and `core_tenant.languages`. Industries `interior_real_estate` and `other` were added.
- Left out of the design: the Google Maps business lookup (no Places API yet), WhatsApp connect ("Coming soon"), Terms and Privacy pages. The Hindi and Gujarati text needs a native check.

## 2026-12-19: Continue with Google (owner's specification)
- Django runs the OAuth authorization code flow itself (`server/core/google_login.py`), not Supabase Auth. Scopes are `openid email profile` only. Business Profile and Ads access stays a separate consent under Marketing.
- Users are matched on Google's `sub`, never on the email, as Google requires. The ID token's signature, `iss`, `aud` and `exp` are checked. Docs: https://developers.google.com/identity/openid-connect/openid-connect
- The session is our own HS256 JWT in an httpOnly, SameSite=Lax cookie for 7 days (length not decided by the owner). Logout clears the cookie; a copied token stays valid until it expires.
- `SupabaseJWTAuthentication` accepts either the Supabase bearer token or this cookie, so both kinds of user reach the same API, tenants and RLS. The bearer token wins if both are sent. Writes with the cookie are refused when `Origin` is not `FRONTEND_URL`.
- A person who uses both phone and Google gets two separate accounts. Linking them is **not decided**.
- The web app and the API must share a site (for example `app.example.in` and `api.example.in`), because browsers do not send a SameSite=Lax cookie on cross-site requests. A `*.workers.dev` web app with the API on another domain will not stay logged in.
- The app uses hash routes, so the pages are `/#/login` and `/#/dashboard`.
- CORS is 15 lines of middleware (`server/core/cors.py`) for the one allowed origin, so no package was added.

## 2026-12-19: Google Ads connect
- Ads API version is v26 (latest major; v26.3 is current). It ends in November 2027; v18 is already gone. Docs: https://developers.google.com/google-ads/api/docs/sunset-dates
- No developer token. Google retired them on 2026-09-09 and access now belongs to the Cloud project that owns the OAuth client. `GOOGLE_ADS_DEVELOPER_TOKEN` is removed. Docs: https://developers.google.com/google-ads/api/docs/get-started/dev-token
- A new Cloud project can read test accounts only. Real accounts need Explorer access (2,880 operations a day), requested on the Google Ads API Overview page in Cloud Console. Docs: https://developers.google.com/google-ads/api/docs/api-policy/access-levels
- The owner picks the Ads account after connecting; nothing is picked for them. The list comes from `listAccessibleCustomers` plus `customer_client`, so clients of a manager account appear and the manager itself does not. Docs: https://developers.google.com/google-ads/api/docs/account-management/listing-accounts and https://developers.google.com/google-ads/api/docs/account-management/get-account-hierarchy
- The choice is saved in `marketing_channelaccount.settings`: `ads_customer_id`, `ads_customer_name`, `ads_login_customer_id` (the account the user reaches it through, sent as `login-customer-id`). `GOOGLE_ADS_LOGIN_CUSTOMER_ID` is removed, because one value for the whole server cannot fit every business.
- The Ads and Business Profile scopes are asked for only by the Marketing connect flow. Google login stays `openid email profile`.
- Business Profile APIs need Google's approval: a website and a profile verified for at least 60 days. Docs: https://developers.google.com/my-business/content/prereqs
- The Google page shows sample data only while no Google account is connected (labelled "Sample data"). Once connected it shows only what Google returned, with empty states and Google's errors (owner's request).
- To verify: whether Google must verify the app before other businesses can grant the Ads and Business Profile scopes. Ads amounts are shown as rupees; accounts in another currency are **not handled**.

## 2026-12-23: Dashboard, notifications, billing (L4)
- Dashboard is one endpoint, `GET /api/dashboard`. Core never imports modules: each module registers a section in its own `dashboard.py` with `@section(name, perm)`, loaded by ModuleConfig like handlers and jobs. A user gets only the sections whose permission they hold, and CRM and support sections follow record scope (own records for an "own" role).
- Period is `?from=&to=` in IST dates, default this month so far, at most 366 days. `previous` is the same length just before it, for "vs last period".
- `attention` lists what needs a person now, in module order: approvals waiting for the user, leads in a pipeline's first stage for more than 24 hours, the user's overdue tasks, open tickets without an assignee or past due, overdue invoices (an invoice with no due date is due on its issue day), items at or below their reorder level.
- People fields: any API field named `*_user_id` or `*_user_ids` must be an active member of the tenant. This was checked in some modules only, so a deal or task could be given to someone outside the business. A value that is not changed on update is not checked again, so a record keeps working after its person leaves.
- Notifications added: a new lead tells its owner (admins when it has none); a deal given to another person tells them; a booking tells the staff member on the resource (admins for a public booking with no staff member); an overdue invoice tells admins once and records `accounting.invoice_overdue` on the contact's timeline. Nobody is told about their own action.
- Billing view: the bill for a period is the plan price plus, for each metric with a fee, the number of counted (not void) results in the period times `fee_paise`. The period is the subscription's current period, else the calendar month. The business can read its subscription and plans but cannot change them (`platform_subscription` is read-only for `raas_app`, migration platform 0003); only the platform changes them.
- Not decided: how the platform invoices a business, the payment gateway, what happens when a trial ends, and who moves a subscription to the next period.

## 2026-12-23: Clinics version (owner's board, "Clinics: how it works")
- No clinic module. A clinic uses booking, sales, CRM, marketing and accounting as they are; flows that cross modules (bill a visit, walk-in, add a doctor, book a lead) run in the web client, because modules may talk only through events. Plan: docs/plans/2026-12-23-clinics.md.
- Words: a doctor is a booking resource (kind staff) with one consultation service (capacity 1) whose item holds the fee. A visit is a booking attendee. Queue: booked or confirmed = coming, `checked_in` = waiting, `in_progress` = with the doctor (new status, `POST bookings/{id}/start`, only from checked_in, keeps the slot, event `booking.booking_in_progress`), `completed` = done. Tokens are each doctor's visits of the day in time order, not stored.
- A visit's bill is a sales order with `ref_type booking.attendee` and `ref_id` = the visit: confirm, pay (UPI, cash or card), complete, and accounting posts the invoice and receipt. "Pay later" completes it unpaid (credit, as for any order) and it shows as a due.
- Leads in clinic words: new and contacted = New, qualified and won = Booked, lost = Lost. Booking a visit from Leads moves the deal to qualified, so under the existing rule a booked marketing lead is one counted result.
- Consent: `/api/marketing/consents` takes GET and POST only, and the server sets `captured_at`. Reminders, receipts and dues are offered only for patients whose latest WhatsApp row is opted_in. No row = not asked = no message. A new patient's answer is asked at the front desk (source `clinic:front_desk`).
- WhatsApp from the clinic screens is a click-to-chat link (`https://wa.me/<number, digits only>?text=<message>`): it opens the chat with the text filled in, and staff press send in their own WhatsApp. The server sends nothing. To verify: the official page (https://faq.whatsapp.com/5913398998672934) loads its text with script and could not be read this session, so the link format is not checked against it. Sending to many patients and automatic reminders wait for the WhatsApp Business Platform (still "to verify").
- Kept off for clinics, from the board: review requests, offers and discounts, promotional blasts; Projects, Events, Requirements, stock and HR are not in the clinic sidebar (the pages still open by address). The board gives NMC rules (October 2026) as the reason; the NMC text itself is not checked (to verify).
- Rules for the assistant (L4.4) in a clinic: never give medical advice; medical, price and complaint questions go to staff; no patient details in review replies.
- `clinic` industry template (migration core 0009): contact fields `dob` (date) and `gender` (Female, Male, Other); roles Doctor and Receptionist. `/api/me` returns each business's `industry`; the client shows the clinic sidebar and home for `clinic`. The sidebar switches business when a person has more than one; the choice is kept in the browser.
- Consultation items are made with GST 0%. To verify before real invoices: whether the clinic's consultations are exempt, and the SAC code.
- Not built: medical records and prescriptions (the board says not to), doctor leave and holidays (the time-off API exists, no screen), a token display for the waiting room, Gujarati and Hindi message text, removing a doctor.
- `seed_clinic` makes "Shah Family Clinic" for the dev user (switch to it in the sidebar). `--reset` must delete posted ledgers, which their triggers refuse: as table owner it switches user triggers off inside one transaction and back on before it ends. Seeded phones go through `normalize_phone`, because `find_or_create_contact` stores what it is given.

## 2026-12-23: Assistant (L4.4)
- Claude Messages API with tool use through the official Python SDK (`anthropic==2.25.0`), a manual loop of at most 8 calls per question. Docs: https://platform.claude.com/docs/en/api/messages/create and https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- Not Managed Agents: the tools must run inside our request with the asker's RLS context, and Managed Agents keeps session history at Anthropic until deleted. The loop and the data stay on our server; only the question and what the tool reads go to Anthropic.
- Model `claude-opus-5-6` (setting `ASSISTANT_MODEL`), effort `medium`. That model needs 30-day data retention on the Anthropic account; under zero data retention use `claude-opus-5-5`. Prices: https://platform.claude.com/docs/en/about-claude/pricing
- Refusals: server-side fallback is on (`betas=["server-side-fallback-2026-07-01"]`, `fallbacks="default"`), so a declined request is retried on another model in the same call. Docs: https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
- One tool, `read`: GET an allow-listed RaaS API path, run in-process with the asker's own headers. Permissions, record scope and RLS are exactly what the person gets on screen. It cannot write. Not on the list: employees and payslips (salary, PAN), connections, exports, dev, and anything that calls Google. A read is cut at 20,000 characters.
- Claude's thinking blocks are bound to the conversation, and the API rejects a replayed thread whose earlier turns changed. So every API message is stored verbatim (`assistant_message.blocks`, ordered by `seq`) and only appended; the system prompt and tool are constants; today's date goes in each new question.
- When Claude stops early (refusal, max_tokens, API error) nothing of that question is stored, so the thread stays valid. After 8 steps the reads are kept and the person is asked to narrow the question.
- Credentials: `ANTHROPIC_API_KEY`, else what the SDK finds (`ANTHROPIC_AUTH_TOKEN`, an `ant auth login` profile). None: 503.
- The prompt says no medical advice (also in clinics: health questions go to the doctor), and no legal or tax advice beyond the data. The clinic rules about prices and complaints are for AI replies to patients (Phase 1a), not for this staff assistant.
- The request's DB transaction stays open while Claude answers (RLS context is transaction-local). Fine for short questions; move to a job if threads get long. Not decided: a usage cap or charge per business for assistant calls.

## 2026-12-23: Tables from the owner's board
- Added the board's missing tables (docs/DATABASE.md section 17, item 7). Schema only: no APIs or screens yet.
- Tally: the business keeps TallyPrime. RaaS queues entries in `accounting_tallysync`, a local agent on the Tally PC posts them, and only approved rows are sent. The agent protocol (TallyPrime XML or JSON over HTTP on port 9000) is to verify against official TallyPrime developer docs before code.
- SMS needs a DLT-registered sender ID and template id (TRAI rule). Provider API (MSG91 per board) is to verify.
- Credits: 1 credit = Rs 1 of provider cost before 18% GST (board prices checked 22 Dec 2026). Not decided: who grants credits, and whether usage blocks at zero.
- Not added, per the board's "do not build, connect instead": GST filing engine, POS and stock depth, medical records. Memberships, visits and stays reuse existing subscriptions, service and booking tables.

## 2026-12-23: Clinic phone app
- Built as a phone-sized web app inside client/web at `#/m/...`, not Expo: it reuses sign-in, the API layer and the clinic rules, and works in any phone browser now. Expo waits until push, offline or camera are needed.
- Urgent and staff handover: inbound messages with urgent words (swelling, bleeding, severe pain, breathing, accident, faint, unconscious, chest pain) set `urgent_at`, stop the AI and notify owners and admins. Price, medicine or complaint words stop the AI and hand the chat to staff. Plain word lists (marketing/services.py), tuned later.
- Ads: drafts are made in RaaS by rules, not AI, and keep out words health ads may not use (best, guaranteed, free, cure, painless and others). Minimum budget Rs 6,000 a month for Google and Rs 10,000 for Instagram (owner's design); RaaS fee 15%. Approve, start and pause change only our rows: publishing to Google Ads and Meta is to verify, and every screen says "demo: nothing was sent". The enquiry forecast is a fixed guess (Rs 300 to 600 per enquiry), labelled as a guess.
- Bulk messages: `campaigns/<id>/send` writes recipients only for contacts whose latest WhatsApp consent is opted_in; STOP replies are skipped. Nothing is sent (WhatsApp is to verify).
- Reports upload saves file metadata only; the file is not stored until Supabase Storage is wired. "Delete patient data" archives the contact; full erasure under the DPDP Act is to verify (bills must stay for GST records).
- Patient allergies are a clinic custom field (core 0010), added to existing clinic tenants too.

## 2026-12-24: Google live data
- Business Profile quota was granted to Cloud project 460927889872. Tried live with a real profile and Ads account (`customer.test_account` false): accounts, locations, performance, reviews, Ads accounts and campaigns all answer.
- Reviews use the v4 API, which needs "Google My Business API" (`mybusiness.googleapis.com`) enabled in Cloud Console. When a location has no reviews Google sends `{}`, so the page says "No reviews on Google yet". Docs: https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/list
- The location is looked up at connect, and again on each `google/status` call until one is saved. A connect that failed (quota 0, API not approved yet) heals without connecting again.
- The Google page shows the profile as customers see it (title, category, phone, address, website, hours, open status, Maps and review links), read with `locations.get` and a `readMask`. Docs: https://developers.google.com/my-business/reference/businessinformation/rest/v1/locations/get
- Each campaign shows its Google daily budget (`campaign_budget.amount_micros`). The monthly budget on the page stays RaaS's own cap for autopilot; it is not sent to Google. Docs: https://developers.google.com/google-ads/api/fields/v26/campaign_budget
- To verify: the three doc links above were not opened yet (web fetch failed on 2026-12-24). The behaviour itself was tried live.

## 2026-12-24: Marketing, every screen (docs/plans/2026-12-24-marketing-complete.md)
- Revenue per channel: money received (`accounting.payment_received` events) is credited to the channel the contact first came from (`source_channel(contact.source)`). Last-touch or multi-touch attribution is not built. ROI on the overview = revenue / spend for the dates picked.
- Segment filter shape: `{stage: [...], source: [...], tags: [...], language}`, checked on save. The audience count and campaign send use the same `audience()`, so the number shown is the number written as recipients.
- Outside channels stay demo. Bulk messages, posts, ads, email steps and calls save rows in RaaS; nothing goes to WhatsApp, Meta, Google Ads, Outlook/Gmail, SMS or a voice provider until that API is verified here. Each button says so.
- Templates: people may draft or submit (pending). Approved or rejected comes only from the provider (to verify). Changing a template's name, language, kind or words sends it back to draft, because the provider approved the old words. SMS templates need a DLT template id (TRAI rule, to verify with a DLT operator).
- Website: the landing page's `content` is checked on save (text lengths, up to 30 sections). A domain is stored as `pending`; connecting a domain (DNS, certificate) is not built.
- Handover words are per chat agent (`handover_rules.urgent_words`, `staff_words`), with the built-in lists when empty. Urgent words always stop the AI. Staff words stop it only while "Hand over to your team" is on. Plain substring match, as before.
- Language toggles save the business's preferred customer language as `tenant.languages[0]`.
- Call recordings stay blocked: they need file storage, and Supabase Storage is not wired. Calls show transcript and summary only.
- SMS and LinkedIn get no pages of their own. SMS is a channel in bulk messages, templates (DLT id) and the audience page; LinkedIn is a target in Social. Both appear only when such a channel account exists.

## 2026-12-24: Marketing UX pass (docs/plans/2026-12-24-marketing-ux.md)
- Sidebar counts come from `marketing/summary`, read every 60 s by the shell. Marketing = everything waiting for approval (campaigns, posts, reviews, ad drafts); WhatsApp = open chats with the AI off or handed over; Google = reviews without a reply. People without `marketing.summary.view` see no counts. The fixed sample badges (Leads 286, CA review 4, Stock 6) were removed.
- Destructive actions (discard a campaign, reject a post, delete a template, list or email step) ask with the browser's `confirm()`. No undo toasts.
- The inbox template picker copies the template's words into the reply box as plain text. Sending a template message outside the 24-hour window (WhatsApp rule, to verify) is the adapter's job once sending is built.
- Template `variables` now holds what each gap stands for (`["Name", "Amount"]`), from the gap buttons. Older rows held `"{{1}}"`; the form treats those as unnamed.
- Image upload for posts, inbox attachments and the call audio player wait for file storage (Supabase Storage not wired).

## 2026-12-24: Google: run Ads and Business Profile from RaaS (docs/plans/2026-12-24-google-manager.md)
Doc pages below were read on 2026-12-24. Nothing was run against the owner's live Ads account or profile; tests mock Google.
- Making an ad on Google is one `googleAds:mutate` with temporary ids (-1 budget, -2 campaign, -3 ad group): budget, Search campaign, a proximity criterion, ad group, responsive search ad (3 to 15 headlines of 30 letters, 2 to 4 descriptions of 90), keywords. Google needs a billing setup on the account first; its refusal is shown as Google said it and nothing is saved. Docs: https://developers.google.com/google-ads/api/docs/campaigns/search-campaigns/getting-started , https://developers.google.com/google-ads/api/docs/mutating/overview
- `contains_eu_political_advertising` is required on new campaigns; RaaS sends DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING (Indian businesses). Bidding: Maximize conversions.
- Radius: `ProximityInfo` with the Business Profile's address (`storefrontAddress`), else the tenant's city; radius in km. Docs: https://developers.google.com/google-ads/api/docs/targeting/location-targeting
- Budget: Google takes a daily budget, so RaaS sends monthly / 30.4 (in micros). Pause, start again and a new budget update the same campaign and budget. UTM tags (`utm_source=google&utm_medium=cpc&utm_campaign=raas-<id>`) go in the campaign's final URL suffix; website forms already save them and `gclid`.
- Access: developer tokens were retired on 2026-09-09; the Cloud project's access level decides limits (Test 15,000 operations a day on test accounts, Explorer 2,880 on real accounts, Basic 15,000, Standard no limit) and "permissible use" decides whether ads may be made. The owner applies in Cloud Console. Docs: https://developers.google.com/google-ads/api/docs/get-started/dev-token , https://developers.google.com/google-ads/api/docs/api-policy/access-levels
- Not built, with reasons: new Ads accounts (`CreateCustomerClient` only from a manager account that has spent over $1,000: https://developers.google.com/google-ads/api/docs/account-management/create-account ); adding a card (the API links an existing payments profile only: https://developers.google.com/google-ads/api/docs/billing/billing-setups ); invoices (monthly invoicing accounts only: https://developers.google.com/google-ads/api/docs/billing/invoice ); Customer Match (eligibility rules: https://developers.google.com/google-ads/api/docs/remarketing/audience-segments/customer-match/get-started ); WhatsApp message assets (allowlist: https://developers.google.com/google-ads/api/docs/assets/business-message-assets ); Q&A (API discontinued 2025-11-03: https://developers.google.com/my-business/content/sunset-dates ); Business Messages (gone). To verify: call and lead form asset pages (404 on 2026-12-24), a Business Profile products API.
- Sync (job `marketing.google_sync`, at most once an hour per business; the hour is stamped before Google is asked, so a failing Google is not asked every tick): daily numbers of the ads RaaS made (this month and the last 7 days) into AdMetric, from GAQL `FROM campaign WHERE campaign.id IN (...) AND segments.date BETWEEN ...`; each ad's `policy_summary.approval_status`, `ad_strength` and the policy findings of type PROHIBITED, LIMITED, FULLY_LIMITED or AREA_OF_INTEREST_ONLY. A new disapproval tells owners and admins. Docs: https://developers.google.com/google-ads/api/docs/query/grammar , https://developers.google.com/google-ads/api/fields/v26/ad_group_ad , https://developers.google.com/google-ads/api/reference/rpc/v26/PolicyTopicEntryTypeEnum.PolicyTopicEntryType
- Hard cap: an ad whose spend this month reaches its own monthly budget, or every RaaS ad once their month total reaches the monthly budget on the Google page, is paused on Google and in RaaS, logged as autopilot, and the owner is told. It stays paused until the owner starts it again (no restart on the 1st). Google's own numbers lag by hours, so the cap can be passed by up to a few hours of spend.
- Reviews: the last 50 Google reviews (`reviews.list` default order is newest change first, page size up to 50) go into `Review`; a reply made on Google fills `reply_body`. A new review of 1 to 3 stars tells the owner, except on the first sync (old reviews). Docs: https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/list
- Change history: `ad-campaigns/{id}/history` lists RaaS's own changes (`marketing.ad_changed` events: a person or autopilot), then Google's `change_event` rows for the campaign from the last 29 days (Google keeps 30 and needs a LIMIT). Google rows with client type GOOGLE_ADS_API are RaaS's own and are left out. Docs: https://developers.google.com/google-ads/api/docs/change-event , https://developers.google.com/google-ads/api/fields/v26/change_event
- Ad controls (`ad-campaigns/{id}/google`): GET reads keywords (`ad_group_criterion`), blocked searches and days and hours (`campaign_criterion` of type KEYWORD and AD_SCHEDULE), bidding (`campaign.bidding_strategy_type`, `maximize_conversions.target_cpa_micros`, `ad_group.cpc_bid_micros`) and the searches that showed the ad in the last 30 days (`search_term_view`), live, when the panel opens. POST makes one change through `googleAds:mutate`. Only criteria of the ad's own campaign or ad group are accepted (the account may hold other campaigns). Docs: https://developers.google.com/google-ads/api/docs/targeting/criteria (keywords at campaign level can only be excluded), https://developers.google.com/google-ads/api/fields/v26/search_term_view , https://developers.google.com/google-ads/api/reference/rpc/v26/AdScheduleInfo (hours 0 to 24, minutes ZERO, fields fixed after create, so new hours remove the old criteria and add new ones in one request), https://developers.google.com/google-ads/api/docs/campaigns/bidding/assign-strategies ("To update a campaign's bidding strategy, in a CampaignOperation.update, set the fields of the Campaign"), https://developers.google.com/google-ads/api/reference/rpc/v26/MaximizeConversions
- Bidding offered: Maximize conversions; Maximize conversions with a target cost per enquiry (`target_cpa_micros`; Google's Search campaigns use target CPA this way); Manual CPC with the ad group's `cpc_bid_micros`, Enhanced CPC off. To verify live: that `target_cpa_micros` 0 clears a target.
- "Block this search" adds the search as an EXACT negative keyword on the campaign.
- Trend: 7, 30 or 90 days of spend, clicks or enquiries (Google conversions) from AdMetric; the sync reads the last 90 days. No date picker: the three periods cover what the owner asked.
- Profile editor (`marketing/google/profile`): GET reads the location with a readMask, `getGoogleUpdated` (Google's own edits: `diffMask` names the fields, `pendingMask` edits still being checked), the Voice of Merchant state (verified, needs verifying, waiting, suspended, guidelines) and the place action links. PATCH sends one `locations.patch` with an `updateMask` of only the changed fields (phone, website, description, opening hours, holiday hours, services with prices) and keeps the extra phones and Google's structured services. Edits do not go live until Voice of Merchant is held. Docs: https://developers.google.com/my-business/reference/businessinformation/rest/v1/locations/patch , https://developers.google.com/my-business/reference/businessinformation/rest/v1/locations/getGoogleUpdated , https://developers.google.com/my-business/reference/verifications/rest/v1/locations/getVoiceOfMerchantState
- "Keep Google's" sends Google's values as ours; "Put mine back" sends ours again. To verify live: that either clears `hasGoogleUpdated`.
- Booking link: the Book button is a place action link of type APPOINTMENT; RaaS changes the first editable one (`patch` with `updateMask=uri`) or makes one (`create`). https only. Docs: https://developers.google.com/my-business/reference/placeactions/rest/v1/locations.placeActionLinks , .../locations.placeActionLinks/create , .../locations.placeActionLinks/patch , .../locations.placeActionLinks/list
- Several locations: the location list now covers every Business Profile account of the Google login. The Google page picks one location; switching it changes which profile the editor, stats and review sync use. Reviews of an earlier location stay in RaaS. Per-location reviews and stats side by side are not built; add them when a business runs two branches.
- Google posts (job `marketing.google_posts`, every tick): an approved Social post (status scheduled) with the Google profile among its targets goes out once its time comes, as `localPosts.create` with topic STANDARD and the post text. Google down or over quota (5xx, 429): the next tick tries again. Google refuses: that target fails with Google's words on the post card and the owner is told. Text only for now: a post photo must be a public link and RaaS keeps no photo files yet. Instagram, Facebook and LinkedIn targets are still not published, so a post with them stays scheduled. Docs: https://developers.google.com/my-business/reference/rest/v4/accounts.locations.localPosts/create , https://developers.google.com/my-business/reference/rest/v4/accounts.locations.localPosts
- Photos (`marketing/google/photos`): list, add from a public https link (`media.create` with `sourceUrl` and a category; Google copies it and keeps its own link), remove. Category LOGO is deprecated (Google maps it to PROFILE), so RaaS offers PROFILE. Docs: https://developers.google.com/my-business/reference/rest/v4/accounts.locations.media , .../accounts.locations.media/create , .../accounts.locations.media/list , .../accounts.locations.media/delete
- Reviews are now read 50 at a time (`pageSize=50`, the most `reviews.list` allows), as the sync note above says; it read 20 before.
- Review requests: "Ask for a review" on a contact (`POST marketing/review-requests {contact}`) queues the profile's review link (`metadata.newReviewUri`, the same link the Google page shows; read once, kept in the profile's settings, read again after a location switch) on WhatsApp, queued like every WhatsApp message. Only contacts whose latest WhatsApp consent is opted in, as for campaigns. With the reviews autopilot on, a finished booking (`booking.attended`) asks too, at most once in 90 days per contact; a failure never stops the booking. The text asks every customer the same neutral way: Google forbids asking only happy customers and offering anything for a review. Docs: https://support.google.com/contributionpolicy/answer/7400114
- Clinics never ask (the NMC note above): the server refuses and the button is hidden.
- Setup health (`marketing/google/health`): billing from GAQL `billing_setup.status` (APPROVED ready, PENDING being checked, else none; Google runs no ads without one), the profile's Voice of Merchant state, and whether the account has a call asset and a location sync asset set. Each part is read alone. Docs: https://developers.google.com/google-ads/api/fields/v26/billing_setup , https://developers.google.com/google-ads/api/fields/v26/customer_asset , https://developers.google.com/google-ads/api/fields/v26/asset_set
- Advertiser identity verification: `IdentityVerificationService.GetIdentityVerification` exists and is rate limited, but its REST path is not documented, so RaaS does not call it (to verify). The page links Google's help on it instead. Docs: https://developers.google.com/google-ads/api/docs/account-management/advertiser-identity-verification , https://support.google.com/adspolicy/answer/9703665
- Call button on ads: one `googleAds:mutate` with a call asset (country IN, the 10 digits) and a customer asset of field type CALL, so every ad of the account shows it. Docs: https://developers.google.com/google-ads/api/reference/rpc/v26/CallAsset , https://developers.google.com/google-ads/api/reference/rpc/v26/CustomerAsset , https://developers.google.com/google-ads/api/reference/rpc/v26/AssetFieldTypeEnum.AssetFieldType
- Address on ads: a LOCATION_SYNC asset set (owner BUSINESS_OWNER) from the one picked Business Profile location, with the Google login's access token and email, which Google asks for, then linked to the account with `customerAssetSets:mutate` (not part of `googleAds:mutate`). Business Profile ids are uint64 and the filter is int64, so ids over 2^63 are wrapped as Google says. Google allows one such set per account. To verify live: the `customerAssetSets:mutate` REST path (taken from the documented pattern `customers/{id}/{resource}:mutate`), and whether syncing goes on after the access token expires. Docs: https://developers.google.com/google-ads/api/docs/assets/location-assets , https://developers.google.com/google-ads/api/reference/rpc/v26/BusinessProfileLocationSet , https://developers.google.com/google-ads/api/reference/rpc/v26/MutateOperation , https://developers.google.com/google-ads/api/rest/examples
- Bookings back to Google (job `marketing.google_conversions`, off unless `GOOGLE_SEND_CONVERSIONS=1`): a finished booking (`booking.attended`) whose contact sent a website form with a `gclid` in the 90 days before goes to Google Ads with the Data Manager API (`events:ingest`, event source IN_STORE, the timeline event id as `transactionId` so a booking sent twice counts once). It goes to an UPLOAD_CLICKS conversion action "RaaS: finished bookings" (category BOOK_APPOINTMENT) that RaaS makes once. Only the click id is sent: no phone, email or money (bills live in Sales; a value can follow when a sale event carries one). The first run looks back 7 days. Google down: next tick; Google refuses: the owner is told and those bookings are not sent again. Docs: https://developers.google.com/data-manager/api/reference/rest/v1/events/ingest , https://developers.google.com/data-manager/api/devguides/events/google-ads/offline/send-events (the action must be UPLOAD_CLICKS), https://developers.google.com/data-manager/api/devguides/concepts/destinations , https://developers.google.com/google-ads/api/reference/rpc/v26/ConversionAction , https://developers.google.com/google-ads/api/reference/rpc/v26/ConversionActionTypeEnum.ConversionActionType
- Why off by default: the `datamanager` scope is sensitive. With the flag on, Connect Google asks for it, so the owner connects again; the Cloud app needs Google's OAuth verification before other businesses can use it, and the Data Manager API must be enabled in the Cloud project. Docs: https://developers.google.com/data-manager/api/get-started/set-up-access , https://developers.google.com/data-manager/api/devguides/concepts/oauth-verification
