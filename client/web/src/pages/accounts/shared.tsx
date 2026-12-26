// What the Accounts screens share: API shapes, a document's status, and recording a payment against one document.
import { type FormEvent, useState } from 'react';
import { api, useList } from '../../api';
import { inr } from '../../format';
import { FormError, today, useRun } from '../../kit';
import { Field, Modal, btn, inputCls } from '../../ui';

export type DocKind = 'sales_invoice' | 'credit_note' | 'purchase_bill' | 'debit_note' | 'expense';
export type DocLine = {
  id: string; item: string | null; description: string; qty: string; unit: string; rate_paise: number; discount_paise: number;
  taxable_paise: number; gst_rate_bp: number; cgst_paise: number; sgst_paise: number; igst_paise: number;
};
export type Doc = {
  id: string; kind: DocKind; number: string; contact: string; contact_name: string; issued_on: string; due_on: string | null;
  status: 'draft' | 'posted' | 'void'; subtotal_paise: number; cgst_paise: number; sgst_paise: number; igst_paise: number; cess_paise: number;
  total_paise: number; amount_paid_paise: number; due_paise: number; ref_type: string; lines: DocLine[]; created_at: string;
};
export type Account = { id: string; code: string; name: string; type: string; subtype: string; system_key: string };
export type JournalEntry = {
  id: string; number: string; entry_date: string; narration: string; status: 'draft' | 'posted'; ref_type: string; reverses: string | null;
  posted_by: string | null; lines: { id: string; account: string; contact: string | null; debit_paise: number; credit_paise: number; description: string }[];
};
export type BooksSettings = { books_locked_until: string | null; ca_contact: string | null; e_invoice_enabled: boolean };
type Owed = { due_paise: number; documents: number; overdue: number; overdue_paise: number };
export type AccountsSummary = {
  from: string; to: string; previous: { from: string; to: string };
  moved: { in: number; out: number }; moved_before: { in: number; out: number };
  receivable: Owed; payable: Owed; cash_paise: number;
  by_month: { month: string; in_paise: number; out_paise: number }[]; to_review: number;
};

export const isSale = (d: Doc) => d.kind === 'sales_invoice';
export const late = (d: Doc, on = today()) => Math.max(0, Math.round((Date.parse(on) - Date.parse(d.due_on ?? d.issued_on)) / 86400000));

/** The same rule as the server's ageing: overdue once past the due date (the issue date when there is none). */
export function docStatus(d: Doc): [string, 'good' | 'bad' | 'warn' | 'plain' | 'dark'] {
  if (d.status === 'draft') return ['Draft', 'plain'];
  if (d.status === 'void') return ['Void', 'plain'];
  if (!d.due_paise) return ['Paid', 'good'];
  if (late(d)) return ['Overdue', 'bad'];
  return [d.amount_paid_paise ? 'Part paid' : 'Unpaid', 'warn'];
}

const MODES = [['upi', 'UPI'], ['bank', 'Bank transfer'], ['cash', 'Cash'], ['cheque', 'Cheque'], ['card', 'Card']] as const;

/** Money in against an invoice, or out against a bill. Pick the document when `docs` has more than one. More than is due
 *  stays on the payment as an advance. */
export function RecordPayment({ docs, initial, onClose, onDone }: { docs: Doc[]; initial?: string; onClose: () => void; onDone: () => void }) {
  const accounts = (useList<Account>('/accounting/accounts?limit=200').data ?? []).filter((a) => a.subtype === 'bank' || a.subtype === 'cash');
  const [f, setF] = useState({ doc: initial ?? docs[0]?.id ?? '', rupees: '', paid_on: today(), mode: 'upi', account: '', reference: '' });
  const { run, busy, error } = useRun();
  const doc = docs.find((d) => d.id === f.doc);
  const account = f.account || accounts.find((a) => a.subtype === (f.mode === 'cash' ? 'cash' : 'bank'))?.id || '';

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!doc) return;
    const amount = f.rupees ? Math.round(Number(f.rupees) * 100) : doc.due_paise;
    run(async () => {
      await api('/accounting/payments', { method: 'POST', body: {
        direction: isSale(doc) ? 'in' : 'out', contact: doc.contact, paid_on: f.paid_on, amount_paise: amount, mode: f.mode, account,
        reference: f.reference, allocations: [{ document: doc.id, amount_paise: Math.min(amount, doc.due_paise) }],
      } });
      onDone();
    });
  };

  return (
    <Modal title={doc && !isSale(doc) ? 'Record a payment made' : 'Record a payment received'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Against">
          <select value={f.doc} onChange={(e) => setF({ ...f, doc: e.target.value, rupees: '' })} className={inputCls} disabled={docs.length < 2}>
            {docs.map((d) => <option key={d.id} value={d.id}>{d.number} · {d.contact_name} · {inr(d.due_paise)} due</option>)}
          </select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Amount ₹">
            <input inputMode="decimal" placeholder={doc ? String(doc.due_paise / 100) : ''} value={f.rupees} onChange={(e) => setF({ ...f, rupees: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Date">
            <input type="date" max={today()} value={f.paid_on} onChange={(e) => setF({ ...f, paid_on: e.target.value })} className={inputCls} required />
          </Field>
          <Field label="Mode">
            <select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value, account: '' })} className={inputCls}>
              {MODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="Into / from">
            <select value={account} onChange={(e) => setF({ ...f, account: e.target.value })} className={inputCls}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
        </div>
        {f.mode !== 'cash' && (
          <Field label="Reference (UTR, cheque number)">
            <input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} className={inputCls} />
          </Field>
        )}
        <FormError message={error} />
        <div className="flex justify-end"><button type="submit" className={btn.primary} disabled={busy || !doc || !account}>Record payment</button></div>
      </form>
    </Modal>
  );
}
