import { Boxes, Download, Package, Plus } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { type Item, api, useApi, useList } from '../../api';
import { inr, inrCompact } from '../../format';
import { Card, Cards, Chip, DataTable, FilterSelect, FormError, Panel, downloadCsv, plural, td, tdNum, useRun } from '../../kit';
import { Empty, ErrorNote, Field, Loading, Modal, PageHeader, SegmentedTabs, btn, inputCls } from '../../ui';

export type StockRow = {
  id: string; item: string; item_name: string; sku: string; unit: string; category: string; warehouse: string; warehouse_name: string;
  on_hand: string; reserved: string; reorder_level: string | null; reorder_qty: string | null; avg_cost_paise: number; value_paise: number; sold_30d: string;
};
type Warehouse = { id: string; name: string; is_default: boolean };

const qty = (s: string | number) => Number(s).toLocaleString('en-IN', { maximumFractionDigits: 3 });
const perDay = (r: StockRow) => Number(r.sold_30d) / 30;

export function stockState(r: StockRow): ['out' | 'low' | 'ok', string, 'bad' | 'warn' | 'good'] {
  const have = Number(r.on_hand);
  if (have <= 0) return ['out', 'Out of stock', 'bad'];
  if (r.reorder_level === null || have > Number(r.reorder_level)) return ['ok', 'In stock', 'good'];
  const days = perDay(r) ? Math.floor(have / perDay(r)) : null;
  return ['low', days === null ? 'Low' : `Low · ${plural(days, 'day')} left`, 'warn'];
}

const STATUSES: [string, string][] = [['all', 'All'], ['low', 'Low'], ['out', 'Out of stock'], ['ok', 'In stock']];

export default function Stock() {
  const stock = useApi<StockRow[]>('/inventory/stock');
  const warehouses = useList<Warehouse>('/inventory/warehouses?limit=500');
  const items = useList<Item>('/items?limit=500');
  const [filter, setFilter] = useState({ warehouse: 'all', category: 'all', status: 'all' });
  const [modal, setModal] = useState<'move' | 'item' | StockRow>();
  const done = () => { setModal(undefined); stock.reload(); items.reload(); };

  const all = stock.data ?? [];
  const rows = all.filter((r) => (filter.warehouse === 'all' || r.warehouse === filter.warehouse)
    && (filter.category === 'all' || r.category === filter.category)
    && (filter.status === 'all' || stockState(r)[0] === filter.status));
  const low = all.filter((r) => stockState(r)[0] === 'low');
  const out = all.filter((r) => stockState(r)[0] === 'out');
  const godowns = warehouses.data ?? [];
  const categories = [...new Set(all.map((r) => r.category).filter(Boolean))].sort();
  const exportCsv = () => downloadCsv('stock', [
    ['Item', 'SKU', 'Godown', 'In stock', 'Unit', 'Reorder at', 'Average cost', 'Value', 'Sold in 30 days'],
    ...rows.map((r) => [r.item_name, r.sku, r.warehouse_name, r.on_hand, r.unit, r.reorder_level, r.avg_cost_paise / 100, r.value_paise / 100, r.sold_30d]),
  ]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Stock" breadcrumb="Inventory" sub="Live stock across godowns. You get an alert when an item reaches its reorder level.">
        <button type="button" className={btn.ghost} onClick={() => setModal('move')}><Boxes className="size-4" />Stock in / out</button>
        <button type="button" className={btn.primary} onClick={() => setModal('item')}><Plus className="size-4" />Add item</button>
      </PageHeader>
      {stock.error && <ErrorNote message={stock.error} />}
      {!stock.data ? !stock.error && <Loading /> : (
        <div className="space-y-5 px-6 lg:px-8">
          <Cards>
            <Card label="Items" value={new Set(all.map((r) => r.item)).size}><span>{plural(godowns.length, 'godown')}</span></Card>
            <Card label="Stock value" value={inrCompact(all.reduce((n, r) => n + r.value_paise, 0))}><span>at average cost</span></Card>
            <Card label="Low stock" value={low.length}>{low.length > 0 ? <Chip tone="warn">reorder</Chip> : <span>nothing at its reorder level</span>}</Card>
            <Card label="Out of stock" value={out.length}>{out.length > 0 ? <Chip tone="bad">{out[0].item_name}{out.length > 1 ? ` +${out.length - 1}` : ''}</Chip> : <span>everything in stock</span>}</Card>
          </Cards>

          <div className="flex flex-wrap gap-2">
            <FilterSelect label="Godown" value={filter.warehouse} onChange={(v) => setFilter({ ...filter, warehouse: v })} options={[['all', 'All'], ...godowns.map((w): [string, string] => [w.id, w.name])]} />
            <FilterSelect label="Category" value={filter.category} onChange={(v) => setFilter({ ...filter, category: v })} options={[['all', 'All'], ...categories.map((c): [string, string] => [c, c])]} />
            <FilterSelect label="Status" value={filter.status} onChange={(v) => setFilter({ ...filter, status: v })} options={STATUSES} />
          </div>

          <Panel title="Stock" right={<button type="button" className={btn.ghost} onClick={exportCsv}><Download className="size-4" />Export</button>} flush>
            {rows.length ? (
              <DataTable head={['Item', 'SKU', 'Godown', '>In stock', 'Reorder at', '>Sells / day', 'Status']} minWidth={860}>
                {rows.map((r) => {
                  const [, label, tone] = stockState(r);
                  return (
                    <tr key={r.id}>
                      <td className={td}><span className="font-medium">{r.item_name}</span>{r.category && <span className="block text-xs text-ink-soft">{r.category}</span>}</td>
                      <td className={`${td} whitespace-nowrap text-ink-soft`}>{r.sku || '–'}</td>
                      <td className={td}>{r.warehouse_name}</td>
                      <td className={`${tdNum} whitespace-nowrap`}>{qty(r.on_hand)} <span className="text-ink-soft">{r.unit}</span></td>
                      <td className={td}>
                        <button type="button" className="text-left underline decoration-line underline-offset-2 hover:decoration-ink" onClick={() => setModal(r)}
                          aria-label={`Reorder level for ${r.item_name}`}>{r.reorder_level === null ? 'Set level' : qty(r.reorder_level)}</button>
                      </td>
                      <td className={tdNum}>{perDay(r) ? qty(perDay(r).toFixed(1)) : '–'}</td>
                      <td className={td}><Chip tone={tone}>{label}</Chip></td>
                    </tr>
                  );
                })}
              </DataTable>
            ) : <Empty icon={<Package className="size-5" />} title={all.length ? 'Nothing matches' : 'No stock yet'}>{all.length ? 'Change the filters to see more.' : 'Add an item with its opening stock.'}</Empty>}
          </Panel>
        </div>
      )}
      {modal === 'move' && <StockInOut items={(items.data ?? []).filter((i) => i.track_stock && !i.archived_at)} godowns={godowns} onClose={() => setModal(undefined)} onDone={done} />}
      {modal === 'item' && <AddItem godowns={godowns} onClose={() => setModal(undefined)} onDone={done} />}
      {typeof modal === 'object' && <ReorderLevel row={modal} onClose={() => setModal(undefined)} onDone={done} />}
    </div>
  );
}

