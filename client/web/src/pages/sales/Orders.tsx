import { Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { type Contact, type Item, type Order, api, useList } from '../../api';
import { date, inr, shortDate } from '../../format';
import { Card, Cards, Chip, DataTable, FormError, Panel, plural, td, tdNum, today, useRun } from '../../kit';
import { Empty, ErrorNote, Field, Loading, Modal, PageHeader, SegmentedTabs, btn, inputAutoCls, inputCls } from '../../ui';

const TABS = ['Open', 'Completed', 'Cancelled', 'All'] as const;
const OPEN = ['draft', 'confirmed', 'fulfilled'];
const STATUS: Record<Order['status'], [string, 'good' | 'bad' | 'warn' | 'plain' | 'dark']> = {
  draft: ['Draft', 'plain'], confirmed: ['To deliver', 'warn'], fulfilled: ['Delivered', 'dark'], completed: ['Completed', 'good'], cancelled: ['Cancelled', 'bad'],
};
const PAY = { paid: 'good', partial: 'warn', unpaid: 'bad' } as const;
const CHANNELS = [['phone', 'Phone'], ['whatsapp', 'WhatsApp'], ['online', 'Online'], ['dealer', 'Dealer'], ['pos', 'Counter']] as const;
type Doc = { id: string; number: string; ref_id: string | null; status: string };

export default function Orders() {
  const orders = useList<Order>('/sales/orders?limit=500');
  const items = useList<Item>('/items?limit=500');
  const invoices = useList<Doc>('/accounting/documents?kind=sales_invoice&ref_type=sales.order&limit=500'); // empty without Accounts access
  const [tab, setTab] = useState<(typeof TABS)[number]>('Open');
  const [openId, setOpenId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const reload = () => Promise.all([orders.reload(), invoices.reload()]);
  const { run, busy, error } = useRun(reload);
  const [pay, setPay] = useState({ mode: 'upi', rupees: '' });

  const all = orders.data ?? [];
  const rows = all.filter((o) => tab === 'All' || (tab === 'Open' ? OPEN.includes(o.status) : o.status === tab.toLowerCase()));
  const o = all.find((x) => x.id === openId) ?? rows[0];
  const itemName = (id: string) => items.data?.find((i) => i.id === id)?.name ?? 'Item';
  const invoiceOf = (id: string) => invoices.data?.find((d) => d.ref_id === id && d.status !== 'void');
  const live = all.filter((x) => x.status !== 'cancelled');
  const due = (x: Order) => Math.max(0, x.total_paise - x.paid_paise);
  const month = today().slice(0, 7);

  const act = (verb: 'confirm' | 'fulfil' | 'complete' | 'cancel') => run(() => api(`/sales/orders/${o.id}/${verb}`, { method: 'POST' }));
  const remove = () => run(() => api(`/sales/orders/${o.id}`, { method: 'DELETE' }));
  const record = (e: FormEvent) => {
    e.preventDefault();
    const amount = pay.rupees ? Math.round(Number(pay.rupees) * 100) : due(o);
    run(() => api(`/sales/orders/${o.id}/pay`, { method: 'POST', body: { mode: pay.mode, amount_paise: amount } })).then((ok) => ok && setPay({ ...pay, rupees: '' }));
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Orders" breadcrumb="Sales" sub="What customers bought, what is paid, and what is still to deliver.">
        <button type="button" className={btn.primary} onClick={() => setAdding(true)}><Plus className="size-4" />New order</button>
      </PageHeader>
      {orders.error && <ErrorNote message={orders.error} />}
      {!orders.data ? !orders.error && <Loading /> : (
        <div className="space-y-5 px-6 lg:px-8">
          <Cards>
            <Card label="Sold this month" value={inr(live.filter((x) => x.created_at.slice(0, 7) === month).reduce((n, x) => n + x.total_paise, 0))}>
              <span>{plural(live.filter((x) => x.created_at.slice(0, 7) === month).length, 'order')}, cancelled left out</span>
            </Card>
            <Card label="To deliver" value={all.filter((x) => x.status === 'confirmed').length}><span>confirmed, not delivered</span></Card>
            <Card label="Money to collect" value={inr(live.reduce((n, x) => n + due(x), 0))}><span>{plural(live.filter((x) => due(x) > 0).length, 'order')} not fully paid</span></Card>
            <Card label="Drafts" value={all.filter((x) => x.status === 'draft').length}><span>not confirmed yet</span></Card>
          </Cards>

          <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
            <Panel title={<SegmentedTabs options={TABS} value={tab} onChange={setTab} />} flush>
              {rows.length ? (
                <DataTable head={['Order', 'Client', 'Items', '>Amount', 'Payment', 'Status']} minWidth={640}>
                  {rows.map((x) => (
                    <tr key={x.id} onClick={() => setOpenId(x.id)} className={`cursor-pointer hover:bg-paper ${x.id === o?.id ? 'bg-paper' : ''}`}>
                      <td className={td}><button type="button" className="text-left font-medium" onClick={() => setOpenId(x.id)}>{x.number}</button><p className="text-xs text-ink-soft">{shortDate(x.created_at)}</p></td>
                      <td className={td}>{x.contact_name ?? 'Walk-in'}</td>
                      <td className={`${td} max-w-48 truncate`}>{x.lines.map((l) => itemName(l.item)).join(', ')}</td>
                      <td className={tdNum}>{inr(x.total_paise)}</td>
                      <td className={td}><Chip tone={PAY[x.payment_status]}>{x.payment_status}</Chip></td>
                      <td className={td}><Chip tone={STATUS[x.status][1]}>{STATUS[x.status][0]}</Chip></td>
                    </tr>
                  ))}
                </DataTable>
              ) : <Empty icon={<ShoppingBag className="size-5" />} title={`No ${tab === 'All' ? '' : `${tab.toLowerCase()} `}orders`}>Make one with New order, or from an accepted quote.</Empty>}
            </Panel>

            {o && (
              <section aria-label="Order" className="panel p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-semibold">Order {o.number}</h2>
                    <p className="text-xs text-ink-soft">{o.contact_name ?? 'Walk-in'} · {date(o.created_at)} · {CHANNELS.find(([k]) => k === o.channel)?.[1] ?? o.channel}</p>
                  </div>
                  <Chip tone={STATUS[o.status][1]}>{STATUS[o.status][0]}</Chip>
                </div>
                <ul className="mt-4 divide-y divide-line text-[13px]">
                  {o.lines.map((l) => (
                    <li key={l.id} className="flex justify-between gap-3 py-2">
                      <span>{itemName(l.item)} <span className="num text-ink-soft">× {Number(l.qty)}</span></span>
                      <span className="num">{inr(Math.round(Number(l.qty) * l.rate_paise) - l.discount_paise)}</span>
                    </li>
                  ))}
                </ul>
                <dl className="num mt-2 space-y-1 border-t border-line pt-3 text-[13px]">
                  <div className="flex justify-between"><dt className="text-ink-soft">GST</dt><dd>{inr(o.tax_paise)}</dd></div>
                  <div className="flex justify-between text-[15px] font-semibold"><dt>Total</dt><dd>{inr(o.total_paise)}</dd></div>
                  <div className="flex justify-between"><dt className="text-ink-soft">Paid</dt><dd>{inr(o.paid_paise)}</dd></div>
                  {due(o) > 0 && <div className="flex justify-between font-medium text-danger"><dt>Still to pay</dt><dd>{inr(due(o))}</dd></div>}
                  {invoiceOf(o.id) && <div className="flex justify-between"><dt className="text-ink-soft">Invoice</dt><dd><a className="underline" href="#/invoices">{invoiceOf(o.id)!.number}</a></dd></div>}
                </dl>
                <div className="mt-4"><FormError message={error} /></div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {o.status === 'draft' && <>
                    <button type="button" className={btn.dark} disabled={busy} onClick={() => act('confirm')}>Confirm</button>
                    {o.paid_paise === 0 && <button type="button" className={btn.danger} disabled={busy} onClick={remove}><Trash2 className="size-4" />Delete</button>}
                  </>}
                  {o.status === 'confirmed' && <button type="button" className={btn.ghost} disabled={busy} onClick={() => act('fulfil')}>Mark delivered</button>}
                  {(o.status === 'confirmed' || o.status === 'fulfilled') && (
                    <button type="button" className={btn.dark} disabled={busy} onClick={() => act('complete')} title="Posts the invoice and takes the stock out">Complete</button>
                  )}
                  {(o.status === 'draft' || o.status === 'confirmed') && <button type="button" className={btn.ghost} disabled={busy} onClick={() => act('cancel')}>Cancel order</button>}
                </div>
                {o.status !== 'cancelled' && due(o) > 0 && (
                  <form onSubmit={record} className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-4">
                    <Field label="Payment">
                      <select value={pay.mode} onChange={(e) => setPay({ ...pay, mode: e.target.value })} className={inputAutoCls}>
                        <option value="upi">UPI</option><option value="cash">Cash</option><option value="card">Card</option><option value="other">Bank / other</option>
                      </select>
                    </Field>
                    <Field label="Amount ₹">
                      <input inputMode="decimal" placeholder={String(due(o) / 100)} value={pay.rupees} onChange={(e) => setPay({ ...pay, rupees: e.target.value })} className={`${inputCls} max-w-32`} />
                    </Field>
                    <button type="submit" className={btn.dark} disabled={busy}>Record payment</button>
                  </form>
                )}
              </section>
            )}
          </div>
        </div>
      )}
      {adding && <NewOrder items={items.data ?? []} onClose={() => setAdding(false)} onDone={(id) => { setAdding(false); setTab('Open'); setOpenId(id); reload(); }} />}
    </div>
  );
}

type Line = { item: string; qty: string };

function NewOrder({ items, onClose, onDone }: { items: Item[]; onClose: () => void; onDone: (id: string) => void }) {
  const contacts = useList<Contact>('/contacts?limit=500');
  const [f, setF] = useState({ contact: '', channel: 'phone' });
  const [lines, setLines] = useState<Line[]>([{ item: '', qty: '1' }]);
  const { run, busy, error } = useRun();
  const sell = items.filter((i) => !i.archived_at);
  const setLine = (n: number, k: keyof Line, v: string) => setLines(lines.map((l, i) => (i === n ? { ...l, [k]: v } : l)));
  const total = lines.reduce((n, l) => n + (sell.find((i) => i.id === l.item)?.sale_price_paise ?? 0) * Number(l.qty || 0), 0);

  const save = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const o = await api<Order>('/sales/orders', { method: 'POST', body: {
        contact: f.contact || null, channel: f.channel, lines: lines.filter((l) => l.item).map((l) => ({ item: l.item, qty: l.qty })),
      } });
      await api(`/sales/orders/${o.id}/confirm`, { method: 'POST' });
      onDone(o.id);
    });
  };

  return (
    <Modal title="New order" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <Field label="Customer">
            <select value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} className={inputCls}>
              <option value="">Walk-in (no customer)</option>
              {(contacts.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name || c.phone}</option>)}
            </select>
          </Field>
          <Field label="Came by">
            <select value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })} className={inputCls}>
              {CHANNELS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-[13px] font-medium">Items, at list price</legend>
          {lines.map((l, n) => (
            <div key={n} className="grid grid-cols-[1fr_80px_32px] items-center gap-2">
              <select aria-label="Item" value={l.item} onChange={(e) => setLine(n, 'item', e.target.value)} className={inputCls}>
                <option value="">Item</option>
                {sell.map((i) => <option key={i.id} value={i.id}>{i.name} ({inr(i.sale_price_paise)}/{i.unit})</option>)}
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
        <div className="flex justify-end"><button type="submit" className={btn.primary} disabled={busy || !lines.some((l) => l.item)}>Confirm order</button></div>
      </form>
    </Modal>
  );
}
