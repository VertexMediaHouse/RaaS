# Wire the sample-data screens to the APIs (2026-12-26)

Owner asked: wire Sales to the backend, then everything else. 18 screens still run on the designs' sample data through
`src/mock.tsx`. One module at a time, each with tests and docs, in this order:

1. **Sales**: Overview, Leads, Quotes, Orders, Lead sources, Targets.
   - New `GET /api/crm/summary?from=&to=`: won, open pipeline, win rate, days to close (with the previous period),
     per owner (leads, quotes, won, revenue), per source (leads, last lead, won, revenue), deals closing soon, lost reasons.
   - Leads reads `/crm/deals`; Quotes `/crm/quotes` (send, accept, decline); Orders `/sales/orders` (confirm, pay, fulfil,
     complete, cancel); Lead sources joins the summary's sources with marketing spend; Targets reads `/hrms/kpis` and
     `/hrms/kpi-targets` for the month and revenue won per owner.
2. **Accounts**: Overview, Invoices, CA review (`/accounting/documents`, `payments`, `journal-entries`, `reports/*`).
3. **Inventory**: Stock, Purchase orders (`/core items`, `/inventory/levels`, `moves`, `purchase-orders`).
4. **HR**: Employees, Attendance and leave (`/hrms/employees`, `attendance`, `leave-requests`).
5. **Events** (`/events/listings`, `registrations`) and **Requirements** (`/marketplace/requirements`, `responses`).
6. **Settings**: Integrations (`/connections`, Google status), Team and roles (`/members`, `/roles`, audit log).

The demo seed grows with each module (sales people, items, quotes, orders, invoices, stock, staff, events), so a wired
screen is not empty on Demo Traders.

What the designs show with no backend is left out of the wired screen, not faked: quote "viewed" tracking, Tally push,
selfie check-in, live delivery tracking, payroll sync. Each one is listed in ROADMAP as not built.

Done when: no screen of the web app imports `Mock` except the phone frames and the Lead journey explainer, tests pass,
ROADMAP and DECISIONS say what each screen reads.