const defaultGodown = (godowns: Warehouse[]) => (godowns.find((w) => w.is_default) ?? godowns[0])?.id ?? '';
const paise = (rupees: string) => Math.round(Number(rupees) * 100);

function StockInOut({ items, godowns, onClose, onDone }: { items: Item[]; godowns: Warehouse[]; onClose: () => void; onDone: () => void }) {
  const [dir, setDir] = useState<'In' | 'Out'>('In');
  const [f, setF] = useState({ item: '', warehouse: defaultGodown(godowns), qty: '', cost: '', lot_no: '', serial_no: '' });
  const { run, busy, error } = useRun();
  const item = items.find((i) => i.id === f.item);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api('/inventory/moves', { method: 'POST', body: {
        item: f.item, warehouse: f.warehouse, kind: 'adjustment', qty: dir === 'In' ? f.qty : `-${f.qty}`,
        ...(dir === 'In' && f.cost ? { unit_cost_paise: paise(f.cost) } : {}),
        ...(f.lot_no ? { lot_no: f.lot_no } : {}), ...(f.serial_no ? { serial_no: f.serial_no } : {}),
      } });
      onDone();
    });
  };
  return (
    <Modal title="Stock in / out" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <SegmentedTabs options={['In', 'Out'] as const} value={dir} onChange={setDir} />
        <p className="text-xs text-ink-soft">{dir === 'In' ? 'Found extra, or a correction after a count.' : 'Damaged, lost, used in the shop, or a correction after a count.'} Supplier deliveries go through purchase orders, sales through orders.</p>
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <Field label="Item">
            <select value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })} className={inputCls} required>
              <option value="">Choose</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </Field>
          <Field label="Godown">
            <select value={f.warehouse} onChange={(e) => setF({ ...f, warehouse: e.target.value })} className={inputCls} required>
              {godowns.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </Field>
          <Field label={`Quantity${item?.unit ? ` (${item.unit})` : ''}`}>
            <input inputMode="decimal" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} className={inputCls} required pattern="\d+(\.\d{1,3})?" />
          </Field>
          {dir === 'In' && <Field label="Cost each, ₹"><input inputMode="decimal" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} className={inputCls} placeholder="average cost" /></Field>}
          {item?.tracking === 'batch' && <Field label="Batch"><input value={f.lot_no} onChange={(e) => setF({ ...f, lot_no: e.target.value })} className={inputCls} required /></Field>}
          {item?.tracking === 'serial' && <Field label="Serial number"><input value={f.serial_no} onChange={(e) => setF({ ...f, serial_no: e.target.value })} className={inputCls} required /></Field>}
        </div>
        <FormError message={error} />
        <div className="flex justify-end"><button type="submit" className={btn.primary} disabled={busy}>Save</button></div>
      </form>
    </Modal>
  );
}

