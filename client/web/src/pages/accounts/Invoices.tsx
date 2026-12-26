import { FileText, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { type Contact, type Item, api, useApi, useList } from '../../api';
import { date, inr, shortDate } from '../../format';
import { Card, Cards, Chip, DataTable, FilterSelect, FormError, PERIODS, type PeriodName, Panel, iso, periodRange, plural, td, tdNum, today, useRun } from '../../kit';
import { Empty, ErrorNote, Field, Loading, Modal, PageHeader, SegmentedTabs, btn, inputCls } from '../../ui';
import { type Doc, RecordPayment, docStatus, isSale } from './shared';

const TABS = ['Sales invoices', 'Supplier bills'] as const;
const STATUSES: [string, string][] = [['all', 'All'], ['Draft', 'Draft'], ['due', 'Not paid'], ['Overdue', 'Overdue'], ['Paid', 'Paid'], ['Void', 'Void']];
const DATES: [string, string][] = [...PERIODS.map((p): [string, string] => [p, p]), ['all', 'Any time']];
const gst = (d: { cgst_paise: number; sgst_paise: number; igst_paise: number; cess_paise?: number }) => d.cgst_paise + d.sgst_paise + d.igst_paise + (d.cess_paise ?? 0);
const SOURCE: Record<string, string> = { 'sales.order': 'From a sales order', 'subscriptions.installment': 'From a subscription' };

export default function Invoices() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Sales invoices');
  const kind = tab === 'Sales invoices' ? 'sales_invoice' : 'purchase_bill';
  const docs = useList<Doc>(`/accounting/documents?kind=${kind}&limit=500`);
  const items = useList<Item>('/items?limit=500');
  const monthRange = periodRange('This month');
  const tax = useApi<{ output_tax_paise: number; input_tax_paise: number }>(`/accounting/reports/gst-summary?from=${monthRange.from}&to=${monthRange.to}`);
  const [filter, setFilter] = useState({ status: 'all', contact: 'all', when: 'all' });
  const [openId, setOpenId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [paying, setPaying] = useState(false);
  const reload = () => Promise.all([docs.reload(), tax.reload()]);
  const { run, busy, error } = useRun(reload);

  const all = docs.data ?? [];
  const range = filter.when === 'all' ? null : periodRange(filter.when as PeriodName);
  const rows = all.filter((d) => {
    const [status] = docStatus(d);
    return (filter.status === 'all' || (filter.status === 'due' ? d.due_paise > 0 : status === filter.status))
      && (filter.contact === 'all' || d.contact === filter.contact)
      && (!range || (d.issued_on >= range.from && d.issued_on <= range.to));
  });
  const d = all.find((x) => x.id === openId) ?? rows[0];
  const posted = all.filter((x) => x.status === 'posted');
  const thisMonth = posted.filter((x) => x.issued_on >= monthRange.from);
  const unpaid = posted.filter((x) => x.due_paise > 0);
  const overdue = unpaid.filter((x) => docStatus(x)[0] === 'Overdue');
  const parties = [...new Map(all.map((x) => [x.contact, x.contact_name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const sale = kind === 'sales_invoice';
  const word = sale ? 'invoice' : 'bill';

  const act = (verb: 'post' | 'void') => run(() => api(`/accounting/documents/${d.id}/${verb}`, { method: 'POST' }));
  const remove = () => run(() => api(`/accounting/documents/${d.id}`, { method: 'DELETE' })).then((ok) => ok && setOpenId(undefined));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Invoices" breadcrumb="Accounts" sub="GST invoices you send and supplier bills you pay. Posting puts them in the books.">
        <SegmentedTabs options={TABS} value={tab} onChange={(t) => { setTab(t); setOpenId(undefined); setFilter({ ...filter, contact: 'all' }); }} />
        <button type="button" className={btn.primary} onClick={() => setAdding(true)}><Plus className="size-4" />New {word}</button>
      </PageHeader>
      {docs.error && <ErrorNote message={docs.error} />}
      {!docs.data ? !docs.error && <Loading /> : (
        <div className="space-y-5 px-6 lg:px-8">
          <Cards>
            <Card label={sale ? 'Invoiced this month' : 'Billed this month'} value={inr(thisMonth.reduce((n, x) => n + x.total_paise, 0))}>
              <span>{plural(thisMonth.length, word)} posted</span>
            </Card>
            <Card label={sale ? 'Received on them' : 'Paid on them'} value={inr(thisMonth.reduce((n, x) => n + x.amount_paid_paise, 0))}>
              <span>{plural(thisMonth.filter((x) => !x.due_paise).length, word)} fully paid</span>
            </Card>
            <Card label={sale ? 'Not paid yet' : 'Still to pay'} value={inr(unpaid.reduce((n, x) => n + x.due_paise, 0))}>
              {overdue.length > 0 && <Chip tone="bad">{overdue.length} overdue</Chip>}<span>{plural(unpaid.length, word)}, any date</span>
            </Card>
            <Card label={sale ? 'GST collected' : 'GST to claim'} value={tax.data ? inr(sale ? tax.data.output_tax_paise : tax.data.input_tax_paise) : '–'}>
              <span>{sale ? 'output tax this month, after credit notes' : 'input tax this month'}</span>
            </Card>
          </Cards>

          <div className="flex flex-wrap gap-2">
            <FilterSelect label="Status" value={filter.status} onChange={(v) => setFilter({ ...filter, status: v })} options={STATUSES} />
            <FilterSelect label={sale ? 'Client' : 'Supplier'} value={filter.contact} onChange={(v) => setFilter({ ...filter, contact: v })} options={[['all', 'All'], ...parties]} />
            <FilterSelect label="Date" value={filter.when} onChange={(v) => setFilter({ ...filter, when: v })} options={DATES} />
          </div>

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
            <Panel title={sale ? 'Invoices' : 'Bills'} right={<span>{plural(rows.length, word)}</span>} flush>
              {rows.length ? (
                <DataTable head={[sale ? 'Invoice' : 'Bill', sale ? 'Client' : 'Supplier', 'Date', '>Taxable', '>GST', '>Total', 'Status']} minWidth={640}>
                  {rows.map((x) => {
                    const [label, tone] = docStatus(x);
                    return (
                      <tr key={x.id} onClick={() => setOpenId(x.id)} className={`cursor-pointer hover:bg-paper ${x.id === d?.id ? 'bg-paper' : ''}`}>
                        <td className={`${td} whitespace-nowrap`}><button type="button" className="text-left font-medium" onClick={() => setOpenId(x.id)}>{x.number || 'Draft'}</button></td>
                        <td className={td}>{x.contact_name}</td>
                        <td className={`${td} whitespace-nowrap`}>{shortDate(x.issued_on)}</td>
                        <td className={tdNum}>{inr(x.subtotal_paise)}</td>
                        <td className={tdNum}>{inr(gst(x))}</td>
                        <td className={tdNum}>{inr(x.total_paise)}</td>
                        <td className={td}><Chip tone={tone}>{label}</Chip></td>
                      </tr>
                    );
                  })}
                </DataTable>
              ) : <Empty icon={<FileText className="size-5" />} title={`No ${word}s here`}>{all.length ? 'Change the filters to see more.' : `Make one with New ${word}${sale ? ', or complete a sales order' : ''}.`}</Empty>}
            </Panel>

            {d && (
              <section aria-label={sale ? 'Invoice' : 'Bill'} className="panel p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-semibold">{sale ? 'Invoice' : 'Bill'} {d.number || '(draft)'}</h2>
                    <p className="text-xs text-ink-soft">{d.contact_name} · {date(d.issued_on)}{d.due_on ? ` · due ${date(d.due_on)}` : ''}{SOURCE[d.ref_type] ? ` · ${SOURCE[d.ref_type]}` : ''}</p>
                  </div>
                  <Chip tone={docStatus(d)[1]}>{docStatus(d)[0]}</Chip>
                </div>
                <ul className="mt-4 divide-y divide-line text-[13px]">
                  {d.lines.map((l) => (
                    <li key={l.id} className="flex justify-between gap-3 py-2">
                      <span>{l.description} <span className="num text-ink-soft">× {Number(l.qty)} {l.unit} @ {inr(l.rate_paise)} · GST {l.gst_rate_bp / 100}%</span></span>
                      <span className="num">{inr(l.taxable_paise)}</span>
                    </li>
                  ))}
                </ul>
                <dl className="num mt-2 space-y-1 border-t border-line pt-3 text-[13px]">
                  <div className="flex justify-between"><dt className="text-ink-soft">Taxable</dt><dd>{inr(d.subtotal_paise)}</dd></div>
                  {d.igst_paise > 0 ? <div className="flex justify-between"><dt className="text-ink-soft">IGST</dt><dd>{inr(d.igst_paise)}</dd></div> : <>
                    <div className="flex justify-between"><dt className="text-ink-soft">CGST</dt><dd>{inr(d.cgst_paise)}</dd></div>
                    <div className="flex justify-between"><dt className="text-ink-soft">SGST</dt><dd>{inr(d.sgst_paise)}</dd></div>
                  </>}
                  <div className="flex justify-between text-[15px] font-semibold"><dt>Total</dt><dd>{inr(d.total_paise)}</dd></div>
                  {d.status === 'posted' && <div className="flex justify-between"><dt className="text-ink-soft">Paid</dt><dd>{inr(d.amount_paid_paise)}</dd></div>}
                  {d.due_paise > 0 && <div className="flex justify-between font-medium text-danger"><dt>Still due</dt><dd>{inr(d.due_paise)}</dd></div>}
                </dl>
                <div className="mt-4"><FormError message={error} /></div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {d.status === 'draft' && <>
                    <button type="button" className={btn.dark} disabled={busy} onClick={() => act('post')} title="Numbers it and puts it in the books; it cannot change after">Post</button>
                    <button type="button" className={btn.danger} disabled={busy} onClick={remove}><Trash2 className="size-4" />Delete</button>
                  </>}
                  {d.due_paise > 0 && <button type="button" className={btn.dark} onClick={() => setPaying(true)}>Record payment</button>}
                  {d.status === 'posted' && (
                    <button type="button" className={btn.ghost} disabled={busy} onClick={() => act('void')} title={d.amount_paid_paise ? 'Delete its payments first' : 'Cancels it in the books'}>Void</button>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
      {paying && d && <RecordPayment docs={[d]} onClose={() => setPaying(false)} onDone={() => { setPaying(false); reload(); }} />}
      {adding && <NewDocument kind={kind} items={items.data ?? []} onClose={() => setAdding(false)} onDone={(id) => { setAdding(false); setFilter({ status: 'all', contact: 'all', when: 'all' }); setOpenId(id); reload(); }} />}
    </div>
  );
}

type Line = { item: string; qty: string };

function NewDocument({ kind, items, onClose, onDone }: { kind: 'sales_invoice' | 'purchase_bill'; items: Item[]; onClose: () => void; onDone: (id: string) => void }) {
  const sale = kind === 'sales_invoice';
  const contacts = useList<Contact>(`/contacts?limit=500${sale ? '' : '&is_vendor=true'}`);
  const [f, setF] = useState({ contact: '', issued_on: today(), days: '15' });
  const [lines, setLines] = useState<Line[]>([{ item: '', qty: '1' }]);
  const { run, busy, error } = useRun();
  const live = items.filter((i) => !i.archived_at);
  const setLine = (n: number, k: keyof Line, v: string) => setLines(lines.map((l, i) => (i === n ? { ...l, [k]: v } : l)));
  const price = (i?: Item) => (i ? (sale ? i.sale_price_paise : i.purchase_price_paise) : 0);
  const total = lines.reduce((n, l) => n + price(live.find((i) => i.id === l.item)) * Number(l.qty || 0), 0);

  const made = useRef<string>(undefined); // the draft, once saved: a failed post (books closed, say) is retried without a second draft
  const save = (post: boolean) => (e?: FormEvent) => {
    e?.preventDefault();
    run(async () => {
      const due = new Date(`${f.issued_on}T00:00`);
      due.setDate(due.getDate() + Number(f.days || 0));
      const id = made.current ?? (made.current = (await api<Doc>('/accounting/documents', { method: 'POST', body: {
        kind, contact: f.contact, issued_on: f.issued_on, due_on: iso(due), lines: lines.filter((l) => l.item).map((l) => ({ item: l.item, qty: l.qty })),
      } })).id);
      if (post) await api(`/accounting/documents/${id}/post`, { method: 'POST' });
      onDone(id);
    });
  };

  return (
    <Modal title={sale ? 'New invoice' : 'New supplier bill'} onClose={onClose}>
      <form onSubmit={save(true)} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <Field label={sale ? 'Client' : 'Supplier'}>
            <select value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} className={inputCls} required>
              <option value="">Choose</option>
              {(contacts.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name || c.phone}</option>)}
            </select>
          </Field>
          <Field label="Date"><input type="date" value={f.issued_on} onChange={(e) => setF({ ...f, issued_on: e.target.value })} className={inputCls} required /></Field>
          <Field label="Due in days"><input inputMode="numeric" value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} className={inputCls} /></Field>
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-[13px] font-medium">Items, at {sale ? 'list' : 'purchase'} price; GST from the item</legend>
          {lines.map((l, n) => (
            <div key={n} className="grid grid-cols-[1fr_80px_32px] items-center gap-2">
              <select aria-label="Item" value={l.item} onChange={(e) => setLine(n, 'item', e.target.value)} className={inputCls}>
                <option value="">Item</option>
                {live.map((i) => <option key={i.id} value={i.id}>{i.name} ({inr(price(i))}/{i.unit})</option>)}
              </select>
              <input aria-label="Quantity" inputMode="decimal" value={l.qty} onChange={(e) => setLine(n, 'qty', e.target.value)} className={inputCls} />
              <button type="button" aria-label="Remove line" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, i) => i !== n))}
                className="grid size-8 place-items-center rounded-lg text-ink-soft hover:bg-paper disabled:opacity-30"><Trash2 className="size-4" /></button>
            </div>
          ))}
          <button type="button" className="text-xs font-medium text-ink underline" onClick={() => setLines([...lines, { item: '', qty: '1' }])}>Add a line</button>
        </fieldset>
        <p className="text-right text-xs text-ink-soft">Before GST <span className="num ml-2 text-[17px] font-semibold text-ink">{inr(total)}</span></p>
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          <button type="button" className={btn.ghost} disabled={busy || !f.contact || !lines.some((l) => l.item)} onClick={() => save(false)()}>Save draft</button>
          <button type="submit" className={btn.primary} disabled={busy || !f.contact || !lines.some((l) => l.item)}>Save and post</button>
        </div>
      </form>
    </Modal>
  );
}
