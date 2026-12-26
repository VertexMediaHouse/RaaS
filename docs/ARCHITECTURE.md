# Architecture

## Layout
```
.claude/            Claude Code material: CLAUDE.md (repo rules), settings.json
client/             all frontend (pnpm workspace)
  web/              React 19 + TS, Vite, Tailwind 4. Hash routes. Talks only to Django /api.
    src/routes.tsx  every hash route and the sidebar (NAV; CLINIC_NAV for a business whose industry is clinic); App.tsx draws the shell from it
    src/pages/clinic/  the clinic version: Home, Today (queue), Bookings, Patients, Leads, Messages, Doctors; clinic.ts holds its pure rules
    src/pages/m/       the clinic app on the phone (#/m/...): own shell and bottom tabs, reuses pages/clinic; m.ts holds its pure rules
    src/auth.ts, pages/Auth.tsx  login and registration (phone, Google); authText.ts has the en/hi/gu text
    src/pages/<module>/  screens; most are generated from docs/designs by scripts/design2tsx.py
  tokens/           Colours, radius, font. Web sets them as CSS variables; mobile will import the object.
  mobile/           Expo field companion (not created yet, see ROADMAP)
server/             all backend
  config/           settings (env-driven, reads ../.env), urls
  core/             tenants, memberships, auth, contacts, timeline events, results, RLS helpers
    api.py          TenantViewSet + crud() + router: every API is built from these (pagination, filters, perms, scope)
    access.py       permission codes and record scope
    endpoints.py    core REST APIs (L2); views.py: health, me, results, activity, dev token
    google_login.py Continue with Google: OAuth flow, session cookie, logout; cors.py allows FRONTEND_URL only
    contacts.py     phone normalising, dedupe by identity, merge, custom field validation
    approvals.py    approval request/decide; catalog.py price lookup; numbering.py document numbers
    gst.py          GST arithmetic; secrets.py Fernet for connection secrets; notify.py in-app notifications
    jobs.py         @every periodic jobs, run per active tenant by `manage.py tick` or `POST /api/jobs/tick`; one tick at a time (advisory lock)
    proxy.py        trusts the visitor IP from the Cloudflare Worker only with PROXY_SECRET
    modules.py      ModuleConfig: loads each module's handlers.py, jobs.py and dashboard.py on startup
    dashboard.py    GET /api/dashboard: modules add a section with @section(name, perm); each user gets only the sections they may see
    public.py       endpoints without sign-in: tenant from the page slug, rate limits, honeypot
    exports.py      CSV that is safe to open in a spreadsheet
  modules/crm       pipelines, stages, deals, quotes
  modules/marketing channels, inbox, consent, templates, campaigns, sequences, AI agents, calls, posts, reviews, ads
  modules/<app>     tasks, support, accounting, inventory, hrms, events, marketplace, booking, sales, subscriptions,
                    service, sites; platform: plans and the business's bill (`/api/billing`); assistant: questions answered by Claude reading the API as the asker
                    Each app: models.py, 0001_initial, 0002_security (RLS, composite FKs, triggers)
  tests/
  scripts/db.mjs    local Postgres via embedded-postgres (no Docker); data in server/.pgdata
docs/               SPEC, ARCHITECTURE, DATABASE (target schema), ROADMAP, DECISIONS, plans/
.env                shared by server and client (never committed)
```

## Request flow
1. Web sends `X-Tenant-ID` and either `Authorization: Bearer <Supabase JWT>` (phone login) or the httpOnly `raas_session` cookie (Google login).
2. `core.auth.SupabaseJWTAuthentication` verifies the JWT (JWKS in production, HS256 secret locally) or the cookie (HS256, `JWT_SECRET`), sets `app.user_id`, checks membership, sets `app.tenant_id`.
3. Both are `set_config(..., true)`: transaction-local. `ATOMIC_REQUESTS=True` makes each request one transaction, so context never leaks between requests or pooled connections.
4. Postgres RLS policies filter every tenant table on `app.tenant_id`. No context = no rows.

