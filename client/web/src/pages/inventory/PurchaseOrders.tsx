import { ClipboardList, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { type Contact, type Item, api, useApi, useList } from '../../api';
import { date, inr, inrCompact, shortDate } from '../../format';
import { Chip, DataTable, FilterSelect, FormError, Panel, plural, td, tdNum, today, useMembers, useRun } from '../../kit';
import { Empty, ErrorNote, Field, Loading, Modal, PageHeader, btn, inputCls } from '../../ui';
import type { StockRow } from './Stock';

type POLine = { id: string; item: string; qty: string; rate_paise: number; gst_rate_bp: number; received_qty: string };
export type PO = {
  id: string; number: string; vendor: string; vendor_name: string; status: 'draft' | 'sent' | 'partial' | 'received' | 'cancelled';
  ordered_on: string | null; expected_on: string | null; warehouse: string; subtotal_paise: number; tax_paise: number; total_paise: number;
  approval_id: string | null; lines: POLine[];
};
type Approval = { id: string; ref_id: string; requested_by: string | null; status: string };
type Warehouse = { id: string; name: string; is_default: boolean };

const n = (s: string) => Number(s).toLocaleString('en-IN', { maximumFractionDigits: 3 });
const isOpen = (p: PO) => ['draft', 'sent', 'partial'].includes(p.status);
const late = (p: PO) => (p.status === 'sent' || p.status === 'partial') && !!p.expected_on && p.expected_on < today();

type Tone = 'good' | 'bad' | 'warn' | 'plain' | 'dark';
const DONE: Record<string, [string, Tone]> = { sent: ['Sent', 'dark'], received: ['Received', 'good'], cancelled: ['Cancelled', 'plain'] };

export function poStatus(p: PO): [string, Tone] {
  if (p.status === 'draft') return p.approval_id ? ['To approve', 'warn'] : ['Draft', 'plain'];
  if (p.status === 'partial') {
    const [l] = p.lines;
    return [p.lines.length === 1 ? `${n(l.received_qty)} of ${n(l.qty)} in` : 'Part received', 'warn'];
  }
  return DONE[p.status];
}

const STATUSES: [string, string][] = [['all', 'All'], ['open', 'Open'], ['approve', 'To approve'], ['draft', 'Draft'], ['sent', 'Sent'], ['partial', 'Part received'], ['received', 'Received'], ['cancelled', 'Cancelled']];

export default function PurchaseOrders() {
  const pos = useList<PO>('/inventory/purchase-orders?limit=500');
  const approvals = useList<Approval>('/approvals?status=pending&ref_type=inventory.purchase_order&limit=500');
  const items = useList<Item>('/items?limit=500');
  const stock = useApi<StockRow[]>('/inventory/stock');
  const { name } = useMembers();
  const [filter, setFilter] = useState({ status: 'open', vendor: 'all' });
  const [openId, setOpenId] = useState<string>();
  const [modal, setModal] = useState<'new' | 'receive'>();
  const reload = () => Promise.all([pos.reload(), approvals.reload(), stock.reload()]);
  const { run, busy, error } = useRun(reload);

  const all = pos.data ?? [];
  const itemName = (id: string) => items.data?.find((i) => i.id === id)?.name ?? 'Item';
  const summary = (p: PO) => p.lines.length ? `${itemName(p.lines[0].item)} × ${n(p.lines[0].qty)}${p.lines.length > 1 ? `, +${p.lines.length - 1} more` : ''}` : 'No items';
  const rows = all.filter((p) => (filter.status === 'all' || (filter.status === 'open' ? isOpen(p) : filter.status === 'approve' ? !!p.approval_id && p.status === 'draft'
    : p.status === filter.status && !(filter.status === 'draft' && p.approval_id))) && (filter.vendor === 'all' || p.vendor === filter.vendor));
  const p = all.find((x) => x.id === openId) ?? rows[0];
  const vendors = [...new Map(all.map((x) => [x.vendor, x.vendor_name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const waiting = (approvals.data ?? []).map((a) => ({ a, po: all.find((x) => x.id === a.ref_id) })).filter((w) => w.po?.status === 'draft');
  const why = (po: PO) => po.lines.map((l) => stock.data?.find((s) => s.item === l.item && s.warehouse === po.warehouse)).filter((s): s is StockRow => !!s)
    .map((s) => `${s.item_name}: ${n(s.on_hand)} ${s.unit} left${s.reorder_level ? `, reorder at ${n(s.reorder_level)}` : ''}`).join('; ');

  const post = (path: string, body?: unknown) => run(() => api(path, { method: 'POST', body }));
  const send = (po: PO) => post(`/inventory/purchase-orders/${po.id}/send`);
  const remove = () => run(() => api(`/inventory/purchase-orders/${p.id}`, { method: 'DELETE' })).then((ok) => ok && setOpenId(undefined));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Purchase orders" breadcrumb="Inventory" sub="What you order from suppliers. Big orders wait for approval; what arrives goes straight into stock.">
        <button type="button" className={btn.primary} onClick={() => setModal('new')}><Plus className="size-4" />New purchase order</button>
      </PageHeader>
      {pos.error && <ErrorNote message={pos.error} />}
      {!pos.data ? !pos.error && <Loading /> : (
        <div className="space-y-5 px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect label="Status" value={filter.status} onChange={(v) => setFilter({ ...filter, status: v })} options={STATUSES} />
            <FilterSelect label="Supplier" value={filter.vendor} onChange={(v) => setFilter({ ...filter, vendor: v })} options={[['all', 'All'], ...vendors]} />
            <span className="ml-auto text-[13px] text-ink-soft">{inrCompact(all.filter(isOpen).reduce((s, x) => s + x.total_paise, 0))} in open orders</span>
          </div>

          {waiting.length > 0 && (
            <Panel title="Waiting for you" right={<span>{plural(waiting.length, 'order')}</span>}>
              <ul className="divide-y divide-line">
                {waiting.map(({ a, po }) => po && (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 text-[13px]">
                      <p className="font-medium">{po.number} · {po.vendor_name} · <span className="num">{inr(po.total_paise)}</span></p>
                      <p className="text-ink-soft">{summary(po)} · raised by {name(a.requested_by, 'RaaS')}</p>
                      {why(po) && <p className="text-ink-soft">Why now: {why(po)}</p>}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" className={btn.ghost} disabled={busy} onClick={() => post(`/approvals/${a.id}/decide`, { status: 'rejected' })}>Send back</button>
                      <button type="button" className={btn.dark} disabled={busy} onClick={() => post(`/approvals/${a.id}/decide`, { status: 'approved' })}>Approve and send</button>
                    </div>
                  </li>
                ))}
              </ul>
              {!p && <div className="mt-3"><FormError message={error} /></div>}
            </Panel>
          )}

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
            <Panel title="Purchase orders" right={<span>{plural(rows.length, 'order')}</span>} flush>
              {rows.length ? (
                <DataTable head={['PO', 'Supplier', 'Items', '>Amount', 'Expected', 'Status']} minWidth={680}>
                  {rows.map((x) => {
                    const [label, tone] = poStatus(x);
                    return (
                      <tr key={x.id} onClick={() => setOpenId(x.id)} className={`cursor-pointer hover:bg-paper ${x.id === p?.id ? 'bg-paper' : ''}`}>
                        <td className={`${td} whitespace-nowrap`}><button type="button" className="text-left font-medium" onClick={() => setOpenId(x.id)}>{x.number}</button></td>
                        <td className={td}>{x.vendor_name}</td>
                        <td className={td}>{summary(x)}</td>
                        <td className={tdNum}>{inr(x.total_paise)}</td>
                        <td className={`${td} whitespace-nowrap ${late(x) ? 'text-danger' : ''}`}>{x.expected_on ? `${shortDate(x.expected_on)}${late(x) ? ', late' : ''}` : '–'}</td>
                        <td className={`${td} whitespace-nowrap`}><Chip tone={tone}>{label}</Chip></td>
                      </tr>
                    );
                  })}
                </DataTable>
              ) : <Empty icon={<ClipboardList className="size-5" />} title="No purchase orders here">{all.length ? 'Change the filters to see more.' : 'Order stock from a supplier with New purchase order.'}</Empty>}
            </Panel>

            {p && (
              <section aria-label="Purchase order" className="panel p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-semibold">{p.number}</h2>
                    <p className="text-xs text-ink-soft">{p.vendor_name}{p.ordered_on ? ` · ordered ${date(p.ordered_on)}` : ''}{p.expected_on ? ` · expected ${date(p.expected_on)}` : ''}</p>
                  </div>
                  <Chip tone={poStatus(p)[1]}>{poStatus(p)[0]}</Chip>
                </div>
                <ul className="mt-4 divide-y divide-line text-[13px]">
                  {p.lines.map((l) => (
                    <li key={l.id} className="flex justify-between gap-3 py-2">
                      <span>{itemName(l.item)} <span className="num text-ink-soft">× {n(l.qty)} @ {inr(l.rate_paise)}{Number(l.received_qty) > 0 ? ` · ${n(l.received_qty)} in` : ''}</span></span>
                      <span className="num">{inr(Math.round(Number(l.qty) * l.rate_paise))}</span>
                    </li>
                  ))}
                </ul>
                <dl className="num mt-2 space-y-1 border-t border-line pt-3 text-[13px]">
                  <div className="flex justify-between"><dt className="text-ink-soft">Before GST</dt><dd>{inr(p.subtotal_paise)}</dd></div>
                  <div className="flex justify-between"><dt className="text-ink-soft">GST, estimated</dt><dd>{inr(p.tax_paise)}</dd></div>
                  <div className="flex justify-between text-[15px] font-semibold"><dt>Total</dt><dd>{inr(p.total_paise)}</dd></div>
                </dl>
                <div className="mt-4"><FormError message={error} /></div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {p.status === 'draft' && !p.approval_id && <>
                    <button type="button" className={btn.dark} disabled={busy} onClick={() => send(p)} title="Orders of the approval amount and up wait for approval first">Send</button>
                    <button type="button" className={btn.danger} disabled={busy} onClick={remove}><Trash2 className="size-4" />Delete</button>
                  </>}
                  {p.status === 'draft' && p.approval_id && <p className="text-xs text-ink-soft">Waiting for approval before it goes to the supplier.</p>}
                  {(p.status === 'sent' || p.status === 'partial') && <button type="button" className={btn.dark} onClick={() => setModal('receive')}>Receive goods</button>}
                  {p.status === 'sent' && <button type="button" className={btn.ghost} disabled={busy} onClick={() => post(`/inventory/purchase-orders/${p.id}/cancel`)}>Cancel order</button>}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
      {modal === 'new' && <NewPO items={(items.data ?? []).filter((i) => i.track_stock && !i.archived_at)} onClose={() => setModal(undefined)}
        onDone={(id) => { setModal(undefined); setFilter({ status: 'all', vendor: 'all' }); setOpenId(id); reload(); }} />}
      {modal === 'receive' && p && <Receive po={p} items={items.data ?? []} onClose={() => setModal(undefined)} onDone={() => { setModal(undefined); reload(); }} />}
    </div>
  );
}

type Line = { item: string; qty: string; rate: string };

function NewPO({ items, onClose, onDone }: { items: Item[]; onClose: () => void; onDone: (id: string) => void }) {
  const vendors = useList<Contact>('/contacts?is_vendor=true&limit=500');
  const godowns = useList<Warehouse>('/inventory/warehouses?limit=500').data ?? [];
  const [f, setF] = useState({ vendor: '', warehouse: '', expected_on: '' });
  const [lines, setLines] = useState<Line[]>([{ item: '', qty: '', rate: '' }]);
  const { run, busy, error } = useRun();
  const made = useRef<string>(undefined); // the draft, once saved: a failed send is retried without a second order
  const setLine = (i: number, patch: Partial<Line>) => setLines(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((s, l) => s + Number(l.rate || 0) * Number(l.qty || 0), 0);
  const ready = f.vendor && lines.some((l) => l.item && Number(l.qty) > 0);

  const save = (andSend: boolean) => (e?: FormEvent) => {
    e?.preventDefault();
    run(async () => {
      const id = made.current ?? (made.current = (await api<PO>('/inventory/purchase-orders', { method: 'POST', body: {
        vendor: f.vendor, ...(f.warehouse ? { warehouse: f.warehouse } : {}), ...(f.expected_on ? { expected_on: f.expected_on } : {}),
        lines: lines.filter((l) => l.item && Number(l.qty) > 0).map((l) => ({ item: l.item, qty: l.qty, ...(l.rate ? { rate_paise: Math.round(Number(l.rate) * 100) } : {}) })),
      } })).id);
      if (andSend) await api(`/inventory/purchase-orders/${id}/send`, { method: 'POST' });
      onDone(id);
    });
  };

  return (
    <Modal title="New purchase order" onClose={onClose}>
      <form onSubmit={save(true)} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <Field label="Supplier">
            <select value={f.vendor} onChange={(e) => setF({ ...f, vendor: e.target.value })} className={inputCls} required>
              <option value="">Choose</option>
              {(vendors.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name || c.phone}</option>)}
            </select>
          </Field>
          <Field label="Godown">
            <select value={f.warehouse} onChange={(e) => setF({ ...f, warehouse: e.target.value })} className={inputCls}>
              <option value="">Default</option>
              {godowns.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </Field>
          <Field label="Expected"><input type="date" value={f.expected_on} min={today()} onChange={(e) => setF({ ...f, expected_on: e.target.value })} className={inputCls} /></Field>
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-[13px] font-medium">Items, at the buying price unless you change it</legend>
          {lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_80px_96px_32px] items-center gap-2">
              <select aria-label="Item" value={l.item} className={inputCls} onChange={(e) => {
                const it = items.find((x) => x.id === e.target.value);
                setLine(i, { item: e.target.value, rate: it ? String(it.purchase_price_paise / 100) : '' });
              }}>
                <option value="">Item</option>
                {items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
              </select>
              <input aria-label="Quantity" inputMode="decimal" placeholder="Qty" value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} className={inputCls} />
              <input aria-label="Rate, ₹" inputMode="decimal" placeholder="₹ each" value={l.rate} onChange={(e) => setLine(i, { rate: e.target.value })} className={inputCls} />
              <button type="button" aria-label="Remove line" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, k) => k !== i))}
                className="grid size-8 place-items-center rounded-lg text-ink-soft hover:bg-paper disabled:opacity-30"><Trash2 className="size-4" /></button>
            </div>
          ))}
          <button type="button" className="text-xs font-medium text-ink underline" onClick={() => setLines([...lines, { item: '', qty: '', rate: '' }])}>Add a line</button>
        </fieldset>
        <p className="text-right text-xs text-ink-soft">Before GST <span className="num ml-2 text-[17px] font-semibold text-ink">{inr(Math.round(total * 100))}</span></p>
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          <button type="button" className={btn.ghost} disabled={busy || !ready} onClick={() => save(false)()}>Save draft</button>
          <button type="submit" className={btn.primary} disabled={busy || !ready}>Save and send</button>
        </div>
      </form>
    </Modal>
  );
}

function Receive({ po, items, onClose, onDone }: { po: PO; items: Item[]; onClose: () => void; onDone: () => void }) {
  const open = po.lines.filter((l) => Number(l.received_qty) < Number(l.qty));
  const [got, setGot] = useState(() => Object.fromEntries(open.map((l) => [l.id, { qty: String(Number(l.qty) - Number(l.received_qty)), lot_no: '', serials: '' }])));
  const { run, busy, error } = useRun();
  const item = (id: string) => items.find((i) => i.id === id);
  const set = (id: string, k: 'qty' | 'lot_no' | 'serials', v: string) => setGot({ ...got, [id]: { ...got[id], [k]: v } });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api(`/inventory/purchase-orders/${po.id}/receive`, { method: 'POST', body: { lines: open.filter((l) => Number(got[l.id].qty) > 0).map((l) => ({
        line: l.id, qty: got[l.id].qty, ...(got[l.id].lot_no ? { lot_no: got[l.id].lot_no } : {}),
        ...(got[l.id].serials ? { serials: got[l.id].serials.split(/[\s,]+/).filter(Boolean) } : {}),
      })) } });
      onDone();
    });
  };
  return (
    <Modal title={`Receive goods, ${po.number}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-[13px] text-ink-soft">What arrived from {po.vendor_name}. It goes into stock at the order rate. Enter the supplier's bill in Accounts &gt; Invoices.</p>
        {open.map((l) => {
          const it = item(l.item);
          const left = Number(l.qty) - Number(l.received_qty);
          return (
            <div key={l.id} className="grid gap-2 sm:grid-cols-[1fr_120px] sm:items-end">
              <p className="text-[13px] font-medium">{it?.name ?? 'Item'} <span className="block text-xs font-normal text-ink-soft">{n(String(left))} {it?.unit} still to come</span></p>
              <Field label="Received"><input inputMode="decimal" value={got[l.id].qty} onChange={(e) => set(l.id, 'qty', e.target.value)} className={inputCls} /></Field>
              {it?.tracking === 'batch' && <Field label="Batch"><input value={got[l.id].lot_no} onChange={(e) => set(l.id, 'lot_no', e.target.value)} className={inputCls} required /></Field>}
              {it?.tracking === 'serial' && <Field label="Serial numbers, comma separated"><input value={got[l.id].serials} onChange={(e) => set(l.id, 'serials', e.target.value)} className={inputCls} required /></Field>}
            </div>
          );
        })}
        <FormError message={error} />
        <div className="flex justify-end"><button type="submit" className={btn.primary} disabled={busy}>Add to stock</button></div>
      </form>
    </Modal>
  );
}
