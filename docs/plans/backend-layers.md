# Backend, layer by layer

Owner request 2026-12-17: "develop the whole backend layer by layer; plan and develop yourself". Tables already exist (docs/DATABASE.md). This plan adds the code on top: services, APIs, events, jobs. Each layer ships with tests and a ROADMAP update before the next starts.

Rules carried from CLAUDE.md: core never imports modules; modules talk through `core.events`; contacts are the only customer record; money in paise; results only from timeline events; no external API call without an official-doc link in DECISIONS (until then: an adapter that records the outbound message as `queued`).

## L1. Kernel (core): done 2026-12-17
One way to build every API, so modules stay small.
- `core/api.py`: `TenantViewSet` (stamps tenant_id, cursor pagination, exact-match `filters`, `search`, permission code per action, record scope) and a router.
- `core/access.py`: permission codes `<module>.<object>.<view|create|edit|delete|...>` with `*` wildcards. Owner and admin: everything. Others: everything unless a custom role is set, then that role's codes and record scope (own/team/all). Default role sets are not decided (DATABASE.md), so nothing narrower is invented.
- `core/numbering.py`: per-tenant, per-financial-year numbers from `core_sequence` (row lock).
- `core/gst.py`: line and document tax (CGST+SGST inside the state, IGST across states). Rules to verify with a CA.
- `core/secrets.py`: Fernet encryption for `core_connection.secret_enc`, key from env.
- `core/notify.py`: notifications to users (in-app rows; push later).
- `core/jobs.py` + `manage.py tick`: periodic work registered with `@every`, run by cron.

## L2. Core APIs: done 2026-12-17
Signup (tenant + owner + defaults + industry template), tenant settings, members, roles, teams, contacts (identities, addresses, timeline, merge), custom fields (validated on write), custom objects and records, items, options, price lists and price lookup, files (metadata; Supabase Storage upload is to verify), approvals (rules, inbox, decide, event), notifications, devices, connections (secrets never returned), reference data, audit log.

## L3. Business modules (dependency order): done 2026-12-18
1. CRM: pipelines and stages, deals (assign, filters, follow-ups), quotes with GST and numbering.
2. Tasks: projects, tasks, recurring tasks, comments; tasks created from events.
3. Support: tickets and comments.
4. Accounting: chart of accounts, documents (draft, post, void), payments and allocations, journals and reversals, bank import and matching, review queue, books lock, reports (P&L, balance sheet, trial balance, outstanding, GST summary), CA export. Listens to sales, subscriptions, inventory, HRMS events.
5. Inventory: warehouses, stock moves with weighted-average cost, levels, lots and serials, reorder alerts, purchase orders (approval) and receipts, deliveries, BOM and production.
6. Sales and POS: registers, shifts, tables, orders, payments, completion events.
7. Subscriptions: plans, subscriptions, installments, renewals.
8. Booking: resources, services, availability, free slots, sessions, attendees.
9. Field service: jobs, schedule, status flow, parts.
10. Sites: pages, forms, public submissions, public booking slots.
11. HRMS: departments, employees (encrypted PII), holidays, attendance, leave (approval, balances), salary, payroll runs (approval, payslips, export), time entries, KPIs.
12. Business events: listings feed, registrations.
13. Marketplace: profile, requirements, responses (lead for seller, vendor contact for buyer), messages.

## L4. Across the platform
Dashboard summary, notifications from events, AI assistant (Claude API, to verify), platform billing (plans, result fees).
- Done 2026-12-23: dashboard (`core/dashboard.py` + a `dashboard.py` per module), notifications (crm, booking handlers; accounting overdue job), billing read API (`modules/platform/views.py`), assistant (`modules/assistant/views.py`).

## L5. Integrations (each starts with doc verification)
WhatsApp Cloud API, Gmail and Microsoft Graph, Meta, Google Business Profile and Ads, ElevenLabs, payment gateways, e-invoice IRP, Tally export, Supabase Storage, push notifications.