## Tenancy and security
- Django connects as `raas_app`: not superuser, no BYPASSRLS, not table owner. Migrations and tests use `raas_owner` (`RAAS_DB_ROLE=owner`).
- Every tenant table: `ENABLE` + `FORCE ROW LEVEL SECURITY` (owner is filtered too). Helpers in `core/rls.py`.
- `core_tenant` is visible for tenants the user belongs to; `core_membership` rows are visible for the user's own memberships (to pick a tenant before one is active).
- Supabase Data API: migration revokes `anon`/`authenticated` on public tables if those roles exist. Clients never query Postgres directly.
- Permissions: a member without a custom role may do everything except explicit codes (`core.access.explicit`): all of `hrms.*`, changing members, roles and approval rules, deciding approvals, and the audit log. Those need owner, admin or a custom role that lists them.
- Events with `private: true` in the payload (HR) are hidden from everyone but owner and admin in the activity feed.
- Public endpoints (`core/public.py`): no sign-in. `route_tenant()` turns the page slug into a tenant, then RLS applies as usual. The `sites_page_route()` trigger keeps the slug table in step with published pages. Limits per IP: 120 reads and 10 writes a minute. Counts live in Django's cache, so several server processes need a shared cache. Set `NUM_PROXIES` when a reverse proxy is in front, or all visitors share one limit.
- Tests send API requests as `raas_app` (`tests/conftest.py`), so a missing grant fails in tests.
- Background code (seed, future workers, webhooks) uses `core.tenancy.tenant_context(tenant_id)`.

## Events and results
- `core.events.record()` writes a `TimelineEvent` and calls subscribers registered with `@on('module.type')`. Synchronous, inside the same transaction (move to outbox + worker when a handler calls an external API).
- Current flow: `marketing.inbound_message` → CRM handler creates a deal (if no open one) → `crm.lead_created`. Moving a deal to qualified/won the first time records `crm.deal_stage_changed`; if the deal came from marketing, a `Result(module=marketing, metric=qualified_lead)` is written with that event as `source_event`.
- `core.approval_decided` → CRM sends an approved quote; inventory sends an approved purchase order (rejected: back to draft).
- `core.tenant_created` → accounting seeds the chart of accounts.
- `sales.order_completed` (payload carries lines, payments, warehouse) → inventory moves stock out; accounting posts a sales invoice and receives the payments. `sales.payment_received` after completion → accounting receives it against that invoice. `subscriptions.installment_due` → accounting posts an invoice; `subscriptions.installment_paid` → receives it. All handlers run in the order's transaction: if one fails (short stock), the completion is rolled back.
- `service.job_completed` (payload carries parts) → inventory moves stock out; accounting invoices the billable lines; subscriptions uses one AMC visit. One transaction, like orders.
- `sites.form_submitted` → CRM opens a lead unless the contact already has an open one. `booking.booked` from the public page does the same for new contacts; `events.lead_captured` for people met at an event.
- `hrms.payroll_approved` → accounting posts the salary journal; `hrms.payroll_paid` → pays the salaries payable. Payloads carry run totals only, never a person's pay. `core.approval_decided` settles leave and payroll runs when an approval rule exists.
- `marketplace.response_sent` → CRM in the seller's business opens a lead for the buyer. The buyer gets a vendor contact.
- The contact page timeline is all events for that contact.

