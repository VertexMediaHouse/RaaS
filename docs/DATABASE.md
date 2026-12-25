# Database design

Owner decisions recorded 2026-12-17 (section 19). This is the target schema for every module in docs/SPEC.md. **Built 2026-12-17:** at the owner's request every table in this document exists (128 tables, 118 with tenant_id), with RLS, composite tenant FKs, triggers and tests (server/tests/test_schema.py). Status columns below show what changed at that point. APIs and screens still come module by module (ROADMAP order).

## 1. Principles

1. One Postgres database (Supabase), schema `public`. One Django app per module; tables are `<app>_<model>`.
2. Three kinds of table:
   - **Tenant tables**: `tenant_id` + forced RLS via `tenant_rls()`. Almost everything.
   - **Shared tables**: rows one tenant writes and other tenants may read, with explicit policies (marketplace).
   - **Global tables**: no `tenant_id`. The platform writes them; `raas_app` may only read (GST states, HSN codes, business events feed, plans).
3. **Core owns master data** that more than one module needs: tenant, people and roles, contacts, items, files, plus shared services (timeline, results, approvals, notifications, numbering, connections). Nothing is entered twice because every module points at the same master row.
4. **FK rule**: a module table may reference core tables and tables of its own module. It never references another module. Cross-module links use events plus a generic `ref` (section 2).
5. **Ledgers are append-only, balances are caches**: timeline events, results, journal lines, stock moves, consent. A correction is a new row (reversal), never an edit.
6. Integrity lives in the database where it can: constraints, composite tenant FKs, triggers for balanced journals and immutable posted documents.

## 2. Conventions

| Topic | Rule |
|---|---|
| Primary key | `uuid`. uuid4 today; switch new tables to uuid7 when on Postgres 18 (`uuidv7()`) or Python 3.14 (`uuid.uuid7`), for index locality on big tables. |
| Base columns | `id`, `tenant_id`, `created_at` (`TenantModel`); `updated_at` on mutable tables. |
| Money | `bigint` `*_paise`, INR only. Never float or decimal rupees. |
| Rates | `integer` basis points `*_bp` (18% GST = 1800). |
| Quantity | `numeric(14,3)`. |
| Time | `timestamptz` (UTC) for moments. `date` (IST business day) for invoice date, attendance day, leave days. |
| Status / kind | `text` + a `CheckConstraint`. Django `choices` are not enforced by the database. |
| Identifiers | Phone E.164, email lowercased, GSTIN 15 chars uppercase, `state_code` = 2-digit GST state code. |
| Delete | Masters (contact, item, employee, account) get `archived_at`. Financial documents are voided, never deleted. Hard delete only for drafts. |
| Generic ref | `ref_type text` (`'crm.deal'`, `'accounting.document'`) + `ref_id uuid`, no FK. Used when core points at a module row or one module points at another's. |
| Event link | `source_event_id` → `core_timelineevent` on rows created by an event handler. |
| Indexes | Lead with `tenant_id`: RLS adds `tenant_id = X` to every query. |
| JSONB | Only for raw provider payloads, filters, settings, frozen snapshots and custom-field values (`custom`, GIN-indexed). Never for built-in values that are summed or filtered on. |
| Currency | INR only. Foreign currency later = a currency + rate column on documents, not a rewrite. |

## 3. Security in the database

Built: forced RLS on every tenant table, `raas_app` without BYPASSRLS, transaction-local context, `anon`/`authenticated` revoked.

Built 2026-12-17 (the `*_security` migrations):

