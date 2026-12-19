# Roadmap

Order follows the product owner: Marketing first. One module at a time, with tests. Status updated after each task.

## Phase 0: foundation (done 2026-12-17)
- [x] Monorepo, local Postgres (no Docker), Django + DRF, web app shell
- [x] Supabase-JWT auth, tenant memberships, RLS on every tenant table + isolation tests
- [x] Contacts, timeline events, event bus, results ledger
- [x] Docs, .env.example, project settings
- [ ] Expo mobile skeleton (deferred: install it with the first mobile feature)
- [x] git repo (2026-12-19): github.com/VertexMediaHouse/Raas

## Phase 0b: full database (done 2026-12-17)
- [x] Every table in docs/DATABASE.md (128 tables, 14 new module apps), RLS forced on all 118 tenant tables
- [x] Composite tenant FKs, append-only ledgers, read-only platform tables, accounting triggers, audit log, booking overlap constraint, marketplace sharing policies, webhook routing function
- [x] CRM: pipelines and stages are rows (existing deals migrated to a default "Sales" pipeline); quotes
- [x] Applied locally and to Supabase project `vcbmroqvrjyfzxaexdsk`; tests in server/tests/test_schema.py
- [ ] APIs and screens for the new tables come with each module below

## Phase 0c: backend, layer by layer (plan: docs/plans/backend-layers.md)
- [x] L1 kernel (2026-12-17): API base (`core/api.py`), permissions and record scope, numbering, GST math, secrets, notifications, approvals, jobs + `manage.py tick`; tests in server/tests/test_kernel.py
- [x] L2 core APIs (2026-12-17): signup, tenant, members, roles, teams, contacts (merge, timeline, identities, addresses), custom fields, custom objects, catalog and price lookup, files (metadata), approvals, notifications, devices, connections, sequences, audit log, reference data; tests in server/tests/test_core_api.py
- [x] L3.1 CRM (2026-12-17): pipelines, stages, deals API (paginated; client updated), quotes with GST and numbering, discount approval, quote expiry job; tests in server/tests/test_crm.py
- [x] L3.2 Tasks (2026-12-17): projects, tasks (my work, overdue, recurring FREQ/INTERVAL), comments, assignment notifications; tests in server/tests/test_tasks_support.py
- [x] L3.3 Support (2026-12-17): tickets (TKT numbers, first response, resolved), replies and internal notes, timeline events
- [x] L3.4 Accounting (2026-12-17): chart of accounts on signup, documents with GST (draft, post, void), credit/debit notes, payments and allocations, manual journals, reversals, review queue, books lock, bank import and matching, reports (trial balance, P&L, balance sheet, receivables/payables ageing, GST summary, journal CSV); tests in server/tests/test_accounting.py. Postings from other modules' events come with those modules.
- [x] L3.5 Inventory (2026-12-17): warehouses, append-only stock moves with weighted-average cost, levels, batches with expiry, serials, transfers, opening and adjustments, purchase orders (approval, partial receipts), deliveries (pack, dispatch, delivered, return), BOM and production, reorder alerts job; tests in server/tests/test_inventory.py
- [x] L3.6 Sales/POS (2026-12-17): registers, shifts (cash count), tables, orders priced from price lists with add-ons and GST, payments, confirm/fulfil/complete/cancel, kitchen display; a completed order moves stock (inventory) and posts a sales invoice with its payments (accounting); tests in server/tests/test_sales.py
- [x] L3.7 Subscriptions (2026-12-17): plans (membership, package, fee plan, retainer, AMC), subscriptions with installments, daily billing job (recurring periods, due installments invoiced by accounting), pay and waive, pause/resume, cancel, sessions and visits, renew or expire fixed terms; tests in server/tests/test_subscriptions.py
- [x] L3.8 Booking (2026-12-18): resources, services, availability, time off, free slots, class sessions, bookings (confirm, check-in, complete, no-show, cancel), public booking page; tests in server/tests/test_booking.py, test_sites.py
- [x] L3.9 Field service (2026-12-18): jobs (JOB numbers, technician, schedule, checklist, status flow), parts and labour; a completed job moves stock, invoices billable lines and uses an AMC visit; tests in server/tests/test_service.py
- [x] L3.10 Sites (2026-12-18): pages, forms, public page and form submission without sign-in (leads in CRM), submissions; tests in server/tests/test_sites.py
- [x] L3.11 HRMS (2026-12-18): departments, employees (PAN and bank account encrypted), holidays, attendance, leave with balances and approval, salary structures, payroll runs (approve, pay, CSV for the CA) posted to accounting, time entries, KPIs, self service under `/me`; tests in server/tests/test_hrms.py
- [x] L3.12 Business events (2026-12-18): listings loaded by `manage.py load_listings` (CSV), registrations, leads met at an event; tests in server/tests/test_events_marketplace.py
- [x] L3.13 Marketplace (2026-12-18): profiles, requirements, responses, messages, daily close job; tests in server/tests/test_events_marketplace.py
- [x] Web screens from the design exports (2026-12-19): 32 static pages generated from docs/designs into client/web/src/pages, with a sidebar and routes from `src/routes.tsx` (see DECISIONS); a smoke test renders every route (client/web/src/routes.test.tsx)
- [ ] Wire the generated screens to the module APIs, one module at a time (done: Tasks, 2026-12-19; Marketing, 2026-12-19, see below; next: Sales, Accounts, Inventory, HR, Events, Requirements, Settings); restyle Inbox, Pipeline and Contacts to the new designs
- [x] Working demo on the sample data (2026-12-19): every generated screen is wrapped in `src/mock.tsx`, so its tabs, switches, filters, add/edit/delete forms, approvals, export, import and date pickers work on the designs' sample data until the screen is wired (see DECISIONS). Meetings is hand-written with a working day/week/month calendar. Checks in client/web/src/mock.test.tsx
- [x] Marketing APIs and screens (2026-12-19): `/api/marketing/` channel accounts, templates, segments, campaigns, sequences (with steps and enrolment counts), posts (with targets, calendar by date), calls (read only), reviews (the reply is kept locally), agents, ad campaigns and metrics, and `summary` (leads, qualified leads, spend, cost per lead, calls, email, posts, reviews and what waits for approval, for ?from=&to=). The Marketing overview, Email, AI calls, Social, Website and Website forms screens read them, and the demo seed fills them. Not built: sending to and syncing from providers (all "to verify"), visitor counts, follower and reach numbers, per-step email rates. Tests in server/tests/test_marketing.py
- [ ] L4 dashboard, notifications from events, assistant, platform billing
- [ ] L5 integrations (doc verification first)
- [ ] Apply core 0005/0006, marketing 0005 and sites 0003 to Supabase