## Marketing: WhatsApp (Meta Cloud API)
- `modules/marketing/whatsapp.py` is the Graph API client (urllib, no SDK): send, mark read, templates, Embedded Signup onboarding, webhook signature and `signed_request` checks. Facts and links: docs/DECISIONS.md, "WhatsApp Cloud API".
- Meta's webhook (`whatsapp_views.webhook`, no sign-in) checks `X-Hub-Signature-256`, then turns the phone number id (or the WABA id, for template news) into a tenant with `route_tenant()`. The `marketing_whatsapp_route()` trigger keeps those `core_inboundroute` rows in step with active WhatsApp numbers. Everything after runs in `tenant_context()` under RLS.
- `services.ingest_inbound()` is the single entry for inbound messages: dedupe by provider message id, normalise phone to E.164 (or keep WhatsApp's business-scoped id as a `whatsapp` contact identity), find/create contact via `ContactIdentity`, upsert conversation, store message, record event. STOP/START write consent rows.
- A number is live when it has an active `Connection` (provider `whatsapp`) with a sealed token (`services.live()`). `send_message()` sends at once on a live number (free text only inside the 24-hour window, otherwise an approved template) and leaves the message queued otherwise (demo). Statuses from the webhook only move forward and are mirrored on bulk-message recipients.
- The chatbot (`bot.respond`) runs after the webhook commits, in a background thread: reply rules (`BotReply`) first, then the chat `Agent` on Claude, with handover to staff.
- Bulk messages and scheduled sends go through the `marketing.whatsapp_outbox` job (each tick; in production the Worker's cron, every 14 minutes).
- Dev only: `POST /api/marketing/dev/inbound` stands in for the webhook.

## API (all under /api, tenant required unless noted)
Router resources (`core/api.py`): list is `GET <path>` with cursor pagination `{next, previous, results}` (`?limit=` up to 500), exact-match filters as query params (comma = any of, `null`), `?q=` search; item is `<path>/{id}` (GET/PATCH/PUT/DELETE as allowed). Permission code `<module>.<object>.<verb>` per action. Database rule violations return 409 (`conflict`, `in_use`), RLS/grant refusals 403. A field named `*_user_id` or `*_user_ids` must hold active members of the tenant (400 otherwise); a value left unchanged on update is not checked again.

| Method | Path | Notes |
|---|---|---|
| GET | health | no auth |
| POST | jobs/tick | no tenant; `X-Proxy-Secret` = `PROXY_SECRET` (404 when unset, 403 when wrong); runs every job, `{failures}` |
| GET | me | signed in, no tenant: memberships, each with the business's `industry` |
| POST | tenants | signed in, no tenant: create a business, caller becomes owner, industry template applied |
| GET/PATCH | tenant | settings; POST tenant/close (owner) |
| router | members, roles, teams, team-members | members: one active owner always; only owners grant owner |
| router | contacts | no DELETE (archive or merge); filters kind, lifecycle_stage, is_vendor, owner_user_id, organisation, source, tag; `?archived=1` |
| GET | contacts/{id}/timeline | |
| POST | contacts/{id}/merge, contacts/{id}/archive | merge body `{other}`; archive `{restore: true}` to undo |
| router | contact-identities, addresses, custom-fields | |
| router | object-types, records, record-links | record `custom` validated against `object.<key>` fields |
| router | items, item-options, pricelists, pricelist-items | GET items/{id}/price `?contact=&qty=&pricelist=` |
| router | files, approval-rules, sequences (GET/PATCH), audit-log (GET) | |
| GET | approvals; POST approvals/{id}/decide `{status, note}`, approvals/{id}/cancel | created by modules only |
| GET | notifications `?unread=1`; POST notifications/{id}/read, notifications/read-all | own rows only |
| GET/POST/DELETE | devices | own rows; POST moves a push token to the caller |
| GET/DELETE | connections | secrets never returned |
| GET | ref/states, ref/units, ref/industries, ref/hsn `?q=`, ref/industry-templates | signed in, no tenant |
| GET | results/summary | counted results per module/metric, total and last 30 days |
| GET | results/daily | `?metric=&days=` zero-filled daily values (IST dates) |
| GET | results | latest 20 counted results with their source event (the ledger) |
| GET | activity | latest 30 timeline events across the tenant, with contact names |
| GET | dashboard | `?from=&to=` (default: this month so far; at most 366 days); `{from, to, previous, attention, <section>...}`: approvals, crm (leads by channel vs the previous period, pipeline by stage, won, open, waiting), tasks (mine), support, accounting (receivable, overdue, invoiced, received), inventory (low stock). Sections need their permission; crm and support follow record scope |
| router | assistant/threads | own threads only (owners too); GET/POST/PATCH title/DELETE |
| GET/POST | assistant/threads/{id}/messages | GET the conversation; POST `{body}` asks: `{reply, answered, messages}`; 503 when no Claude credentials, 502 when Claude stops early (nothing stored) |
| GET | billing, billing/plans | `platform.billing.view` (owner/admin): current subscription, plan and fees, period, counted results × fee per metric, total; plans: active plans |
| router | crm/pipelines, crm/stages | stages: `?pipeline=` |
| router | crm/deals | `?stage=<keys>&kind=open,qualified,won,lost&pipeline=&owner_user_id=&contact=&q=`; PATCH `stage` by key moves it (events, results) |
| router | crm/quotes | body has `lines` (item fills description, HSN, unit, GST, price); totals and number (QT/yy-yy/nnnn) computed; edit/delete only in draft |
| POST | crm/quotes/{id}/send, accept, decline | send returns 202 `{approval}` when a quote_discount rule applies; approval sends it |
| router | tasks/projects, tasks/tasks, tasks/comments | tasks: `?mine=1&open=1&overdue=1`, `recurrence_rule` |
| router | support/tickets, support/comments | tickets: `?open=1`; comments `is_internal` |
| router | accounting/accounts | GET accounts/{id}/ledger `?from=&to=`; system accounts seeded at signup |
| GET/PATCH | accounting/settings | books lock date, CA contact |
| router | accounting/documents | `kind`, nested `lines`; `?open=1&overdue=1`; POST {id}/post, {id}/void |
| router | accounting/payments | GET/POST/DELETE; POST `allocations`; POST {id}/allocate; DELETE posts a reversal |
| router | accounting/journal-entries | draft with `lines`; POST {id}/post, {id}/reverse `{on}`, {id}/review; `?review=1` |
| GET/DELETE | accounting/bank-lines | POST bank-lines/import `{account, rows}`; GET {id}/suggest; POST {id}/match `{payment}`, {id}/ignore |
| GET | accounting/reports/{trial-balance, profit-and-loss, balance-sheet, receivables, payables, gst-summary, journal.csv} | `?from=&to=&as_of=` |
| router | inventory/warehouses, inventory/lots, inventory/item-settings | item-settings: reorder level and qty; `avg_cost_paise` read-only |
| GET | inventory/levels, inventory/serials | `?item=&warehouse=&lot=`; serials `?status=` |
| GET/POST | inventory/moves | the ledger; POST `{item, warehouse, qty, kind: opening/adjustment, unit_cost_paise?, lot_no?, expires_on?, serial_no?}`; POST moves/transfer `{item, from, to, qty}` |
| router | inventory/purchase-orders | nested `lines` (rate and GST default from the item); POST {id}/send (202 when a purchase_order rule applies), {id}/receive `{lines: [{line, qty, lot_no?, expires_on?, serials?}]}`, {id}/cancel |
| router | inventory/deliveries | nested `lines`; POST {id}/pack, dispatch, delivered, returned, cancel |
| router | inventory/boms, inventory/productions | BOM nested `lines` with `scrap_bp`; POST productions/{id}/start, complete, cancel |
| router | sales/registers, sales/tables | registers: `warehouse_id` for stock |
| GET/POST | sales/shifts | `?open=1`; one open shift per register; POST {id}/close `{closing_cash_paise}` returns expected cash and difference |
| router | sales/orders | nested `lines` (`options`: ItemOption ids, frozen with price); POST {id}/confirm, pay `{mode, amount_paise}`, fulfil, complete, cancel; with `register` the open shift is attached; `?ref_type=&ref_id=` finds a visit's bill |
| GET/PATCH | sales/kitchen | open orders' lines `?kitchen_status=queued,preparing`; PATCH `kitchen_status` |
| GET | sales/payments | `?order=` |
| router | subscriptions/plans | `kind`, `interval`, `price_paise`, allowances, `duration_days`, `installments` |
| GET/POST/PATCH | subscriptions/subscriptions | POST `{contact, plan, starts_on?}` lays out installments and bills today's; PATCH only `auto_renew`, `ends_on`; POST {id}/pause `{until}`, resume, cancel, use `{kind: session/visit}` |
| GET/PATCH | subscriptions/installments | `?subscription=&status=`; PATCH amount while unbilled; POST {id}/pay `{mode, amount_paise}`, {id}/waive |
| router | booking/resources, services, availability, time-off, sessions | POST sessions/{id}/cancel, done |
| GET | booking/slots | `?service=&date=[&resource=][&step=]` free start times |
| GET/POST/PATCH | booking/bookings | `?from=&to=`; POST {id}/confirm, check-in, start (with the doctor), complete, no-show, cancel; rows carry `resource` and `contact_phone` |
| GET | booking/public/{slug}/services, booking/public/{slug}/slots | no sign-in; services with `online_bookable` |
| POST | booking/public/{slug}/book | no sign-in; `{service, starts_at, name, phone}` |
| router | service/jobs | `?from=&to=` scheduled days; POST {id}/en-route, start, complete `{signature_file?}`, cancel |
| router | service/parts | parts and labour; only while the job is open |
| router | sites/pages | landing `content`: `{headline, tagline, offer, sections: [{id, title, body, on}], domain: {name, status}}`; the server checks it, and a domain is always `pending` (connecting is not built) |
| router | sites/forms | form `fields`: `[{key, label, type, required, options, maps_to}]`; `maps_to` = contact.name/phone/email, contact.custom.*, deal.title, deal.custom.* |
| GET/DELETE | sites/submissions | `?form=&contact=` |
| GET | sites/public/{slug} | no sign-in; published page and its forms |
| POST | sites/public/{slug}/submit | no sign-in; `{form, data, utm?, consent?}`; always answers `{status: received}` |
| router | hrms/departments, holidays, leave-types, leave-balances, kpis, kpi-targets | targets return `actual` from counted results |
| router | hrms/employees | `pan`, `bank_account` write-only; GET {id}/sensitive; POST {id}/archive |
| router | hrms/attendance, hrms/time-entries | `?from=&to=` |
| GET/POST | hrms/leave-requests | POST {id}/approve `{days?}`, reject, cancel |
| router | hrms/salary-structures | nested `lines` (monthly amounts); a raise is a new row with a later `effective_from` |
| GET/POST/DELETE | hrms/payroll-runs | POST `{month}` drafts payslips; {id}/recompute, approve (202 when a payroll_run rule applies), pay `{mode, on?}`; GET {id}/missing, {id}/export (CSV) |
| GET/PATCH | hrms/payslips | `?run=`; PATCH `days_payable` or `lines` while draft |
| GET | hrms/me | the signed-in employee; POST me/check-in, me/check-out |
| | hrms/me/leave, me/team-leave, me/time, me/payslips | own rows; team-leave: approve or reject direct reports; payslips once approved |
| GET | events/listings | upcoming; `?past=1`, `?from=&to=` |
| router | events/registrations | POST {id}/leads `{name, phone or email, note?}` |
| GET/PUT | marketplace/profile | own profile, needed before posting; GET marketplace/profiles lists all |
| router | marketplace/requirements, marketplace/responses | `?mine=1`; only the writer edits; the buyer calls responses/{id}/shortlist, accept, decline |
| GET/POST | marketplace/messages | `?response=`; only the two businesses see them |
| GET/POST | marketing/consents | `?contact=&channel=&status=`; append-only (no PATCH or DELETE), latest first; the server sets `captured_at`; rows carry `contact_name` |
| GET/PATCH | marketing/conversations | `?status=`; rows carry `channel_account`; PATCH `{ai_enabled, status, assignee_user_id}` only; turning the AI back on clears `handover_reason` and `urgent_at` |
| router | marketing/segments | `filter`: `{stage, source, tags, language}` (checked); GET segments/audience `?channel=&segment=` gives `{contacts, agreed, opted_out}` from the consent ledger |
| router | marketing/campaigns | rows carry `channel` (from the channel account), `variables` (values for the template's gaps, `{name}` = contact's name) and `delivery` (recipients by status); POST {id}/send writes recipients for the segment's contacts who agreed. On a live WhatsApp number it needs an approved template with every gap filled, queues one template message each (or schedules when `scheduled_at` is ahead); otherwise nothing is sent (demo) |
| router | marketing/templates | `provider_status` may be set only to draft or pending; pending on a live WhatsApp number submits it to Meta (`external_id`, `rejection_reason` read only); editing the words sends it back to draft, a new name or language drops the Meta id; DELETE also deletes it on Meta; `variables[i]` names what `{{i+1}}` stands for (Name, Date…) |
| router | marketing/bot-replies | WhatsApp reply rules: `{channel_account, trigger: welcome|keyword|fallback, keywords, body, buttons (≤3, 20 letters), handover, position, enabled}`; needs `marketing.bot.*` |
| router | marketing/posts, marketing/post-targets | posts carry `targets` with `channel_account`, `status`, `error` and `metrics` (`url`: the post on Google); `?from=&to=` by `scheduled_at`. Job `marketing.google_posts` publishes due approved posts to the Google profile |
| router | marketing/agents | `?kind=&enabled=`; `handover_rules`: `{urgent_words, staff_words, handover, ...}`, word lists checked and lowercased |
| GET | marketing/summary | `?from=&to=`; also `revenue_paise {total, by_channel}`: payments received, credited to the channel the contact came from; `waiting_approval {campaigns, posts, reviews, ads}`; `needs_you`: open chats with the AI off or handed over. The sidebar badges read it every 60 s |
| GET/POST | marketing/conversations/{id}/messages | POST `{body}` or `{template, params}`; sent at once on a live WhatsApp number (free text only within 24 hours of the customer's last message: else 400), queued otherwise. Rows carry `status`, `error`, `template` |
| GET/POST | marketing/whatsapp/webhook | no sign-in: Meta's verify (GET) and events (POST, signed) |
| GET/POST | marketing/whatsapp/data-deletion | no sign-in: Meta's data deletion callback (`signed_request`) and its status page |
| GET | marketing/whatsapp/status | `{missing, app_id, config_id, graph_version, webhook_url, numbers: [{id, display_phone, phone_number_id, waba_id, quality_rating, status, live}]}` |
| POST | marketing/whatsapp/connect, disconnect, templates/sync | connect `{waba_id, phone_number_id, code or access_token, pin?}` (needs marketing.channel.edit); disconnect `{id}`; sync reads every template from Meta `{updated, added}` (needs marketing.template.edit) |
| POST | marketing/conversations/{id}/read | |
| GET | marketing/google/oauth/start, marketing/google/oauth/callback | connect Business Profile and Ads; separate from Google login |
| GET | marketing/google/ads-accounts | `{accounts: [{id, name, login_id}], error}`, asked live from Google |
| POST | marketing/google/config | `selected_ads_customer_id` must be one of those accounts; `selected_gbp_location` one of `gbp_locations` (every account of the login, each with its `account`); also budget, autopilot |
| GET/PATCH | marketing/google/profile | the picked Business Profile: `{phone, website, description, hours, special_hours, services, booking_link, verification, google_updates, pending_edits, can_edit_services, errors}`; PATCH any of the first seven (needs marketing.channel.edit), sent to Google as one `locations.patch`; a `marketing.profile_changed` event (`modules/marketing/google_profile.py`) |
| GET/POST/DELETE | marketing/google/photos | `{photos: [{name, url, thumb, category, at}]}`; POST `{url, category}` (public https link), DELETE `?name=` (this profile's only); needs marketing.channel.edit; `marketing.photo_added` / `photo_removed` events |
| POST | marketing/review-requests | `{contact}`: queues the Google review link on WhatsApp (needs marketing.review.edit, WhatsApp consent; never for clinics). Handler on `booking.attended` does the same when the reviews autopilot is on (`modules/marketing/handlers.py`) |
| GET/POST | marketing/google/health | `{billing: ready|pending|missing, verification, call, location, errors}`; POST `{add: "call", phone}` or `{add: "location"}` adds that extra to every ad on Google (needs marketing.ad.edit; `marketing.ad_extra_added` event; `modules/marketing/google_health.py`) |
| jobs | marketing.whatsapp_outbox | each tick: due scheduled bulk messages start, up to 200 queued WhatsApp messages per live number are sent, finished bulk messages are marked done |
| jobs | marketing.google_sync, google_posts, google_conversions | hourly numbers, ad verdicts, cap, reviews; due Google posts each tick; finished bookings from ad clicks to Google Ads (only with `GOOGLE_SEND_CONVERSIONS`) (`modules/marketing/jobs.py`) |
| GET | marketing/google/status | connection and choices; while no location is saved it asks Google again |
| GET | marketing/google/analytics | `?days=`; `{gbp_performance, profile, reviews, review_count, average_rating, ads_summary, errors}`, asked live from Google |
| router | marketing/ad-campaigns | rows carry `to_google` (a Google ad with an Ads account picked) and `final_url`; POST {id}/approve, {id}/start `{monthly_budget_paise, final_url}`, {id}/pause, {id}/budget `{monthly_budget_paise}` (live only). With `to_google` these change the campaign on Google (`modules/marketing/google_ads.py`); Google's refusal is a 400 and nothing is saved. Each change is a `marketing.ad_changed` event. Rows of ads on Google carry `spec.google_review {approval, strength, problems}` from the hourly sync. GET {id}/history `{changes: [{at, where: raas|google, by, change, detail}], error}`. GET/POST {id}/google: `{keywords, blocked, schedule, searches, bidding}` live from Google; POST one of `{add_keyword, match}`, `{keyword_status, resource}`, `{remove_keyword}`, `{block}`, `{unblock}`, `{bidding, target_cpa_paise, max_cpc_paise}`, `{schedule: {days, from, to}}` (needs marketing.ad.edit) |
| POST | dev/token, marketing/dev/inbound | only when DEBUG=1 and DEV_AUTH=1; dev/token takes `{phone, code}` for a test user |
| GET | /auth/google, /auth/google/callback | not under /api; sign in with Google, then redirect to `FRONTEND_URL/#/dashboard` |
| GET | /auth/me (same as /api/me) | the signed-in person and their `tenants`; 401 when signed out |
| POST | /auth/logout | clears the session cookie |

## Design system
Tokens in `client/tokens`. Navy ink sidebar grouped by module (unbuilt Marketing channels shown as "Soon"), top bar with customer search and connection status, cool paper background, indigo for actions and selection, marigold reserved for results (what customers pay for), one colour per lead stage. Instrument Sans, tabular numerals for figures, `en-IN` formats (₹ with lakh grouping, DD MMM YYYY). Icons: lucide-react.

Results page: a dark hero panel with the 30-day qualified-lead count, trend vs the previous 30 days, a running-total chart (`src/chart.tsx`, crosshair tooltip, screen-reader table) and four pipeline figures; then pipeline by stage, who is waiting, the result ledger and recent activity. Inbox: three panes with filters, date separators, a stage stepper and contact history. Leads: kanban with stage colours, values and result badges.

## Deployment (free plans; DECISIONS "Hosting on free plans")
```
browser -> Cloudflare Worker "raas" (client/wrangler.jsonc, client/worker.js)
             files: client/web/dist
             /api/*, /auth/*  -> Render web service raas-api (render.yaml, gunicorn) -> Neon Postgres (Singapore)
             cron */14        -> POST /api/jobs/tick
```
- One site for web and API, so the login cookie works and the web app keeps calling relative `/api` (`VITE_BACKEND_URL` empty).
- Render builds from `server/`, migrates as `raas_owner`, then serves as `raas_app` (`DATABASE_URL`). Neon roles: `server/scripts/neon_setup.sql`.
- Meta and Google callbacks can use either the Worker's address or the onrender.com one; the Google login callback must use the Worker's, so the cookie lands on the web app's site.
