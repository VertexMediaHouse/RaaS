from django.db import migrations

from core.rls import audited, tenant_fks, tenant_rls

TABLES = [
    "accounting_settings",
    "accounting_account",
    "accounting_journalentry",
    "accounting_journalline",
    "accounting_document",
    "accounting_documentline",
    "accounting_payment",
    "accounting_allocation",
    "accounting_bankline",
]

# Books rules the database enforces, whatever the app does (docs/DATABASE.md section 10):
# 1. A posted entry balances: debits = credits, at least two lines. Checked at commit.
# 2. Posted entries never change (only reviewed_at/by). Corrections are reversal entries.
# 3. Posted documents change only status -> void, amount paid, e-invoice and e-way fields, file.
# 4. Lines change only while their entry or document is a draft.
# 5. Nothing dated on or before accounting_settings.books_locked_until is added, changed or deleted.
TRIGGERS = """
create function accounting_locked_until(t uuid) returns date language sql stable as $$
  select books_locked_until from accounting_settings where tenant_id = t
$$;

create function accounting_check_balance() returns trigger language plpgsql as $$
declare
  r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  e uuid := coalesce(r ->> 'entry_id', r ->> 'id')::uuid;
  d bigint; c bigint; n int;
begin
  if not exists (select 1 from accounting_journalentry where id = e and status = 'posted') then return null; end if;
  select coalesce(sum(debit_paise), 0), coalesce(sum(credit_paise), 0), count(*) into d, c, n
    from accounting_journalline where entry_id = e;
  if d <> c or n < 2 then
    raise exception 'journal entry % is not balanced (debit %, credit %, lines %)', e, d, c, n using errcode = '23514';
  end if;
  return null;
end $$;
create constraint trigger journalline_balanced after insert or update or delete on accounting_journalline
  deferrable initially deferred for each row execute function accounting_check_balance();
create constraint trigger journalentry_balanced after insert or update on accounting_journalentry
  deferrable initially deferred for each row execute function accounting_check_balance();

create function accounting_guard_entry() returns trigger language plpgsql as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) - array['reviewed_at', 'reviewed_by'] end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) - array['reviewed_at', 'reviewed_by'] end;
  locked date := accounting_locked_until((coalesce(n, o) ->> 'tenant_id')::uuid);
begin
  if tg_op = 'UPDATE' and o = n then return new; end if;  -- review only
  if o ->> 'status' = 'posted' then
    raise exception 'posted journal entry % cannot change; post a reversal', o ->> 'id' using errcode = '55000';
  end if;
  if locked is not null and ((n ->> 'entry_date')::date <= locked or (o ->> 'entry_date')::date <= locked) then
    raise exception 'books are locked until %', locked using errcode = '55000';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger journalentry_guard before insert or update or delete on accounting_journalentry
  for each row execute function accounting_guard_entry();

create function accounting_guard_document() returns trigger language plpgsql as $$
declare
  free text[] := array['status', 'amount_paid_paise', 'irn', 'irn_ack_no', 'irn_ack_at', 'signed_qr', 'eway_bill_no', 'file_id', 'updated_at'];
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  locked date := accounting_locked_until((coalesce(n, o) ->> 'tenant_id')::uuid);
begin
  if o ->> 'status' = 'posted' then
    if tg_op = 'DELETE' or (n - free) <> (o - free) or n ->> 'status' not in ('posted', 'void') then
      raise exception 'posted document % cannot change; void it or issue a credit/debit note', o ->> 'id' using errcode = '55000';
    end if;
    return new;
  end if;
  if o ->> 'status' = 'void' then
    if tg_op = 'DELETE' or (n - 'updated_at') <> (o - 'updated_at') then
      raise exception 'void document % cannot change', o ->> 'id' using errcode = '55000';
    end if;
    return new;
  end if;
  if locked is not null and ((n ->> 'issued_on')::date <= locked or (o ->> 'issued_on')::date <= locked) then
    raise exception 'books are locked until %', locked using errcode = '55000';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger document_guard before insert or update or delete on accounting_document
  for each row execute function accounting_guard_document();

create function accounting_guard_lines() returns trigger language plpgsql as $$
declare
  parent_col text := case when tg_table_name = 'accounting_journalline' then 'entry_id' else 'document_id' end;
  ids uuid[] := array[(to_jsonb(old) ->> parent_col)::uuid, (to_jsonb(new) ->> parent_col)::uuid];
begin
  if (tg_table_name = 'accounting_journalline'
      and exists (select 1 from accounting_journalentry where id = any(ids) and status <> 'draft'))
  or (tg_table_name = 'accounting_documentline'
      and exists (select 1 from accounting_document where id = any(ids) and status <> 'draft')) then
    raise exception 'lines of a posted % cannot change', replace(tg_table_name, 'line', '') using errcode = '55000';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger journalline_guard before insert or update or delete on accounting_journalline
  for each row execute function accounting_guard_lines();
create trigger documentline_guard before insert or update or delete on accounting_documentline
  for each row execute function accounting_guard_lines();
"""

DROP = """
drop trigger documentline_guard on accounting_documentline; drop trigger journalline_guard on accounting_journalline;
drop function accounting_guard_lines();
drop trigger document_guard on accounting_document; drop function accounting_guard_document();
drop trigger journalentry_guard on accounting_journalentry; drop function accounting_guard_entry();
drop trigger journalentry_balanced on accounting_journalentry; drop trigger journalline_balanced on accounting_journalline;
drop function accounting_check_balance(); drop function accounting_locked_until(uuid);
"""


class Migration(migrations.Migration):
    dependencies = [("accounting", "0001_initial"), ("core", "0004_security")]

    operations = [
        *[tenant_rls(t) for t in TABLES],
        tenant_fks(*TABLES),
        migrations.RunSQL(TRIGGERS, DROP),
        *[audited(t) for t in TABLES],
    ]