## Phase 1: Marketing (+ CRM-lite so "qualified lead" has a definition)
Marketing order: WhatsApp → Email → Social → Google → AI voice.

### 1a. WhatsApp
- [x] Inbox: conversations, messages, read state, replies (queued)
- [x] Every new chat becomes a lead in CRM (event handler)
- [x] Leads kanban; first reach of Qualified/Won on a marketing lead = 1 counted result
- [x] Dashboard: qualified leads (30 days, all time), pipeline, who is waiting
- [ ] Verify WhatsApp Business Platform docs (see DECISIONS "To verify"), then: webhook (signature check, tenant lookup), send adapter, delivery statuses
- [ ] Per-tenant number onboarding
- [ ] Consent ledger (opt-in), then broadcasts with approved templates
- [ ] Automatic follow-ups
- [ ] AI replies around the clock (Claude API), with handover to a person
- [ ] Mobile: inbox + follow-ups (field companion)

### 1b. Email · 1c. Social · 1d. Google · 1e. AI voice
Not started. Each starts with a docs-verification task.

## Later phases (from docs/SPEC.md, order to confirm)
CRM (full) · Tasks · Customer support tickets · Accounting (GST, e-invoice, Tally export) · Inventory (depth to decide) · HRMS · Business events · Requirement marketplace · Platform-wide (roles, integrations hub, AI assistant) · Billing for the hybrid plan (subscription + result fees; gateway to decide).