function AddItem({ godowns, onClose, onDone }: { godowns: Warehouse[]; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: '', sku: '', unit: '', category: '', hsn_sac: '', gst: '18', sale: '', buy: '', opening: '', warehouse: defaultGodown(godowns), reorder: '' });
  const { run, busy, error } = useRun();
  const made = useRef<{ item?: string; opening?: boolean }>({}); // a retry after a failed step does not make a second item or opening
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const m = made.current;
      m.item ??= (await api<Item>('/items', { method: 'POST', body: {
        kind: 'goods', name: f.name, sku: f.sku, unit: f.unit, category: f.category, hsn_sac: f.hsn_sac, gst_rate_bp: Math.round(Number(f.gst) * 100),
        sale_price_paise: paise(f.sale), purchase_price_paise: paise(f.buy), track_stock: true,
      } })).id;
      if (Number(f.opening) > 0 && !m.opening) {
        await api('/inventory/moves', { method: 'POST', body: { item: m.item, warehouse: f.warehouse, kind: 'opening', qty: f.opening, unit_cost_paise: paise(f.buy) } });
        m.opening = true;
      }
      if (f.reorder) await saveLevel(m.item, f.warehouse, f.reorder, '');
      onDone();
    });
  };
  return (
    <Modal title="Add item" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><input value={f.name} onChange={set('name')} className={inputCls} required /></Field>
          <Field label="SKU"><input value={f.sku} onChange={set('sku')} className={inputCls} /></Field>
          <Field label="Unit"><input value={f.unit} onChange={set('unit')} className={inputCls} placeholder="bag, piece, kg" /></Field>
          <Field label="Category"><input value={f.category} onChange={set('category')} className={inputCls} /></Field>
          <Field label="HSN code"><input value={f.hsn_sac} onChange={set('hsn_sac')} className={inputCls} inputMode="numeric" pattern="\d{4,8}" /></Field>
          <Field label="GST %">
            <select value={f.gst} onChange={set('gst')} className={inputCls}>{['0', '5', '12', '18', '28'].map((g) => <option key={g}>{g}</option>)}</select>
          </Field>
          <Field label="Selling price, ₹"><input inputMode="decimal" value={f.sale} onChange={set('sale')} className={inputCls} /></Field>
          <Field label="Buying price, ₹"><input inputMode="decimal" value={f.buy} onChange={set('buy')} className={inputCls} /></Field>
          <Field label="Opening stock"><input inputMode="decimal" value={f.opening} onChange={set('opening')} className={inputCls} /></Field>
          <Field label="Godown">
            <select value={f.warehouse} onChange={set('warehouse')} className={inputCls}>{godowns.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
          </Field>
          <Field label="Reorder at"><input inputMode="decimal" value={f.reorder} onChange={set('reorder')} className={inputCls} placeholder="alert at this quantity" /></Field>
        </div>
        <FormError message={error} />
        <div className="flex justify-end"><button type="submit" className={btn.primary} disabled={busy}>Add item</button></div>
      </form>
    </Modal>
  );
}

/** The item and godown's setting: every stock move makes one, an item with no stock yet may have none. */
async function saveLevel(item: string, warehouse: string, level: string, reorderQty: string) {
  const body = { reorder_level: level || null, reorder_qty: reorderQty || null };
  const [s] = (await api<{ results: { id: string }[] }>(`/inventory/item-settings?item=${item}&warehouse=${warehouse}`)).results;
  await (s ? api(`/inventory/item-settings/${s.id}`, { method: 'PATCH', body })
    : api('/inventory/item-settings', { method: 'POST', body: { item, warehouse, ...body } }));
}

function ReorderLevel({ row, onClose, onDone }: { row: StockRow; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ level: row.reorder_level ? String(Number(row.reorder_level)) : '', qty: row.reorder_qty ? String(Number(row.reorder_qty)) : '' });
  const { run, busy, error } = useRun();
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { await saveLevel(row.item, row.warehouse, f.level, f.qty); onDone(); }); };
  return (
    <Modal title={`Reorder level, ${row.item_name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-[13px] text-ink-soft">{row.warehouse_name}: {qty(row.on_hand)} {row.unit} in stock, average cost {inr(row.avg_cost_paise)}. Leave the level empty for no alert.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={`Alert at (${row.unit || 'qty'})`}><input inputMode="decimal" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })} className={inputCls} /></Field>
          <Field label="Usual order quantity"><input inputMode="decimal" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} className={inputCls} /></Field>
        </div>
        <FormError message={error} />
        <div className="flex justify-end"><button type="submit" className={btn.primary} disabled={busy}>Save</button></div>
      </form>
    </Modal>
  );
}
