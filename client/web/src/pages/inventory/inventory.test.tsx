/** Inventory screens against a fake API: what they show and what each button sends. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openTenant } from '../../api';
import PurchaseOrders from './PurchaseOrders';
import Stock from './Stock';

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
  openTenant({ id: 't1', name: 'Demo Traders', city: 'Bengaluru', role: 'owner', display_name: 'Arvind' }, 'u1');
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = url.replace(/^.*\/api/, '');
    const method = init?.method ?? 'GET';
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const key = Object.keys(routes).sort((a, b) => b.length - a.length).find((k) => path.split('?')[0].endsWith(k));
    return json(key ? routes[key] : { results: [] });
  });
});

const row = (o: object) => ({
  id: 'r1', item: 'i1', item_name: 'OPC cement', sku: 'CEMENT', unit: 'bag', category: 'Building material', warehouse: 'w1', warehouse_name: 'Whitefield godown',
  on_hand: '570.000', reserved: '0', reorder_level: '200.000', reorder_qty: '400.000', avg_cost_paise: 36500, value_paise: 20805000, sold_30d: '10.000', ...o,
});
const stock = [
  row({}),
  row({ id: 'r2', item: 'i2', item_name: 'Marine plywood', sku: 'PLY18', unit: 'sheet', on_hand: '18.000', reorder_level: '40.000', reorder_qty: '80.000', sold_30d: '40.000' }),
  row({ id: 'r3', item: 'i3', item_name: 'Glass jar set', sku: 'JAR', unit: 'set', on_hand: '0', reorder_level: null, reorder_qty: null, value_paise: 0, sold_30d: '0' }),
];
const item = (id: string, name: string, unit: string) => ({ id, kind: 'goods', name, sku: '', hsn_sac: '', unit, gst_rate_bp: 1800, sale_price_paise: 42000,
  purchase_price_paise: 36500, track_stock: true, tracking: 'none', category: '', archived_at: null });
const base = {
  '/inventory/stock': stock, '/inventory/warehouses': { results: [{ id: 'w1', name: 'Whitefield godown', is_default: true }] },
  '/items': { results: [item('i1', 'OPC cement', 'bag'), item('i2', 'Marine plywood', 'sheet'), item('i4', 'TMT bar 8 mm', 'tonne'), item('i5', 'M-sand', 'bag')] },
};

it('stock: levels, low and out, a stock-out and a reorder level', async () => {
  Object.assign(routes, base, { '/inventory/item-settings': { results: [{ id: 's2' }] } });
  render(<Stock />);
  expect(await screen.findByText('Low · 13 days left')).toBeInTheDocument(); // 18 left, 40 sold in 30 days
  expect(within(screen.getByRole('row', { name: /Glass jar set/ })).getByText('Out of stock')).toBeInTheDocument();
  expect(screen.getAllByText('Glass jar set').length).toBe(2); // the row and the out-of-stock card
  expect(screen.getByText('reorder')).toBeInTheDocument();
  expect(within(screen.getByRole('row', { name: /OPC cement/ })).getByText('In stock')).toBeInTheDocument();
  await screen.findByText('1 godown');

  fireEvent.click(screen.getByRole('button', { name: 'Stock in / out' }));
  let dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Out' }));
  fireEvent.change(within(dialog).getByLabelText('Item'), { target: { value: 'i1' } });
  fireEvent.change(within(dialog).getByLabelText('Quantity (bag)'), { target: { value: '5' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('POST', '/inventory/moves')).toEqual([{ item: 'i1', warehouse: 'w1', kind: 'adjustment', qty: '-5' }]));

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'Reorder level for Marine plywood' }));
  dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Alert at (sheet)'), { target: { value: '50' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('PATCH', '/inventory/item-settings/s2')).toEqual([{ reorder_level: '50', reorder_qty: '80' }]));
});

const po = (o: object) => ({
  id: 'p1', number: 'PO/26-27/0004', vendor: 'v1', vendor_name: 'Sri Balaji Steel', status: 'draft', ordered_on: '2026-12-26', expected_on: '2099-01-01',
  warehouse: 'w1', subtotal_paise: 28000000, tax_paise: 5040000, total_paise: 33040000, approval_id: 'a1',
  lines: [{ id: 'l1', item: 'i4', qty: '5.000', rate_paise: 5600000, gst_rate_bp: 1800, received_qty: '0.000' }], ...o,
});

it('purchase orders: approve and send, receive part, cancel', async () => {
  Object.assign(routes, base, {
    '/inventory/stock': [row({ item: 'i4', item_name: 'TMT bar 8 mm', unit: 'tonne', on_hand: '3.500', reorder_level: '5.000' })],
    '/inventory/purchase-orders': { results: [
      po({}),
      po({ id: 'p2', number: 'PO/26-27/0002', vendor: 'v2', vendor_name: 'Deccan Cement Depot', status: 'partial', approval_id: null, expected_on: '2020-01-01',
        lines: [{ id: 'l2', item: 'i5', qty: '600.000', rate_paise: 3800, gst_rate_bp: 500, received_qty: '400.000' }] }),
      po({ id: 'p3', number: 'PO/26-27/0003', vendor: 'v2', vendor_name: 'Deccan Cement Depot', status: 'sent', approval_id: null }),
    ] },
    '/approvals': { results: [{ id: 'a1', ref_id: 'p1', requested_by: 'u2', status: 'pending' }] },
    '/members': { results: [{ id: 'm2', user_id: 'u2', display_name: 'Divya Menon', email: '', role: 'member', status: 'active' }] },
  });
  render(<PurchaseOrders />);
  const waiting = within((await screen.findByText('Waiting for you')).closest('section')!);
  expect(await waiting.findByText(/raised by Divya Menon/)).toBeInTheDocument();
  expect(waiting.getByText('Why now: TMT bar 8 mm: 3.5 tonne left, reorder at 5')).toBeInTheDocument();
  expect(screen.getByText('400 of 600 in')).toBeInTheDocument();
  expect(screen.getByText(/, late/)).toBeInTheDocument();
  fireEvent.click(waiting.getByRole('button', { name: 'Approve and send' }));
  await waitFor(() => expect(sent('POST', '/approvals/a1/decide')).toEqual([{ status: 'approved' }]));

  fireEvent.click(screen.getByRole('button', { name: 'PO/26-27/0002' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Receive goods' }));
  const dialog = screen.getByRole('dialog');
  const got = within(dialog).getByLabelText('Received');
  expect(got).toHaveValue('200');
  fireEvent.change(got, { target: { value: '150' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add to stock' }));
  await waitFor(() => expect(sent('POST', '/inventory/purchase-orders/p2/receive')).toEqual([{ lines: [{ line: 'l2', qty: '150' }] }]));

  fireEvent.click(screen.getByRole('button', { name: 'PO/26-27/0003' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
  await waitFor(() => expect(sent('POST', '/inventory/purchase-orders/p3/cancel')).toHaveLength(1));
});
