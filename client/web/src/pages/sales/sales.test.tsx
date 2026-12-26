/** Sales screens against a fake API: what they show and what each button sends. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openTenant } from '../../api';
import Leads from './Leads';
import Overview from './Overview';
import Quotes from './Quotes';
import Targets from './Targets';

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
    const v = key ? routes[key] : { results: [] };
    return json(typeof v === 'function' ? v(method, path) : v);
  });
});

const members = { results: [
  { id: 'm1', user_id: 'u1', display_name: 'Arvind Rao', email: '', role: 'owner', status: 'active' },
  { id: 'm2', user_id: 'u2', display_name: 'Divya Menon', email: '', role: 'member', status: 'active' },
] };
const month = new Date().toISOString().slice(0, 7);
const closed = (won: number, paise: number) => ({ won, won_paise: paise, lost: 1, win_rate: 50, days_to_close: 4 });
const summary = {
  from: `${month}-01`, to: `${month}-20`, previous: { from: '2026-11-01', to: '2026-11-20' }, leads: { total: 5, previous: 2 },
  closed: closed(1, 30000000), closed_before: { ...closed(0, 0), win_rate: 40, days_to_close: 6 },
  open: { count: 2, value_paise: 9000000, due_this_month_paise: 5000000 }, quotes_sent: 1,
  by_owner: [{ owner_user_id: 'u1', leads: 3, quotes: 1, won: 1, won_paise: 30000000 }, { owner_user_id: null, leads: 2, quotes: 0, won: 0, won_paise: 0 }],
  by_source: [{ channel: 'whatsapp', leads: 5, won: 1, won_paise: 30000000, last_lead_at: null }],
  closing_soon: [{ id: 'd1', title: 'Tiles, 1,200 sq ft', contact_name: 'Meena', stage: 'qualified', stage_name: 'Qualified', value_paise: 5000000, expected_close_on: `${month}-28`, owner_user_id: 'u2' }],
  lost_reasons: [{ reason: 'Price too high', count: 1 }],
};
const hr = (kpis: object[], targets: object[]) => ({
  '/hrms/kpis': { results: kpis },
  '/hrms/kpi-targets': { results: targets },
  '/hrms/employees': { results: [{ id: 'e1', user_id: 'u1', name: 'Arvind Rao', designation: 'Owner', status: 'active' }] },
});
const revenue = { id: 'k1', name: 'Revenue', unit: '₹', period: 'month', metric_key: '' };

it('overview: revenue against the month target, comparison, team and closing soon', async () => {
  Object.assign(routes, { '/crm/summary': summary, '/members': members,
    ...hr([revenue], [{ id: 'x1', kpi: 'k1', employee: 'e1', period_start: `${month}-01`, target: '600000.00', actual: '0.00' }]) });
  render(<Overview />);
  expect(await screen.findByText('50% of target')).toBeInTheDocument();
  expect(screen.getByText('↑ 10 pts')).toBeInTheDocument(); // win rate 50 against 40
  expect(screen.getByText('↓ 2 days')).toBeInTheDocument(); // faster is good
  expect(screen.getByText('Tiles, 1,200 sq ft')).toBeInTheDocument();
  expect(screen.getByText('Meena · Divya Menon')).toBeInTheDocument();
  expect(screen.getByText('Unassigned')).toBeInTheDocument(); // the team row with no owner
  expect(screen.getByText('Price too high')).toBeInTheDocument();
});

const deal = (over: object) => ({ id: 'd1', contact: 'c1', contact_name: 'Meena', contact_phone: '+919845012345', title: 'Tiles', stage: 'new', stage_kind: 'open',
  source: 'marketing:whatsapp', value_paise: 0, qualified_at: null, updated_at: '2026-12-20T10:00:00Z', created_at: '2026-12-20T10:00:00Z', owner_user_id: null, score: '', ...over });

it('leads: counts, filters and assigning the selected leads', async () => {
  Object.assign(routes, {
    '/members': members,
    '/crm/deals': { results: [deal({}), deal({ id: 'd2', contact: 'c2', contact_name: 'Harish', score: 'hot', owner_user_id: 'u2', source: 'manual' }),
      deal({ id: 'd3', contact: 'c3', contact_name: 'Farah', stage: 'lost', stage_kind: 'lost' })] },
    '/tasks/tasks': { results: [{ id: 't1', contact: 'c1', due_at: '2026-01-01T09:00:00Z', status: 'todo' }] },
  });
  render(<Leads />);
  expect(await screen.findByText('Meena')).toBeInTheDocument();
  expect(screen.queryByText('Farah')).not.toBeInTheDocument(); // lost leads are not open
  const card = (label: string) => screen.getByText(label).parentElement!;
  expect(within(card('Open leads')).getByText('2')).toBeInTheDocument();
  expect(within(card('Follow-ups due')).getByText('1')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Owner'), { target: { value: 'none' } });
  expect(screen.queryByText('Harish')).not.toBeInTheDocument();

  fireEvent.click(screen.getByLabelText('Select Meena'));
  fireEvent.change(screen.getByLabelText('Assign to'), { target: { value: 'u2' } });
  fireEvent.click(screen.getByText('Assign selected'));
  await waitFor(() => expect(sent('PATCH', '/crm/deals/d1')).toEqual([{ owner_user_id: 'u2' }]));
});

const quote = (over: object) => ({ id: 'q1', deal: 'd1', contact: 'c1', contact_name: 'Meena', number: 'QT/26-27/0001', status: 'draft',
  issued_on: '2026-12-20', valid_until: '2026-12-27', place_of_supply: '29', subtotal_paise: 18360000, discount_paise: 0, tax_paise: 3304800,
  total_paise: 21664800, terms: '', created_at: '2026-12-20T10:00:00Z',
  lines: [{ id: 'l1', item: 'i1', description: 'Vitrified tile', hsn_sac: '6907', qty: '1200.000', unit: 'sq ft', rate_paise: 15300, discount_paise: 0, gst_rate_bp: 1800, taxable_paise: 18360000, tax_paise: 3304800 }], ...over });

it('quotes: send a draft, and make a confirmed order from an accepted quote', async () => {
  Object.assign(routes, {
    '/crm/quotes': { results: [quote({}), quote({ id: 'q2', number: 'QT/26-27/0002', status: 'accepted' })] },
    '/crm/quotes/q1/send': { status: 'awaiting_approval', approval: 'a1' },
    '/sales/orders': (method: string) => (method === 'POST' ? { id: 'o1', number: 'SO/26-27/0001' } : { results: [] }),
  });
  render(<Quotes />);
  fireEvent.click(await screen.findByRole('button', { name: 'QT/26-27/0001' }));
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText(/needs approval before it goes out/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'QT/26-27/0002' }));
  fireEvent.click(screen.getByRole('button', { name: 'Make order' }));
  await waitFor(() => expect(sent('POST', '/sales/orders/o1/confirm')).toHaveLength(1));
  expect(sent('POST', '/sales/orders')[0]).toMatchObject({ contact: 'c1', ref_type: 'crm.quote', ref_id: 'q2',
    lines: [{ item: 'i1', qty: '1200.000', rate_paise: 15300, discount_paise: 0, gst_rate_bp: 1800 }] });
});

it('targets: the first save makes the Revenue KPI, then the target', async () => {
  Object.assign(routes, { '/crm/summary': summary, ...hr([], []),
    '/hrms/kpis': (method: string) => (method === 'POST' ? revenue : { results: [] }) });
  render(<Targets />);
  fireEvent.click(await screen.findByRole('button', { name: 'Set targets' }));
  fireEvent.change(await screen.findByLabelText('Revenue target for Arvind Rao'), { target: { value: '4,00,000' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save targets' }));
  await waitFor(() => expect(sent('POST', '/hrms/kpi-targets')).toEqual([{ kpi: 'k1', employee: 'e1', period_start: `${month}-01`, target: '400000' }]));
  expect(sent('POST', '/hrms/kpis')).toEqual([{ name: 'Revenue', unit: '₹', period: 'month' }]);
});
