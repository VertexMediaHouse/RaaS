# Roadmap

Order follows the product owner: Marketing first. One module at a time, with tests. Status updated after each task.

## Phase 0: foundation (done 2026-12-17)
- [x] Monorepo, local Postgres (no Docker), Django + DRF, web app shell
- [x] Supabase-JWT auth, tenant memberships, RLS on every tenant table + isolation tests
- [x] Login and registration (2026-12-19): phone code on WhatsApp or SMS through Supabase, Continue with Google through Django, three-step registration in English, Hindi and Gujarati; tests in server/tests/test_google_login.py and client/web/src/pages/Auth.test.tsx. Not yet tried with real Supabase or Google keys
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
- [x] L4.1 Dashboard (2026-12-23): `GET /api/dashboard`, one section per module (`dashboard.py`), permission and record scope per section, attention list, previous period; tests in server/tests/test_dashboard.py
- [x] L4.2 Notifications from events (2026-12-23): new lead (owner, else admins), deal handed to someone, booking for the staff member, overdue invoice once (job); tests in server/tests/test_notifications.py
- [x] L4.3 Platform billing (2026-12-23): `GET /api/billing` (plan, counted results × fee, total for the period), `GET /api/billing/plans`; subscriptions read-only for the app role; tests in server/tests/test_billing.py. Not built: invoicing the business, payment gateway, trial expiry, period rollover
- [x] L4.4 Assistant (2026-12-23): `/api/assistant/threads` and `threads/{id}/messages`; Claude (Messages API, tool use) answers from one read-only tool that opens allow-listed GET APIs as the asker; threads stored verbatim and replayed append-only; tests in server/tests/test_assistant.py (Claude faked). Not tried with a real key yet. Not built: a screen, streaming, a usage cap per business
- [x] Member check (2026-12-23): every `*_user_id(s)` field on any API must be an active member of the tenant (was only on some modules)
- [ ] L5 integrations (doc verification first)
- [x] Clinics version (2026-12-23, plan docs/plans/2026-12-23-clinics.md): `clinic` industry template (patient date of birth and gender, Doctor and Receptionist roles); clinic sidebar and screens Home, Today (waiting, with doctor, done; walk-ins; bills by UPI, cash or card; receipts), Bookings (doctor-wise free times, move, cancel), Patients (consent, visits, bills), Leads (New, Booked, Lost), Messages (reminders and dues to patients who agreed), Doctors and timings; business switcher in the sidebar; `seed_clinic` demo. Tests in server/tests/test_clinic.py and client/web/src/pages/clinic/clinic.test.ts. Not built: sending from the server (WhatsApp click-to-chat links for now), medical records, doctor leave, message translations
- [x] Board tables (2026-12-23): Tally sync queue and ledger cache, statutory filings calendar, recruitment (openings, candidates), credits ledger, SMS channel with DLT template id, lead score, task review status, project scope. Schema and RLS only; APIs and screens not built
- [x] Clinic phone app (2026-12-23): owner's 26-screen mobile design at `#/m` (Home, Today, Bill, Bookings, Patients, Leads, walk-in, chat with urgent handover, Marketing, Google and Instagram ad wizard, ad stats, Follow-ups, Clinic setup, Ask RaaS). Ad publishing, AI replies and WhatsApp sending are demo only. Plan: docs/plans/2026-12-23-clinic-mobile.md
- [ ] Apply to Supabase: core 0005 to 0010, booking 0003, marketing 0005 to 0007, sites 0003, platform 0003 to 0005, assistant 0003, accounting 0003 and 0004, hrms 0003 and 0004, crm 0006, tasks 0003

## Phase 1: Marketing (+ CRM-lite so "qualified lead" has a definition)
Marketing order: WhatsApp → Email → Social → Google → AI voice.

### 1a. WhatsApp
- [x] Inbox: conversations, messages, read state, replies (queued)
- [x] Every new chat becomes a lead in CRM (event handler)
- [x] Leads kanban; first reach of Qualified/Won on a marketing lead = 1 counted result
- [x] Dashboard: qualified leads (30 days, all time), pipeline, who is waiting
- [ ] Verify WhatsApp Business Platform docs (see DECISIONS "To verify"), then: webhook (signature check, tenant lookup), send adapter, delivery statuses
- [ ] Per-tenant number onboarding
- [x] Consent ledger API (2026-12-23): `/api/marketing/consents`, append-only; the latest row per contact and channel is the answer
- [ ] Broadcasts with approved templates, only to contacts who opted in
- [ ] Automatic follow-ups
- [ ] AI replies around the clock (Claude API), with handover to a person
- [ ] Mobile: inbox + follow-ups (field companion)

### 1b. Email · 1c. Social · 1d. Google · 1e. AI voice
- [x] Google: connect flow and Ads account picker (2026-12-19), tests in server/tests/test_google_client.py and client/web/src/pages/GooglePage.test.tsx. Tried with a real Ads account on 2026-12-24
- [x] Google: Business Profile API quota granted, live data on the Google page (2026-12-24): profile details, review count and rating, campaign daily budgets; the location lookup retries until it finds one. Reviews need "Google My Business API" enabled in Cloud Console
- [x] Google: run Ads and Business Profile from RaaS (2026-12-24), plan docs/plans/2026-12-24-google-manager.md: ads go live on Google with landing page and UTM tags; start, pause, budget; hourly sync of numbers, Google's verdict and ad strength, a hard monthly cap; change history; keywords, blocked searches, bidding, days and hours; 7/30/90-day trend; profile editor (phone, website, description, hours, holiday hours, services, booking link, Google's own edits, verification) with a location switch; Google posts from approved Social posts; photos by link; review requests on WhatsApp (never for clinics); setup health with call and address extras; finished bookings back to Google Ads behind `GOOGLE_SEND_CONVERSIONS`. Tests mock Google: none of it was tried on the live account
- [ ] Google: try each write on a test Ads account; the "to verify" items in DECISIONS (target CPA 0, hasGoogleUpdated, customerAssetSets path, location sync after the token expires, identity verification REST)
- [x] Marketing, every screen (2026-12-24): Inbox triage (needs-you, assign, pause AI, close); overview revenue and ROI per channel; WhatsApp page on real data with bulk messages; Social, Email and AI calls buttons work; new Ads, Templates, Audience (segments, consent ledger) and AI training pages; website editor, domain and forms save. Outside channels are demo only. Call recordings blocked on file storage. Plan: docs/plans/2026-12-24-marketing-complete.md
- [x] Marketing UX pass (2026-12-24): live sidebar badges (approvals, chats that need you, unanswered reviews); approval cards show the message and its reach, ad drafts in the queue; confirm before discard and delete; inbox channel filter and template picker; Social, Email and AI calls restyled, with Today, plan-a-post-on-a-day, step edit and call search; voice agent trained on AI training; template gap buttons and preview; one Demo strip per channel screen. Not built: image upload, inbox attachments, call audio (no file storage). Plan: docs/plans/2026-12-24-marketing-ux.md

Email, Social and AI voice are not started. Each starts with a docs-verification task.

## Later phases (from docs/SPEC.md, order to confirm)
CRM (full) · Tasks · Customer support tickets · Accounting (GST, e-invoice, Tally export) · Inventory (depth to decide) · HRMS · Business events · Requirement marketplace · Platform-wide (roles, integrations hub, AI assistant) · Billing for the hybrid plan (subscription + result fees; gateway to decide).
