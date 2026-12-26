/** Events against a fake API: listings, register, cancel, the last event's numbers, filing someone met there. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openTenant } from '../api';
import Events from './Events';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
type Call = { method: string; path: string; body: unknown };
let calls: Call[] = [];
const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path.split('?')[0].endsWith(path)).map((c) => c.body);

const at = (days: number) => new Date(Date.now() + days * 864e5).toISOString();
const listing = (id: string, title: string, days: number, o: object = {}) => ({
  id, title, description: '', industry: 'Construction', city: 'Bengaluru', venue: 'Palace Grounds', starts_at: at(days), ends_at: null,
  url: '', organiser: '', fee_paise: 0, ...o,
});
const routes: Record<string, unknown> = {
  '/events/listings': { results: [listing('past', 'Build Expo', -30), listing('fair', 'Tools Fair', 10, { fee_paise: 50000 }),
    listing('meet', 'Mysuru Meet', 20, { city: 'Mysuru' })] },
  '/events/registrations': { results: [
    { id: 'r1', listing: 'past', title: 'Build Expo', starts_at: at(-30), status: 'attended', registered_at: at(-40), leads_captured: 6 },
    { id: 'r2', listing: 'meet', title: 'Mysuru Meet', starts_at: at(20), status: 'cancelled', registered_at: null, leads_captured: 0 }] },
  '/crm/deals': { results: [{ id: 'd1', value_paise: 8600000, stage_kind: 'won' }, { id: 'd2', value_paise: 0, stage_kind: 'open' }] },
  '/events/registrations/r1/leads': { contact: 'c1', created: true },
};

afterEach(cleanup);
beforeEach(() => {
  calls = [];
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

it('lists coming events, registers, re-registers, shows the last event and files a lead', async () => {
  render(<Events />);
  const fair = (await screen.findByText('Tools Fair')).closest('article')!;
  expect(screen.queryByRole('heading', { name: 'Build Expo' })).toBeNull(); // over: only in My events
  expect(within(fair).getByText('₹500')).toBeTruthy();
  expect(screen.getByText('Last event: Build Expo, ' + new Date(at(-30)).toLocaleDateString('en-IN', { month: 'short' }))).toBeTruthy();
  await waitFor(() => expect(screen.getByText('₹86,000')).toBeTruthy());
  expect(calls.some((c) => c.path.startsWith('/crm/deals?source=events:past'))).toBe(true);

  fireEvent.click(within(fair).getByRole('button', { name: 'Register for Tools Fair' }));
  await waitFor(() => expect(sent('POST', '/events/registrations')).toEqual([{ listing: 'fair', status: 'registered' }]));
  fireEvent.click(screen.getByRole('button', { name: 'Register for Mysuru Meet' })); // cancelled before: the same row again
  await waitFor(() => expect(sent('PATCH', '/events/registrations/r2')).toEqual([{ status: 'registered' }]));

  fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Mysuru' } });
  expect(screen.queryByText('Tools Fair')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'My events' }));
  expect(screen.getByRole('heading', { name: 'Build Expo' })).toBeTruthy(); // filters reset with the switch
  expect(screen.queryByText('Mysuru Meet')).toBeNull(); // cancelled
}, 15000);

it('files someone met at the last event', async () => {
  render(<Events />);
  fireEvent.click(await screen.findByRole('button', { name: 'Add someone you met' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Suresh' } });
  expect((within(dialog).getByRole('button', { name: 'Save and add another' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(within(dialog).getByLabelText('Phone'), { target: { value: '9845300001' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save and add another' }));
  await waitFor(() => expect(sent('POST', '/events/registrations/r1/leads')).toEqual([{ name: 'Suresh', phone: '9845300001', email: '', note: '' }]));
  expect(await within(dialog).findByText('Suresh added as a new lead.')).toBeTruthy();
});
