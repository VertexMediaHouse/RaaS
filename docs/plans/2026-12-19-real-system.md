# Plan: make the screens work as a real system (2026-12-19)

The owner: "Contacts page is not working, can't open any lead's dashboard. Make this in-progress system work like a real system."

## Why the screens fail today
- The deployed site (Cloudflare static assets) has no backend. `devLogin` falls back to "offline demo mode" and every `api()` call throws "Offline demo mode". So Contacts, Pipeline, Inbox and Tasks are blank there.
- Generated screens (`src/mock.tsx`) only change the page in front of you. A lead added on Leads never reaches Contacts, Pipeline or a lead page, and nothing survives a reload.
- No screen shows one lead/customer with everything about them.

## Approach
1. **One data path.** Every screen reads and writes through `api()`. The API already exists for every module (see `/api/...` routers).
2. **Browser backend when no server answers** (`src/offline.ts`): `api()` serves the same REST shapes from localStorage, seeded with sample data. Lists, filters, search, create, update, delete, and the actions the screens use. So the deployed demo works and keeps data per browser. Hosting the Django API stays open (owner's decision: provider and database).
3. **Customer page** `#/contacts/<id>`: the lead's dashboard. Profile, deals with stage and value, activity timeline, notes and call logs, tasks, quotes, meetings, invoices, and actions (WhatsApp chat, call, email, edit, archive, add deal, add task, book meeting).
   Backend: `POST /api/contacts/<id>/notes` records a `core.note_added` (or `core.call_logged`) timeline event.
4. **Wire screens module by module**, replacing the generated `Mock` copy with real lists and forms. Every row that is a person links to the customer page.

## Order
- Phase 1 (Sales core): offline backend, customer page, notes endpoint, Contacts (add, filter, open), Leads on `/crm/deals` (filters, add, import, export, assign, board), Pipeline and Inbox link to the customer page.
- Phase 2 (Sales rest): Meetings on `/booking`, Quotes on `/crm/quotes`, Orders on `/sales/orders`, Sales overview, Lead sources, Targets.
- Phase 3: Accounts (`/accounting/documents`, payments), Inventory (`/items`, levels, moves, purchase orders).
- Phase 4: HR (`/hrms/employees`, attendance, leave), Events, Requirements (`/marketplace`), Settings (members, connections).

## Evaluate (each phase)
- `pnpm typecheck`, `pnpm test`, server `pytest`.
- Browser flow against the real backend AND with the backend unreachable: add a lead on Leads, find it in Contacts and Pipeline, open its page, add a note, move its stage, reload and see it kept.
