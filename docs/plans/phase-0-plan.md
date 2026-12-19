# RaaS platform: Phase 0 plan (planning + setup only)

## Context
`d:\AI\Raas Development` is empty: no `docs/SPEC.md`, no code, not a git repo. Goal: one multi-tenant web + mobile system that runs a whole business, India first (GST, INR), any industry. Each module must deliver a measurable "result". This session plans and creates docs + a running skeleton. No feature code.

Answers received:
| Topic | Decision |
|---|---|
| Spec | None exists. I write `docs/SPEC.md` as a draft from the brief, for you to correct |
| Mockup | None. Fresh design system |
| Pricing | Hybrid: base subscription + result-linked fees |
| Supabase | Postgres + Auth + Storage. Django owns all business APIs. Web and mobile call Django only |
| Gateway | Decide later. Billing behind one adapter; manual invoices until chosen |
| Hosting | India region (Supabase Mumbai + Django host in or near India) |
| Mobile P1 | Field companion |
| Integrations | WhatsApp Business, GST e-invoice/e-way bill, Tally export |
| Launch | **Marketing module first** (changes the brief's Phase 1, see §4) |
| Inventory depth | Decide later (before its phase) |

## 1. Architecture
Monorepo, pnpm workspaces (JS) + uv (Python):
```
apps/web        React + TS (Vite), Tailwind, shadcn/ui (Radix), TanStack Query, React Router
apps/mobile     Expo (TS), Expo Router
backend/        Django 5.2 LTS + DRF + drf-spectacular
  config/         settings, urls
  core/           tenants, accounts(memberships, roles), contacts, timeline, notifications,
                  results, billing, integrations(credentials), modules(registry)
  modules/        marketing, crm, sales, inventory  (one Django app each)
packages/tokens   design tokens JSON -> CSS vars (web) + theme object (mobile)
packages/api      TS types generated from OpenAPI (openapi-typescript)
docs/
```
- **Core never imports modules. Modules import core.** Each module gets a `manifest.py` with key, name, permissions, nav entries, event types it emits/consumes and result metrics. `TenantModule` row enables a module per tenant.
- **Cross-module communication** goes through domain events. The writer stores the event in a `timeline_event` row plus an outbox row in the same transaction. A worker dispatches the events to the handlers.
- **Background jobs**: Procrastinate (Postgres-backed queue). No Redis. The worker uses Supabase session-mode or direct connection (needs LISTEN/NOTIFY). `ponytail:` switch to Celery + Redis if throughput demands.
- **Auth**: Supabase Auth issues JWTs. Django verifies them via the project JWKS (exact signing mode to verify in Supabase docs). Active tenant via `X-Tenant-ID` header and membership check.
- **API contract**: drf-spectacular gives OpenAPI, and `packages/api` types are generated from it. Web and mobile use the same types.

## 2. Data model (one customer, one timeline)
Every tenant table has `tenant_id uuid not null`. Money is stored as integer paise with currency `INR`.
- `tenant` (name, GSTIN, state code, plan), `membership` (auth user id, tenant, role), `role`/`permission` (module-scoped).
- `contact`: **the only customer record.** Person or organisation, E.164 phones, emails, GSTIN, billing/shipping address, state (place of supply), owner, tags, lifecycle stage (subscriber -> lead -> qualified -> customer).
- `contact_identity` (kind: phone/email/wa_id/external id, value, unique per tenant) is used for dedupe and merge.
- `consent` (contact, channel, purpose, granted_at, source, revoked_at) covers DPDP and WhatsApp opt-in.
- `timeline_event` is append-only: tenant, contact_id, module, type, payload jsonb, actor, occurred_at, source_ref. Every module writes here, and the contact page shows one merged timeline.
- `notification`, `outbox`, `audit_log`, `integration_credential` (encrypted), `result` (§3).
- Modules link to `contact_id` and never copy customer fields. Examples: Marketing has `campaign`, `form`, `segment`, `message`, `attribution` (utm/source/campaign per contact touch). CRM has `pipeline`, `deal`, `task`. Sales has `quote`, `order`, `invoice`. Inventory has `product`, `location`, `stock_move`.

## 3. Results: what each module delivers and how we track it
`result` ledger: tenant, module, metric, value, unit, contact_id?, source_event_id, occurred_at, status (counted/disputed/void). Rows are derived **only** from timeline events by deterministic rules, so they can be recomputed and audited. Hybrid billing reads this ledger.

| Module | Primary result (billable candidate) | Supporting metrics |
|---|---|---|
| Marketing | Qualified leads delivered (valid phone, consent, accepted into CRM) | Cost per lead, source/campaign attribution, WhatsApp delivery/read/reply rates |
| CRM | Deals won (count, INR) | Speed-to-lead, follow-up completion, stage conversion |
| Sales | Revenue collected (paid invoices, INR) | Quote->order rate, DSO, e-invoices issued on time |
| Inventory | Stock-out days avoided | Stock accuracy, turns, dead stock value |
| Billing | Platform MRR + result fees (internal) | Churn, collection rate |

Every dashboard shows a result card per module with target, actual and trend.

## 4. Roadmap (flag: Phase 1 changed per your answer)
The brief says Phase 1 = core + CRM + Sales + Inventory + billing. Your answer says launch Marketing first. Proposed:
- **Phase 0 (this session):** docs, repo, running skeleton.
- **Phase 1:** Core (tenants, auth, roles, contacts, timeline, notifications, results, billing adapter + manual invoices) + **Marketing** (lead forms + UTM capture, segments, WhatsApp template broadcasts + inbox, campaign result dashboard) + **CRM-lite** (lead pipeline, tasks/follow-ups). CRM-lite is needed so "qualified lead" has a definition. Mobile: lead inbox, follow-ups, notifications.
- **Phase 2:** Sales (quotes, orders, GST invoices, e-invoice via IRP/GSP, payments) + Tally export + payment gateway choice.
- **Phase 3:** Inventory (depth decided at phase start) + e-way bill. Mobile barcode scan.
- **Phase 4+:** further modules via the same manifest contract.

Each module is built one at a time, with tests. Docs are updated after each task.

## 5. Integrations
Live verification failed this session (tool error). **Nothing below is a claimed fact.** Each row lists what to verify in official docs before the integration's task starts. Findings and links go into `docs/DECISIONS.md`.

| Integration | Phase | Verify: access/approval | Verify: cost | Verify: lead time + limits |
|---|---|---|---|---|
| WhatsApp Business Platform (Meta Cloud API) | 1 | Business verification. Per-tenant number: Embedded Signup / Tech Provider requirements. Template approval. Opt-in policy | Current pricing model and INR rates per category (marketing/utility/auth/service) | Verification + template review times, messaging tier limits, quality rating rules, webhook signature scheme |
| GST e-invoice (IRP) | 2 | Direct API vs GSP access, sandbox, per-tenant credentials | GSP fees | Turnover threshold, reporting time limits, cancellation window, IRN/QR rules |
| e-way bill | 3 | API access route (direct/GSP) | GSP fees | Value threshold, validity rules |
| Tally export | 2 | No account needed: confirm TallyPrime XML import format and voucher schema | None expected | Version compatibility |
| Payment gateway (TBD) | 2 | KYC, subscriptions/e-mandate support | MDR/fees | Onboarding time, RBI e-mandate limits |
| Supabase | 0 | Mumbai region availability, JWT signing keys/JWKS | Plan tiers | Connection limits, pooler modes |

Rule: we never call an API capability "available" until a doc link is recorded.

## 6. Design system, navigation, shared UI
- **Tokens** (`packages/tokens`): neutral slate scale, one brand accent, success/warn/danger, 4px spacing grid, radius 8, one sans family with tabular numerals, light + dark. Web gets CSS variables (Tailwind theme). Mobile gets a theme object.
- **Web nav** (Odoo-simple): left sidebar = module switcher (enabled modules only). Top bar = tenant switcher, global search (contacts first), "+ Create", notifications, profile.
- **Shared patterns**, built once in `apps/web/src/ui` and used by every module:
  - List view: table, filters, saved views, bulk actions, CSV export.
  - Record view: header with status pipeline, tabs, and the contact timeline panel on the right.
  - Kanban.
  - Drawer forms.
  - Result card + KPI tiles.
  - Empty, loading and error states.
- **India formats**: `Intl` `en-IN` for lakh/crore and ₹. Dates as DD MMM YYYY. Validation for GSTIN, state code and E.164 phone numbers.
- **Mobile**: bottom tabs Inbox, Contacts, Follow-ups, Approvals, More. Admin and setup stay web-only.
- The premium finish comes from spacing, type and motion restraint, not decoration. Design skills are used at build time.

## 7. Security
- **RLS on every tenant table:** `tenant_id = current_setting('app.tenant_id')::uuid`. Also `FORCE ROW LEVEL SECURITY`, so table owners don't bypass it.
- **Django database roles:** Django runs as `app_user`, which has no BYPASSRLS and is not the owner. Middleware runs `SET LOCAL app.tenant_id` inside each request transaction (`ATOMIC_REQUESTS`; works with the transaction pooler). Migrations run as a separate owner role.
- **Policies live in Django migrations** (`RunSQL`), so there is one schema source.
- **Second layer:** a tenant-scoped default manager in the ORM.
- **Automated test:** for every tenant model, tenant A cannot read or write tenant B's rows through ORM, raw SQL or API.
- **Lock down Supabase Data API:** clients never query Postgres directly. Revoke `anon` and `authenticated` access on app tables, or keep the tables out of the exposed schema.
- **Storage:** private buckets only; Django issues short-lived signed URLs.
- **Secrets:** `.env` stays local and gitignored, with `.env.example` committed. The service_role key and DB owner credentials are backend-only. Production secrets live in the host's secret store.
- **OAuth/integration tokens:** encrypted at rest in `integration_credential` (Fernet key from env; `ponytail:` move to KMS when hosting is fixed). They are never serialised to clients, rotation is supported, and access is audit-logged.
- **Webhooks:** verify signatures, enforce idempotency keys, rate-limit.
- **DPDP:** consent ledger, per-contact export/delete, India data residency.

## 8. Risks and spec issues
1. **No spec.** "Any industry" plus "whole business" is unbounded. Industry differences go in config (fields, pipelines, tax), never forks.
2. **Phase 1 conflict:** the brief says CRM + Sales + Inventory, the answer says Marketing first. The plan follows the answer. Please confirm.
3. **Hybrid pay-per-result invites disputes.** Result definitions must be contractual, deterministic and auditable, with a dispute status. Decide which metric is billable per module before Phase 1 billing.
4. **Multi-tenant WhatsApp** likely needs each tenant's own number and a Meta onboarding flow. Lead times and policy are outside our control. Verify first, since it is on the Phase 1 critical path.
5. **Django + Supabase** means two auth layers and RLS through an app role. One misconfigured role silently bypasses isolation, which is why the isolation test is mandatory in CI.
6. **Local Supabase** (`supabase start`) needs Docker. If Docker is absent, use a cloud dev project or a local Postgres plus a stubbed JWT. To check at setup.
7. **Web + mobile doubles UI cost.** Mobile stays a field companion.
8. **GST e-invoicing errors carry legal and tax liability.** Use sandbox plus a manual review option first.
9. **"Simple like Odoo" vs "premium like GHL" conflict on density.** Default: Odoo density for lists, GHL polish for dashboards and the contact view.

## Phase 0 deliverables (after approval)
1. `git init` (no commits unless asked). Add `.gitignore`.
2. `docs/SPEC.md` (draft scope from brief + answers), `docs/ARCHITECTURE.md` (§1–3, §6–7), `docs/ROADMAP.md` (§4), `docs/DECISIONS.md` (ADR log: answers above + open items §5/§8).
3. `CLAUDE.md`, short rules:
   - Core never imports modules.
   - Every tenant table has RLS + an isolation test.
   - Never claim an API capability without an official-doc link in DECISIONS.md.
   - One module at a time, with tests.
   - Update docs after each task.
   - Store money as paise.
4. `.claude/settings.json` (already holds `"plansDirectory": "docs/plans"`; merge, keep it):
   - Allow: read/search, `uv run pytest`, `pnpm test/lint/typecheck`, `git status/diff/log`.
   - Ask for: installs, migrations.
   - Deny: reading `.env*`, `git push`, `rm -rf`, remote `supabase db` destructive commands.
5. `.env.example`: Supabase URL/anon/JWKS, DB URLs (app_user, owner), Django secret, encryption key, placeholder integration keys.
6. Skeleton:
   - Backend: Django `GET /api/health` (DB check) + one pytest.
   - Web: Vite app showing the shell (sidebar + topbar) and health status + one Vitest.
   - Mobile: Expo app with one screen showing health.
   - Tokens: `packages/tokens` consumed by both web and mobile.

## Verification
- `uv run pytest` in `backend/` passes (health test).
- `pnpm -r test` passes (web Vitest).
- `uv run python manage.py runserver` plus `pnpm --filter web dev`: browser shows the shell with "API: ok" (Playwright screenshot).
- `pnpm --filter mobile start`: Expo starts. Web target renders the health screen.
- `.env` is gitignored (`git check-ignore .env`).
