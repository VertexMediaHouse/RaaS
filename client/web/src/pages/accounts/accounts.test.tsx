/** Accounts screens against a fake API: what they show and what each button sends. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openTenant } from '../../api';
import CaReview from './CaReview';
import Invoices from './Invoices';
import Overview from './Overview';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
type Call = { method: string; path: string; body: unknown };
let calls: Call[] = [];
let routes: Record<string, unknown> = {};
const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path.split('?')[0].endsWith(path)).map((c) => c.body);

afterEach(cleanup);
beforeEach(() => {
  calls = [];
  routes = {};
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
  vi.stubGlobal('confirm', () => true);
  openTenant({ id: 't1', name: 'Demo Traders', city: 'Bengaluru', role: 'owner', display_name: 'Arvind' }, 'u1');
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = url.replace(/^.*\/api/, '');
    const method = init?.method ?? 'GET';
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const key = Object.keys(routes).sort((a, b) => b.length - a.length).find((k) => path.split('?')[0].endsWith(k));
    const v = key ? routes[key] : { results: [] };
    return json(typeof v === 'function' ? v(method, path) : v);
  });
});

const doc = (o: object = {}) => ({
  id: 'd1', kind: 'sales_invoice', number: 'INV/26-27/0001', contact: 'c1', contact_name: 'Anil Traders', issued_on: '2020-01-01', due_on: '2020-01-15',
  status: 'posted', subtotal_paise: 50000, cgst_paise: 4500, sgst_paise: 4500, igst_paise: 0, cess_paise: 0, total_paise: 59000,
  amount_paid_paise: 0, due_paise: 59000, ref_type: '', created_at: '2020-01-01T00:00:00Z',
  lines: [{ id: 'l1', item: 'i1', description: 'Cement', qty: '10.000', unit: 'bag', rate_paise: 5000, discount_paise: 0, taxable_paise: 50000, gst_rate_bp: 1800, cgst_paise: 4500, sgst_paise: 4500, igst_paise: 0 }],
  ...o,
});
const owed = { due_paise: 59000, documents: 1, overdue: 1, overdue_paise: 59000 };
const summary = {
  from: '2026-12-01', to: '2026-12-20', previous: { from: '2026-11-01', to: '2026-11-20' }, moved: { in: 15000, out: 0 }, moved_before: { in: 10000, out: 0 },
  receivable: owed, payable: { due_paise: 0, documents: 0, overdue: 0, overdue_paise: 0 }, cash_paise: 500000,
  by_month: ['07', '08', '09', '10', '11', '12'].map((m) => ({ month: `2026-${m}`, in_paise: 1000, out_paise: 500 })), to_review: 2,
};
const accounts = { results: [{ id: 'a-bank', code: '1200', name: 'Bank', type: 'asset', subtype: 'bank', system_key: 'bank' },
  { id: 'a-cash', code: '1100', name: 'Cash', type: 'asset', subtype: 'cash', system_key: 'cash' }] };

it('overview: figures, who owes, and recording a payment against an invoice', async () => {
  Object.assign(routes, { '/accounting/summary': summary, '/accounting/documents': { results: [doc()] }, '/accounting/accounts': accounts,
    '/accounting/settings': { books_locked_until: null, ca_contact: null, e_invoice_enabled: false } });
  render(<Overview />);
  expect(await screen.findByText('↑ 50%')).toBeInTheDocument(); // ₹150 received against ₹100
  expect(screen.getByText('1 overdue')).toBeInTheDocument();
  expect(screen.getByText('2 entries to review')).toBeInTheDocument();
  fireEvent.click(within(await screen.findByRole('row', { name: /Anil Traders/ })).getByRole('button', { name: 'Mark paid' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Amount ₹'), { target: { value: '100' } });
  const save = within(dialog).getByRole('button', { name: 'Record payment' });
  await waitFor(() => expect(save).toBeEnabled()); // once the bank account has loaded
  fireEvent.click(save);
  await waitFor(() => expect(sent('POST', '/accounting/payments')).toHaveLength(1));
  expect(sent('POST', '/accounting/payments')[0]).toMatchObject({
    direction: 'in', contact: 'c1', amount_paise: 10000, mode: 'upi', account: 'a-bank', allocations: [{ document: 'd1', amount_paise: 10000 }],
  });
});

it('invoices: status, posting a draft, and supplier bills', async () => {
  routes['/accounting/documents'] = (_: string, path: string) => (path.includes('purchase_bill')
    ? { results: [doc({ id: 'b1', kind: 'purchase_bill', number: 'BILL/26-27/0001', contact_name: 'Sri Balaji Steel' })] }
    : { results: [doc(), doc({ id: 'd2', number: '', status: 'draft', due_paise: 0, issued_on: '2099-01-01', due_on: null })] });
  routes['/accounting/reports/gst-summary'] = { output_tax_paise: 777700, input_tax_paise: 0 };
  render(<Invoices />);
  expect(within(await screen.findByRole('row', { name: /INV\/26-27\/0001/ })).getByText('Overdue')).toBeInTheDocument();
  expect(screen.getByText('₹7,777')).toBeInTheDocument(); // GST collected this month
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
  expect(await screen.findByText('Invoice (draft)')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Post' }));
  await waitFor(() => expect(sent('POST', '/accounting/documents/d2/post')).toHaveLength(1));
  fireEvent.click(screen.getByRole('button', { name: 'Supplier bills' }));
  expect(await screen.findByText('Sri Balaji Steel', { selector: 'td' })).toBeInTheDocument();
  expect(screen.queryByText('INV/26-27/0001')).not.toBeInTheDocument();
});

it('ca review: approve one, approve all, reverse', async () => {
  const entry = (id: string, number: string) => ({ id, number, entry_date: '2026-12-20', narration: `Entry ${number}`, status: 'posted', ref_type: 'accounting.payment',
    reverses: null, posted_by: null, lines: [{ id: `${id}l`, account: 'a-bank', contact: null, debit_paise: 5000, credit_paise: 0, description: '' }] });
  Object.assign(routes, { '/accounting/journal-entries': { results: [entry('e1', 'JV/1'), entry('e2', 'JV/2')] }, '/accounting/accounts': accounts,
    '/accounting/settings': { books_locked_until: null, ca_contact: null, e_invoice_enabled: false } });
  render(<CaReview />);
  fireEvent.click(await screen.findByRole('button', { name: 'Approve JV/1' }));
  await waitFor(() => expect(sent('POST', '/accounting/journal-entries/e1/review')).toHaveLength(1));
  fireEvent.click(screen.getByRole('button', { name: /Approve all \(2\)/ }));
  await waitFor(() => expect(sent('POST', '/accounting/journal-entries/e2/review')).toHaveLength(1));
  fireEvent.click(screen.getByRole('button', { name: 'Reverse JV/2' }));
  await waitFor(() => expect(sent('POST', '/accounting/journal-entries/e2/reverse')).toHaveLength(1));
});