- **Composite tenant FKs.** Postgres skips RLS for foreign-key checks ([docs](https://www.postgresql.org/docs/17/ddl-rowsecurity.html): "Referential integrity checks ... always bypass row security"). Today `crm_deal.contact_id` could point at another tenant's contact. Fix: `unique (tenant_id, id)` on every tenant table, and every FK between tenant tables also gets `foreign key (tenant_id, x_id) references parent (tenant_id, id)`. Twins are `deferrable initially deferred` and `match simple` (a null `x_id` is not checked); Django handles on-delete. Helper `tenant_fks()` in `core/rls.py`; `test_every_tenant_fk_has_composite_twin` checks coverage. Only exceptions: `marketplace_response.requirement_id` and `marketplace_message.response_id` (cross-tenant by design).
- **Append-only ledgers.** `revoke update, delete` from `raas_app` on `core_timelineevent`, `inventory_stockmove`, `marketing_consent`. Also `core_auditlog`. `core_result` keeps update for status only (column-level grant). Platform tables without tenant_id (`core_state`, `_hsn`, `_unit`, `_industry`, `_industrytemplate`, `events_listing`, `platform_plan`, `_planfee`) are read-only for `raas_app`.
- **Posted is immutable.** Trigger blocks updates to posted `accounting_journalentry` / `accounting_journalline` / `accounting_document` rows. A posted entry may change only reviewed_at/by. A posted document may change only status → void, amount_paid_paise, IRN and e-way fields, and file. Lines change only while their entry or document is a draft. Corrections are reversal entries or credit notes.
- **Balanced journals.** Deferred constraint trigger: on commit, each posted entry has sum(debit) = sum(credit).
- **Books lock.** Trigger rejects journal entries (entry_date) and documents (issued_on) dated on or before `accounting_settings.books_locked_until`.
- **Secrets.** OAuth tokens and API keys live only in `core_connection.secret_enc`, encrypted by Django with a key from env. Never in JSON payloads or logs. Supabase Vault as an alternative: to verify.
- **Sensitive PII.** PAN, Aadhaar, bank account numbers are encrypted columns and need the `hrms.employee.sensitive` permission. Aadhaar storage rules: to verify.
- **Webhook routing.** Global table `core_inboundroute (provider, external_id, tenant_id)`. `raas_app` has no grant on it; a `security definer` function `route_tenant(provider, external_id)` returns the tenant id. This closes the open point in ARCHITECTURE (webhooks arrive without tenant context).

## 4. Module map

```mermaid
flowchart LR
  subgraph core
    tenant[tenant / membership / role]
    contact[contact / identity / address]
    item[item]
    shared[file / approval / notification / sequence / connection]
    ledger[timeline event / result]
  end
  marketing --> core
  crm --> core
  tasks --> core
  support --> core
  accounting --> core
  inventory --> core
  hrms --> core
  events --> core
  marketplace --> core
  assistant --> core
  platform --> core
  booking --> core
  sales --> core
  subscriptions --> core
  service --> core
  sites --> core
```

Modules only point at core. Example flows (events, no cross-module FK):

- `marketing.inbound_message` → crm creates deal (built).
- `crm.quote_accepted` → accounting creates draft sales invoice from the quote lines (`source ref = crm.quote`).
- `accounting.document_posted` (sales invoice with stock items) → inventory creates delivery + stock-out moves.
- `inventory.goods_received` → accounting creates draft purchase bill.
- `hrms.payroll_approved` → accounting posts the salary journal.
- `accounting.invoice_overdue` (worker) → marketing sends the reminder; core notifies the owner.
- `marketplace.response_sent` → crm in the seller's tenant creates contact + deal.
- `core.approval_decided` → the module that asked acts on it.
- `sites.form_submitted` → crm creates contact + deal; a booking page also creates a booking.
- `sales.order_completed` → accounting creates the invoice; inventory moves stock out.
- `subscriptions.installment_due` → accounting creates the invoice; marketing sends the reminder.
- `booking.no_show` / `booking.completed` → crm and marketing follow-ups; sessions used come off the membership.
- `service.job_completed` → inventory moves parts out; accounting invoices billable work.
- Any `*.task_requested` → tasks creates a task with `source_event_id`.

## 5. Core

| Table | Purpose and key columns | State |
|---|---|---|
| `core_tenant` | name, gstin (one per business), state_code. Add: legal_name, pan, industry, address_line, city, pincode, languages (en/hi/gu, preferred first), logo_file_id, fy_start_month (4), status (active/closing), closing_requested_at. | built, extend |
| `core_user` | Global. People who sign in with Google: google_id (unique), email, name, avatar. Phone users live in Supabase Auth. | built |
| `core_membership` | user_id (Supabase or `core_user`), role. Built: `role` text kept (owner/admin/member/accountant), plus `custom_role` FK → core_role, display_name, email, phone, status (invited/active/disabled). | built, extend |
| `core_role` | name, permissions `text[]` (`'crm.deal.edit'`), record_scope (own/team/all), is_system. Seeded roles and their default scopes: proposal, not decided. | new |
| `core_team` / `_teammember` | Team: name, lead_user_id. Member: team_id, user_id. Gives `record_scope = team` its meaning. | new |
| `core_contact` | The only customer and vendor record. Add: organisation_id (self FK: person at a company), is_vendor, pan, language (for messages), source (first touch), custom jsonb, archived_at. | built, extend |
| `core_customfield` | Tenant-defined fields. entity (`'core.contact'`, `'crm.deal'`, ...), key, label, type (text/number/money/date/select/multiselect/bool/file/contact/record), options, required, position. Values live in the record's `custom` jsonb, validated by Django against these rows. | new |
| `core_objecttype` | Custom objects: record types a business defines for its industry (Vehicle, Machine, Pet, Course, Equipment). key, label, plural_label, icon, title_field, archived_at. Fields are `core_customfield` rows with entity `'object.<key>'`. | new |
| `core_record` | One custom-object row. object_type_id, title, contact_id (owner customer, optional), owner_user_id, status, custom jsonb, archived_at. GIN index on custom. | new |
| `core_recordlink` | Many-to-many links from a record to anything: record_id, ref_type/ref_id (contact, deal, job, booking, other record), role. | new |
| `core_industrytemplate` | Global. key (clinic, salon, gym, retail, restaurant, coaching, agency, manufacturer, trader, field_service), name, definition jsonb: object types, custom fields, pipelines, item categories, booking services, roles. Applied once at signup; the tenant then owns and edits the copies. | new |
| `core_contactidentity` | Dedupe keys. Kinds grow: phone, email, instagram, facebook, google. | built |
| `core_address` | contact_id, kind (billing/shipping), line1, line2, city, state_code, pincode, is_default. GST place of supply comes from here. | new |
| `core_item` | Product or service, shared by quotes, orders, invoices, stock, bookable services, plans. kind (goods/service), name, sku, hsn_sac, unit, gst_rate_bp, cess_rate_bp, sale_price_paise, purchase_price_paise, track_stock, tracking (none/batch/serial), has_expiry, category, parent_id (variant of: size, colour), attributes jsonb (variant values), custom jsonb, archived_at. Unique (tenant, sku). | new |
| `core_itemoption` | Add-ons chosen at sale (restaurant extras, salon upgrades). item_id, group_name, name, price_delta_paise, max_per_group. | new |
| `core_pricelist` / `_pricelistitem` | Dealer, wholesale and member prices. Price list: name. Entry: pricelist_id, item_id, min_qty, price_paise. `core_contact.pricelist_id` picks one per customer. | new |
| `core_file` | Supabase Storage object. storage_path, name, mime, size_bytes, category, uploaded_by, ref_type/ref_id. Chat media, invoice PDFs, call recordings, HR documents. | new |
| `core_timelineevent` | Append-only event log; the contact timeline. | built |
| `core_result` | Measured outcomes; always has source_event. | built |
| `core_approval` | kind, ref_type/ref_id, title, amount_paise, requested_by, approver_user_id, status (pending/approved/rejected), decided_by, decided_at, note. One-tap approvals on mobile. Kinds: leave, payroll run, purchase order, expense, quote discount. | new |
| `core_approvalrule` | kind, min_amount_paise (null = always), approver_role_id. Limits are set by each business. | new |
| `core_notification` | user_id, kind, title, body, ref_type/ref_id, event_id, read_at. Index (tenant, user_id, read_at). | new |
| `core_device` | user_id, platform, push_token (unique), last_seen_at. | new |
| `core_sequence` | Document numbering. key (`'accounting.sales_invoice.2026-27'`), prefix, next_value. Unique (tenant, key); taken with `select ... for update`. | new |
| `core_connection` | Integrations hub. provider, external_account_id, status, scopes `text[]`, secret_enc, expires_at, connected_by. | new |
| `core_auditlog` | Append-only. table_name, row_id, action, changes jsonb, user_id, at. Accounting and HRMS tables only (owner decision); other modules rely on the timeline. Written by a trigger so no code path can skip it. | with accounting |
| `core_inboundroute` | Global. provider, external_id, tenant_id. See section 3. | with WhatsApp webhook |

Global reference tables (no tenant, read-only for `raas_app`): `core_state` (GST state codes), `core_hsn` (HSN/SAC + default rate), `core_unit` (GST unit codes), `core_industry`. Data sources: to verify.

## 6. Marketing

| Table | Purpose and key columns | State |
|---|---|---|
| `marketing_channelaccount` | A connected sender: WhatsApp number, Instagram/Facebook page, LinkedIn page, mailbox, Google Business location, Ads account, voice line. Add: connection_id, status, settings. external_id stays globally unique. | built, extend |
| `marketing_conversation` | One thread per (channel account, contact). Add: kind (dm/comment/email_thread), subject, assignee_user_id, ai_enabled, last_inbound_at (24-hour window: to verify). | built, extend |
| `marketing_message` | Add: media_file_id, template_id, subject, html, error, sent_at, delivered_at, read_at, by_ai, raw jsonb. | built, extend |
| `marketing_messageevent` | message_id, type (delivered/read/opened/clicked/bounced/replied), url, occurred_at. Email tracking. | new |
| `marketing_consent` | contact_id, channel, status (opted_in/opted_out), source, evidence, captured_at. Append-only; current state = latest row per (contact, channel). Required before broadcasts. | new |
| `marketing_template` | channel_account_id, name, language, category, body, variables, provider_status, external_id. | new |
| `marketing_segment` | name, filter jsonb (tags, lifecycle stage, city, last activity). | new |
| `marketing_campaign` | kind (broadcast/newsletter/review_request), channel_account_id, template_id or subject/body, segment_id, status (draft/scheduled/sending/done/cancelled), scheduled_at, counts. | new |
| `marketing_campaignrecipient` | campaign_id, contact_id, message_id, status, error. Unique (campaign, contact). | new |
| `marketing_sequence` / `_sequencestep` | Follow-ups and email sequences. Step: position, delay_minutes, channel_account_id, template_id or body, stop_on_reply. | new |
| `marketing_enrollment` | sequence_id, contact_id, step_position, next_run_at, status (active/completed/stopped). Worker index on next_run_at. | new |
| `marketing_agent` | AI agent, chat or voice. kind, channel_account_id, name, instructions, knowledge, tone, language, handover_rules jsonb, voice_id, external_agent_id, enabled. Knowledge files via core_file. | new |
| `marketing_call` | agent_id, contact_id, direction, status, started_at, duration_s, recording_file_id, transcript, summary, outcome, external_id. | new |
| `marketing_post` / `_posttarget` | Social calendar. Post: body, media, scheduled_at, status, ai_generated, created_by. Target: post_id, channel_account_id, external_post_id, status, published_at, error, metrics jsonb. Comments and DMs land in conversations. | new |
| `marketing_review` | channel_account_id, external_id, rating, author_name, body, posted_at, reply_body, replied_at, contact_id. | new |
| `marketing_adcampaign` / `_admetric` | Ads. Campaign: channel_account_id, external_id, name, status, daily_budget_paise. Metric: campaign_id, day, impressions, clicks, spend_paise, conversions; unique (campaign, day). | new |

Local SEO: no tables until the feature is defined.

## 7. CRM

| Table | Purpose and key columns | State |
|---|---|---|
| `crm_pipeline` | name, is_default. | new |
| `crm_stage` | pipeline_id, name, position, colour, kind (open/qualified/won/lost). Tenants rename and add stages; results key on `kind`, so "qualified lead" keeps one meaning. | new |
| `crm_deal` | Change: `stage` text → pipeline_id + stage_id. Add: expected_close_on, closed_at, lost_reason. Keep qualified_at guard. | built, change |
| `crm_quote` | deal_id, contact_id, number, status (draft/sent/accepted/declined/expired), issued_on, valid_until, place_of_supply, subtotal/tax/total paise, terms, file_id. | new |
| `crm_quoteline` | quote_id, item_id, description, hsn_sac, qty, unit, rate_paise, discount_paise, gst_rate_bp, taxable_paise, tax_paise, position. | new |

Follow-up reminders are tasks (`crm.task_requested`). Lead assignment is `owner_user_id`; round-robin rules come later.

## 8. Tasks

| Table | Purpose and key columns |
|---|---|
| `tasks_project` | name, status (active/done/archived), owner_user_id, contact_id, due_on, billing (none/fixed/hourly/retainer), budget_paise, hourly_rate_paise. Agencies bill from timesheets or a retainer subscription. |
| `tasks_task` | project_id, parent_id (subtask), title, description, status (todo/doing/done/cancelled), priority, assignee_user_id, due_at, completed_at, position, contact_id, ref_type/ref_id, source_event_id, recurrence_rule (RFC 5545 RRULE), recurrence_parent_id. Next instance is created when one is completed. |
| `tasks_comment` | task_id, user_id, body. |

## 9. Support

| Table | Purpose and key columns |
|---|---|
| `support_ticket` | number, contact_id, subject, status (open/pending/resolved/closed), priority, assignee_user_id, channel, ref_type/ref_id (conversation), first_response_at, resolved_at, due_at. |
| `support_ticketcomment` | ticket_id, author_user_id (null = customer), body, is_internal. |

## 10. Accounting (India)

Double-entry is the source of truth: every document posts a journal entry, and every report (P&L, balance sheet, outstanding, GST summary, Tally export) reads posted lines and documents. Fiscal year April to March.

| Table | Purpose and key columns |
|---|---|
| `accounting_settings` | One row per tenant: books_locked_until, ca_contact_id, e_invoice_enabled. |
| `accounting_account` | Chart of accounts, seeded per tenant. code, name, type (asset/liability/equity/income/expense), subtype (bank/cash/receivable/payable/gst_input/gst_output/...), parent_id, system_key (unique per tenant: `'gst_output_cgst'`), archived_at. Bank accounts carry ifsc and last4. |
| `accounting_journalentry` | number, entry_date, narration, status (draft/posted), ref_type/ref_id, reverses_id, posted_at, posted_by, reviewed_at, reviewed_by. |
| `accounting_journalline` | entry_id, account_id, contact_id, debit_paise, credit_paise (check: exactly one is > 0), description. |
| `accounting_document` | kind (sales_invoice/credit_note/purchase_bill/debit_note/expense), number (core_sequence per FY), contact_id, issued_on, due_on, place_of_supply, supply_type (b2b/b2c/export/sez), reverse_charge, status (draft/posted/void), subtotal/discount/cgst/sgst/igst/cess/round_off/total paise, amount_paid_paise (cache), journal_entry_id, original_document_id (credit/debit notes), ref_type/ref_id (crm.quote), file_id, e-invoice fields (irn, ack_no, ack_at, signed_qr) and eway_bill_no. |
| `accounting_documentline` | document_id, item_id, description, hsn_sac, qty, unit, rate_paise, discount_paise, taxable_paise, gst_rate_bp, cgst/sgst/igst/cess paise, account_id, position. |
| `accounting_payment` | direction (in/out), contact_id, paid_on, amount_paise, mode (cash/upi/bank/card/cheque), account_id (bank or cash), reference (UTR), journal_entry_id. |
| `accounting_allocation` | payment_id, document_id, amount_paise. Partial and multi-invoice payments. |
| `accounting_bankline` | Imported statement line. account_id, txn_on, description, amount_paise (signed), balance_paise, external_ref, status (unmatched/matched/ignored), payment_id or journal_entry_id. |

Automatic documents (from quotes, receipts, payroll) **post immediately**; the owner's review queue is posted entries with `reviewed_at` null, and a mistake is fixed by reversal. Expenses above an approval rule's limit wait for approval before posting. CGST+SGST vs IGST is decided by tenant `state_code` vs place of supply. Payment reminders need no table: a worker records `accounting.invoice_overdue`, marketing sends. The CA gets the Accountant role (login) and/or exports.

## 11. Inventory

| Table | Purpose and key columns |
|---|---|
| `inventory_warehouse` | name, code, address fields, state_code, is_default. |
| `inventory_lot` | Batch. item_id, lot_no, manufactured_on, expires_on. Unique (tenant, item, lot_no). Used when the item's `tracking` is batch or serial. |
| `inventory_serial` | One unit. item_id, serial_no, lot_id, warehouse_id (null when out), status (in_stock/sold/returned/scrapped), ref_type/ref_id (last document). Unique (tenant, item, serial_no). |
| `inventory_stockmove` | Append-only stock ledger. item_id, warehouse_id, lot_id, serial_id, qty (signed: + in, − out), kind (opening/receipt/delivery/transfer/adjustment/return), unit_cost_paise, ref_type/ref_id, source_event_id, moved_at. A transfer is two rows. |
| `inventory_stocklevel` | Cache, written in the same transaction as each move. item_id, warehouse_id, lot_id, on_hand, reserved. Unique (item, warehouse, lot) with nulls not distinct. |
| `inventory_itemsetting` | Per item and warehouse: avg_cost_paise (weighted average), reorder_level, reorder_qty. Falling below reorder_level records `inventory.stock_low`; lots near expires_on record `inventory.expiry_near`. |
| `inventory_purchaseorder` / `_purchaseorderline` | vendor contact_id, number, status (draft/sent/partial/received/cancelled), ordered_on, expected_on, warehouse_id, totals. Line: item_id, qty, received_qty, rate_paise, gst_rate_bp. |
| `inventory_delivery` / `_deliveryline` | contact_id, address_id, warehouse_id, status (pending/packed/dispatched/delivered/returned), carrier, tracking_no, dispatched_at, delivered_at, ref (sales invoice or order). Line: item_id, qty. |
| `inventory_bom` / `_bomline` | Manufacturing. Bill of materials: item_id (finished good), version, output_qty, is_active. Line: component item_id, qty, scrap_bp. |
| `inventory_production` | bom_id, qty, warehouse_id, status (planned/in_progress/done/cancelled), started_at, done_at. Done = stock moves consuming components and producing the finished item. |

Vendors are contacts with `is_vendor`. Valuation: weighted average per item and warehouse.

## 12. HRMS

| Table | Purpose and key columns |
|---|---|
| `hrms_department` | name, head_employee_id. |
| `hrms_employee` | user_id (nullable: not every employee logs in), code, name, email, phone, designation, department_id, manager_id, employment_type, joined_on, exited_on, status, ifsc, uan, esic_no; encrypted pan, aadhaar, bank_account. Documents are core_file with ref `hrms.employee`. |
| `hrms_holiday` | day, name, optional. |
| `hrms_attendance` | employee_id, day, check_in_at, check_out_at, status (present/absent/half_day/leave/holiday), source (mobile/web), check-in lat/lng. Unique (employee, day). |
| `hrms_leavetype` | name, code, days_per_year, paid, carry_forward_max. |
| `hrms_leaverequest` | employee_id, leave_type_id, from_day, to_day, half_day, days numeric(4,1), reason, status, approval_id. |
| `hrms_leavebalance` | employee_id, leave_type_id, year, allotted, used (cache). |
| `hrms_salarystructure` / `_salaryline` | employee_id, effective_from, ctc_paise. Line: component, kind (earning/deduction), amount_paise, statutory_key (pf/esi/pt/tds, a label for the CA export only). The app does not calculate statutory deductions: owner or CA enters them. |
| `hrms_payrollrun` | month, status (draft/approved/paid), totals, approval_id. |
| `hrms_payslip` | run_id, employee_id, days_payable, gross_paise, deductions_paise, net_paise, lines jsonb (frozen snapshot), file_id. Unique (run, employee). |
| `hrms_timeentry` | employee_id, started_at, ended_at, minutes, ref (tasks.task), billable, note. |
| `hrms_kpi` / `_kpitarget` | KPI: name, unit, period, metric_key (optional: a core_result metric, so KPIs fill themselves from results). Target: kpi_id, employee_id, period_start, target, actual. |

## 13. Business events

| Table | Purpose and key columns |
|---|---|
| `events_listing` | Global feed, entered by the platform team (admin screen, operator role). title, description, industry, city, venue, starts_at, ends_at, url, organiser, fee_paise, source, external_id. Index (city, starts_at), (industry, starts_at). |
| `events_registration` | listing_id, status (interested/registered/attended), attendee_user_ids `uuid[]`, registered_at, notes. Unique (tenant, listing). |

Leads met at an event: `events.lead_captured` → crm deal with source `events:<listing_id>`.

## 14. Marketplace (shared tables)

| Table | Policy | Purpose and key columns |
|---|---|---|
| `marketplace_profile` | read: all tenants; write: own | tenant_id unique, display_name, city, industries `text[]`, description, gstin_verified. |
| `marketplace_requirement` | read: own or status = open; write: own | buyer tenant_id, posted_by, title, description, category, city, quantity, budget_min/max_paise, closes_on, status (open/closed/fulfilled). |
| `marketplace_response` | read: own, or requirement belongs to me; write: own | requirement_id, seller tenant_id, message, price_paise, status (sent/shortlisted/accepted/declined). Unique (requirement, tenant). |
| `marketplace_message` | read and write: buyer or seller of the response | response_id, tenant_id (sender), sender_user_id, body. |

Only RaaS tenants take part. A response creates, in the seller's tenant, the buyer as contact + deal (`marketplace:<requirement_id>`), and in the buyer's tenant, the seller as a vendor contact. Both come from `marketplace_profile`, never copied by hand.

## 15. Assistant and platform

| Table | Purpose |
|---|---|
| `assistant_thread` / `_message` | Tenant-scoped chats with the AI assistant, private to `user_id`. A message is one Claude API message: `seq` orders it in the thread (unique), `blocks` holds its content blocks verbatim for replay, `content` the text a person reads; role `tool` = tool results. Answers come from the API under the same RLS context, so it never sees another tenant. |
| `platform_plan` / `_planfee` | Global. Plan: name, monthly_price_paise. Fee: plan_id, metric, fee_paise per counted result. |
| `platform_subscription` | tenant_id, plan_id, status, period_start, period_end, gateway refs (gateway to decide). |

Result fees = counted `core_result` rows per metric per billing period. The operator runs as a tenant of its own and bills customers through the accounting module. Operator tools use a separate DB role, never `raas_app`.

## 16. Cross-industry modules

Owner, 2026-12-17: target industries are clinics, salons and gyms; retail and restaurants; education and coaching; agencies and services; manufacturing and trading; field service. Industry data uses custom objects (section 5) plus these modules. **People stay contacts**: a patient, student, member or guest is a `core_contact` (a student's parent links through `organisation_id` or a record link). Custom objects are for things: vehicles, machines, pets, equipment.

### 16a. Booking (clinics, salons, gyms, coaching, consultants)

| Table | Purpose and key columns |
|---|---|
| `booking_resource` | Who or what is booked. kind (staff/room/equipment), name, user_id, capacity, archived_at. |
| `booking_service` | What is booked. item_id (price and GST from core_item), duration_min, buffer_min, capacity (1 = appointment, more = class or batch), resource_ids `uuid[]` (who can deliver it). |
| `booking_availability` | resource_id, weekday, start_time, end_time. Weekly hours. |
| `booking_timeoff` | resource_id, starts_at, ends_at, reason. Leave, holidays, breaks. |
| `booking_session` | One slot on one resource. service_id, resource_id, starts_at, ends_at, capacity, status (scheduled/cancelled/done), recurrence_rule (gym classes, coaching batches). **No double booking in the database**: `exclude using gist (resource_id with =, tstzrange(starts_at, ends_at) with &&) where (status <> 'cancelled')` (needs the `btree_gist` extension). |
| `booking_attendee` | session_id, contact_id, status (booked/confirmed/checked_in/in_progress/completed/no_show/cancelled; in_progress = with the doctor, keeps the slot), source (staff/booking_page/whatsapp/ai), subscription_id (sessions taken from a membership), notes. Unique (session, contact). Coaching attendance and gym check-ins are attendee status. |

### 16b. Sales orders and POS (retail, restaurants, trading)

| Table | Purpose and key columns |
|---|---|
| `sales_register` | A billing counter or terminal. name, warehouse_id. |
| `sales_shift` | register_id, opened_by, opened_at, opening_cash_paise, closed_at, closing_cash_paise. |
| `sales_table` | Restaurants. name, area, seats. |
| `sales_order` | number, contact_id (null = walk-in), channel (pos/online/phone/whatsapp/dealer), register_id, shift_id, table_id, warehouse_id, pricelist_id, status (draft/confirmed/fulfilled/completed/cancelled), payment_status (unpaid/partial/paid), totals, ref (quote). Completing it records `sales.order_completed`. |
| `sales_orderline` | order_id, item_id, lot_id, serial_id, qty, rate_paise, discount_paise, gst_rate_bp, options jsonb (chosen add-ons, frozen), kitchen_status (queued/preparing/ready/served), notes. |
| `sales_payment` | order_id, mode (cash/upi/card/other), amount_paise, reference. Split payments at the counter; accounting turns them into receipts. |

### 16c. Memberships and subscriptions (gyms, coaching fees, retainers, AMC)

| Table | Purpose and key columns |
|---|---|
| `subscriptions_plan` | name, item_id, kind (membership/package/fee_plan/retainer/amc), interval (month/quarter/year/none), interval_count, price_paise, sessions_included, visits_included (AMC), duration_days (fixed packages), installments (fee plans). |
| `subscriptions_subscription` | contact_id, plan_id, starts_on, ends_on, status (active/paused/cancelled/expired), next_bill_on, sessions_left, visits_left, auto_renew, paused_until. |
| `subscriptions_installment` | subscription_id, due_on, amount_paise, status (due/invoiced/paid/waived), ref (invoice). Coaching fee installments, EMI-style plans. |

### 16d. Field service (repairs, installation, AMC visits)

| Table | Purpose and key columns |
|---|---|
| `service_job` | number, contact_id, address_id, record_id (custom object: the AC, machine or vehicle serviced), kind (install/repair/inspection/amc_visit), status (new/scheduled/en_route/in_progress/done/cancelled), technician_user_id, scheduled_start, scheduled_end, subscription_id (AMC), checklist jsonb, notes, signature_file_id, started_at, completed_at, ref (support ticket). |
| `service_jobpart` | job_id, item_id, lot_id, serial_id, qty, billable. Parts used; inventory moves them out on completion. |

Photos are `core_file` rows with ref `service.job`. Online only (owner decision), so technicians need network.

### 16e. Website forms and booking pages

| Table | Purpose and key columns |
|---|---|
| `sites_page` | slug, kind (form/booking/landing), title, content jsonb, published. Public, no sign-in. The slug maps to the tenant through `core_inboundroute` (provider `site`). |
| `sites_form` | page_id, fields jsonb (each maps to a contact field, custom field or deal field), pipeline_id/stage_id target, consent_text, notify_user_ids. |
| `sites_submission` | form_id, contact_id, data jsonb, utm jsonb, submitted_at. Spam protection method: to decide. |

## 17. Changes to built tables

1. `unique (tenant_id, id)` on all tenant tables; composite FKs on deal→contact, conversation→contact/channel account, message→conversation, identity→contact, event→contact, result→contact/event.
2. `core_membership.role` → `role_id` (seed system roles; migrate owner/admin/member).
3. `crm_deal.stage` → `pipeline_id` + `stage_id` (seed one default pipeline per tenant with today's five stages).
4. Revoke update/delete on `core_timelineevent`.
5. CheckConstraints on existing status/kind columns.
6. `core_contact` + `core_tenant` new columns (section 5).
8. Clinic phone app (2026-12-23): `marketing_conversation.urgent_at`, `handover_reason` (urgent, staff); `marketing_adcampaign` drafts made in RaaS: `goal`, `radius_km`, `monthly_budget_paise`, `spec` (headlines, descriptions, keywords, blocked words, caption), `approved_by_user_id`, `approved_at`, `started_at`; `external_id` may be blank for a draft. Clinic custom field `allergies` on contacts (core 0010).
9. Google Ads from RaaS (2026-12-24): `marketing_adcampaign.final_url` (landing page); `spec.google` holds the Google resource names (budget, campaign, ad_group, ad) of an ad RaaS made on Google (marketing 0008).

## 18. Scale notes

Largest tables: timeline events, messages, message events, campaign recipients, stock moves, attendance. All indexed (tenant_id, ...). Partition by month only when one passes tens of millions of rows. Contact search: `pg_trgm` index on name and phone when the list gets slow.

## 19. Owner decisions (2026-12-17)

| Topic | Decision | Effect on schema |
|---|---|---|
| GSTIN | One per business for now | `core_tenant.gstin`. Several later = `accounting_gstregistration` + branch on documents. |
| Stock tracking | Batches, expiry and serial numbers | `inventory_lot`, `inventory_serial`, lot/serial on moves, `core_item.tracking`. |
| Valuation | Weighted average | `inventory_itemsetting.avg_cost_paise`. |
| Payroll | Run salaries, export for CA; no PF/ESI/PT/TDS calculation | `statutory_key` is a label only. |
| Marketplace | RaaS tenants only; both sides get a contact | Section 14. |
| Events feed | Platform team enters by hand | Global `events_listing`, operator role writes. |
| Record access | Per role: own / team / all | `core_role.record_scope`, `core_team`. Enforced in Django querysets (RLS stays tenant-only). |
| Auto documents | Post immediately, owner reviews | `reviewed_at` on journal entries. |
| Approvals | Leave, payroll run, purchase orders, expenses and quote discounts above limits | `core_approval`, `core_approvalrule`. |
| Custom fields | Yes | `core_customfield` + `custom` jsonb. |
| Mobile | Online only | No sync tables. |
| Audit log | Accounting and HRMS only | `core_auditlog` via trigger. |
| Currency | INR only | `*_paise` everywhere. |
| Languages | App in English; messages in any language | `language` on contact, template, agent. |
| Industries | Clinics, salons, gyms; retail, restaurants; education, coaching; agencies; manufacturing, trading; field service | Section 16, industry templates. |
| Industry data | Custom objects | `core_objecttype`, `core_record`, `core_recordlink`. |
| New modules | Booking, sales orders and POS, memberships and subscriptions, website forms and booking pages (field service from the industry list) | Section 16. |
| Leaving | Owner exports, data deleted after a grace period (length not decided) | `core_tenant.status`, `closing_requested_at`; purge job. Accounting retention: to verify. |

7. Added 2026-12-23 from the owner's board (My First Board.pdf, 22 Dec 2026):
   - `accounting_tallysync`: outbox for the RaaS Tally Agent (party ledger, sales, receipt and purchase vouchers). `unique (tenant_id, key)` stops duplicate entries; status `pending_approval → approved → sent | failed`, with attempts and last_error for retries. Audited.
   - `accounting_tallyledger`: ledgers and balances read from Tally (build step 1). A cache, replaced on each sync.
   - `accounting_filing`: one statutory return or payment (GSTR-1/2B/3B/4/9/9C, CMP-08, TDS challan, Forms 130/131/138/140/143, advance tax, tax audit, ITR, PF, ESI, PT). It drives the due-date calendar and CA review. `unique (tenant_id, form, period_start)`. Audited.
   - `hrms_jobopening` and `hrms_candidate` (recruitment): JD, stage `applied → shortlisted → interview → offered → joined | rejected`, AI score and reason. The applicant is a core contact; the resume is a core file. Audited.
   - `platform_creditentry`: AI and provider credits ledger (1 credit = Rs 1 of provider cost before GST). Append-only; balance = sum(credits).
   - `marketing`: channel `sms`; `marketing_template.dlt_template_id` (sender ID = channel account external_id).
   - `crm_deal.score` (hot, warm, cold); `tasks_task.status` gains `review`; `tasks_project.scope`.



## To verify (official docs needed before code)

GST invoice numbering rules (length, per-FY uniqueness) · GST unit codes, HSN/SAC and state code sources · e-invoice IRN response fields · MCA audit-trail rule for accounting software · Aadhaar storage rules · WhatsApp 24-hour window · Supabase Vault · books-of-account retention period (affects the grace period) · DPDP Act duties for customer data.
