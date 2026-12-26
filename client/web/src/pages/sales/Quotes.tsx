import { FileText, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { type Deal, type Item, type Order, type Quote, api, useList } from '../../api';
import { date, inr, shortDate } from '../../format';
import { Card, Cards, Chip, DataTable, FormError, Panel, iso, pct, plural, td, tdNum, today, useRun } from '../../kit';
import { Empty, ErrorNote, Field, Loading, Modal, PageHeader, SegmentedTabs, btn, inputCls } from '../../ui';

const TABS = ['All', 'Draft', 'Sent', 'Accepted', 'Declined', 'Expired'] as const;
const TONE = { draft: 'plain', sent: 'warn', accepted: 'good', declined: 'bad', expired: 'plain' } as const;
type Approval = { id: string; ref_id: string | null; status: string };

export default function Quotes() {
  const quotes = useList<Quote>('/crm/quotes?limit=500');
  const items = useList<Item>('/items?limit=500');
  const orders = useList<Order>('/sales/orders?ref_type=crm.quote&limit=500');
  const approvals = useList<Approval>('/approvals?ref_type=crm.quote&status=pending&limit=500');
  const [tab, setTab] = useState<(typeof TABS)[number]>('All');
  const [openId, setOpenId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState<string>();
  const reload = () => Promise.all([quotes.reload(), orders.reload(), approvals.reload()]);
  const { run, busy, error } = useRun(reload);

  const all = quotes.data ?? [];
  const rows = all.filter((q) => tab === 'All' || q.status === tab.toLowerCase());
  const q = all.find((x) => x.id === openId) ?? rows[0];
  const waiting = (id: string) => approvals.data?.some((a) => a.ref_id === id);
  const orderOf = (id: string) => orders.data?.find((o) => o.ref_id === id);
  const sum = (s: Quote['status']) => all.filter((x) => x.status === s).reduce((n, x) => n + x.total_paise, 0);
  const count = (s: Quote['status']) => all.filter((x) => x.status === s).length;
  const decided = count('accepted') + count('declined') + count('expired');
  const itemName = (id: string | null) => items.data?.find((i) => i.id === id)?.name;

  const act = (verb: 'send' | 'accept' | 'decline') => run(async () => {
    const r = await api<{ status: string }>(`/crm/quotes/${q.id}/${verb}`, { method: 'POST' });
    setNote(r.status === 'awaiting_approval' ? `${q.number} needs approval before it goes out: the discount is above your limit.` : undefined);
  });
  const remove = () => run(() => api(`/crm/quotes/${q.id}`, { method: 'DELETE' }));
  /** The accepted quote becomes a confirmed sales order: same lines, same prices. */
  const makeOrder = () => run(async () => {
    const o = await api<Order>('/sales/orders', { method: 'POST', body: {
      contact: q.contact, channel: 'phone', ref_type: 'crm.quote', ref_id: q.id, notes: `From quote ${q.number}`,
      lines: q.lines.filter((l) => l.item).map((l) => ({ item: l.item, qty: l.qty, rate_paise: l.rate_paise, discount_paise: l.discount_paise, gst_rate_bp: l.gst_rate_bp })),
    } });
    await api(`/sales/orders/${o.id}/confirm`, { method: 'POST' });
    setNote(`Order ${o.number} made from ${q.number}.`);
  });

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Quotes" breadcrumb="Sales" sub="Prices you sent, what was accepted, and what is still waiting.">
        <button type="button" className={btn.primary} onClick={() => setAdding(true)}><Plus className="size-4" />New quote</button>
      </PageHeader>
      {quotes.error && <ErrorNote message={quotes.error} />}
      {!quotes.data ? !quotes.error && <Loading /> : (
        <div className="space-y-5 px-6 lg:px-8">
          <Cards>
            <Card label="Waiting for a reply" value={inr(sum('sent'))}><span>{plural(count('sent'), 'quote')} sent</span></Card>
            <Card label="Accepted" value={inr(sum('accepted'))}>
              {decided ? <Chip tone="good">{pct(count('accepted'), decided)}% accepted</Chip> : null}<span>{plural(count('accepted'), 'quote')}</span>
            </Card>
            <Card label="Drafts" value={count('draft')}><span>not sent yet</span></Card>
            <Card label="Need approval" value={approvals.data?.length ?? 0}><span>discount above the limit</span></Card>
          </Cards>
          {note && <p role="status" className="rounded-[10px] border border-line bg-paper px-4 py-2.5 text-[13px]">{note}</p>}

          <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
            <Panel title={<SegmentedTabs options={TABS} value={tab} onChange={setTab} />} flush>
              {rows.length ? (
                <DataTable head={['Quote', 'Client', '>Amount', 'Issued', 'Valid till', 'Status']} minWidth={620}>
                  {rows.map((x) => (
                    <tr key={x.id} onClick={() => setOpenId(x.id)} className={`cursor-pointer hover:bg-paper ${x.id === q?.id ? 'bg-paper' : ''}`}>
                      <td className={`${td} font-medium`}><button type="button" className="text-left" onClick={() => setOpenId(x.id)}>{x.number}</button></td>
                      <td className={td}>{x.contact_name}</td>
                      <td className={tdNum}>{inr(x.total_paise)}</td>
                      <td className={td}>{x.issued_on ? shortDate(x.issued_on) : '–'}</td>
                      <td className={td}>{x.valid_until ? shortDate(x.valid_until) : '–'}</td>
                      <td className={td}><span className="inline-flex gap-1"><Chip tone={TONE[x.status]}>{x.status}</Chip>{waiting(x.id) && <Chip tone="dark">approval</Chip>}</span></td>
                    </tr>
                  ))}
                </DataTable>
              ) : <Empty icon={<FileText className="size-5" />} title={tab === 'All' ? 'No quotes yet' : `No ${tab.toLowerCase()} quotes`}>Make one from a lead with New quote.</Empty>}
            </Panel>

            {q && (
              <section aria-label="Quote preview" className="panel p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-semibold">{q.number}</h2>
                    <p className="text-xs text-ink-soft">{q.contact_name}{q.issued_on && ` · issued ${date(q.issued_on)}`}{q.valid_until && ` · valid till ${date(q.valid_until)}`}</p>
                  </div>
                  <Chip tone={TONE[q.status]}>{q.status}</Chip>
                </div>
                <table className="mt-4 w-full text-[13px]">
                  <thead className="text-xs text-ink-soft"><tr><th className="py-1.5 text-left font-medium">Item</th><th className="text-right font-medium">Qty</th><th className="text-right font-medium">Rate</th><th className="text-right font-medium">Amount</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {q.lines.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2">{l.description || itemName(l.item)}</td>
                        <td className="num text-right">{Number(l.qty)} {l.unit}</td>
                        <td className="num text-right">{inr(l.rate_paise)}</td>
                        <td className="num text-right">{inr(l.taxable_paise)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <dl className="num mt-3 space-y-1 border-t border-line pt-3 text-[13px]">
                  <div className="flex justify-between"><dt className="text-ink-soft">Subtotal</dt><dd>{inr(q.subtotal_paise)}</dd></div>
                  {q.discount_paise > 0 && <div className="flex justify-between"><dt className="text-ink-soft">Discount</dt><dd>−{inr(q.discount_paise)}</dd></div>}
                  <div className="flex justify-between"><dt className="text-ink-soft">GST</dt><dd>{inr(q.tax_paise)}</dd></div>
                  <div className="flex justify-between text-[15px] font-semibold"><dt>Total</dt><dd>{inr(q.total_paise)}</dd></div>
                </dl>
                <div className="mt-4"><FormError message={error} /></div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {q.status === 'draft' && !waiting(q.id) && <button type="button" className={btn.dark} disabled={busy} onClick={() => act('send')}>Send</button>}
                  {q.status === 'draft' && <button type="button" className={btn.danger} disabled={busy} onClick={remove}><Trash2 className="size-4" />Delete</button>}
                  {q.status === 'sent' && <>
                    <button type="button" className={btn.dark} disabled={busy} onClick={() => act('accept')}>Mark accepted</button>
                    <button type="button" className={btn.ghost} disabled={busy} onClick={() => act('decline')}>Mark declined</button>
                  </>}
                  {q.status === 'accepted' && (orderOf(q.id)
                    ? <a href="#/orders" className={btn.ghost}>Order {orderOf(q.id)!.number}</a>
                    : <button type="button" className={btn.dark} disabled={busy || !q.lines.some((l) => l.item)} onClick={makeOrder}>Make order</button>)}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
      {adding && <NewQuote items={items.data ?? []} onClose={() => setAdding(false)} onDone={(id) => { setAdding(false); setTab('All'); setOpenId(id); reload(); }} />}
    </div>
  );
}

type Line = { item: string; qty: string; rupees: string; off: string };
const blank: Line = { item: '', qty: '1', rupees: '', off: '' };

function NewQuote({ items, onClose, onDone }: { items: Item[]; onClose: () => void; onDone: (id: string) => void }) {
  const deals = useList<Deal & { stage_kind?: string }>('/crm/deals?limit=500');
  const open = (deals.data ?? []).filter((d) => d.stage_kind !== 'won' && d.stage_kind !== 'lost');
  const [deal, setDeal] = useState('');
  const [days, setDays] = useState('7');
  const [lines, setLines] = useState<Line[]>([{ ...blank }]);
  const { run, busy, error } = useRun();
  const setLine = (n: number, k: keyof Line, v: string) => setLines(lines.map((l, i) => (i === n ? { ...l, [k]: v } : l)));
  const sell = items.filter((i) => !i.archived_at);
  const price = (l: Line) => (l.rupees ? Number(l.rupees) * 100 : sell.find((i) => i.id === l.item)?.sale_price_paise ?? 0);
  const total = lines.reduce((n, l) => n + price(l) * Number(l.qty || 0) - Number(l.off || 0) * 100, 0);

  const save = (send: boolean) => (e?: FormEvent) => {
    e?.preventDefault();
    run(async () => {
      const valid = new Date(); valid.setDate(valid.getDate() + Number(days || 0));
      const q = await api<Quote>('/crm/quotes', { method: 'POST', body: {
        deal, issued_on: today(), valid_until: iso(valid),
        lines: lines.filter((l) => l.item).map((l) => ({
          item: l.item, qty: l.qty, ...(l.rupees && { rate_paise: Math.round(Number(l.rupees) * 100) }), discount_paise: Math.round(Number(l.off || 0) * 100),
        })),
      } });
      if (send) await api(`/crm/quotes/${q.id}/send`, { method: 'POST' });
      onDone(q.id);
    });
  };

  return (
    <Modal title="New quote" onClose={onClose}>
      <form onSubmit={save(false)} className="space-y-4">
        <Field label="For which lead">
          <select required value={deal} onChange={(e) => setDeal(e.target.value)} className={inputCls}>
            <option value="">Choose a lead</option>
            {open.map((d) => <option key={d.id} value={d.id}>{d.contact_name}: {d.title}</option>)}
          </select>
        </Field>
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-[13px] font-medium">Items</legend>
          {lines.map((l, n) => (
            <div key={n} className="grid grid-cols-[1fr_64px_88px_72px_32px] items-center gap-2">
              <select aria-label="Item" value={l.item} onChange={(e) => setLine(n, 'item', e.target.value)} className={inputCls}>
                <option value="">Item</option>
                {sell.map((i) => <option key={i.id} value={i.id}>{i.name} ({inr(i.sale_price_paise)}/{i.unit})</option>)}
              </select>
              <input aria-label="Quantity" inputMode="decimal" value={l.qty} onChange={(e) => setLine(n, 'qty', e.target.value)} className={inputCls} />
              <input aria-label="Rate in rupees" inputMode="decimal" placeholder="Rate ₹" value={l.rupees} onChange={(e) => setLine(n, 'rupees', e.target.value)} className={inputCls} />
              <input aria-label="Discount in rupees" inputMode="decimal" placeholder="Off ₹" value={l.off} onChange={(e) => setLine(n, 'off', e.target.value)} className={inputCls} />
              <button type="button" aria-label="Remove line" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, i) => i !== n))}
                className="grid size-8 place-items-center rounded-lg text-ink-soft hover:bg-paper disabled:opacity-30"><Trash2 className="size-4" /></button>
            </div>
          ))}
          <button type="button" className="text-xs font-medium text-ink underline" onClick={() => setLines([...lines, { ...blank }])}>Add a line</button>
        </fieldset>
        <div className="flex items-end justify-between gap-4">
          <Field label="Valid for (days)"><input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} className={`${inputCls} max-w-24`} /></Field>
          <p className="text-right text-xs text-ink-soft">Before GST<br /><span className="num text-[17px] font-semibold text-ink">{inr(total)}</span></p>
        </div>
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          <button type="submit" className={btn.ghost} disabled={busy || !deal}>Save draft</button>
          <button type="button" className={btn.primary} disabled={busy || !deal || !lines.some((l) => l.item)} onClick={() => save(true)()}>Save and send</button>
        </div>
      </form>
    </Modal>
  );
}
