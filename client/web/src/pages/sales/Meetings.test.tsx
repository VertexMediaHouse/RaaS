/** Meetings against a fake booking API: the day's meetings, status moves, booking, moving a meeting, first setup. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openTenant } from '../../api';
import Meetings, { iso } from './Meetings';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
type Call = { method: string; path: string; body: unknown };
let calls: Call[] = [];
let routes: Record<string, unknown> = {};
const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path.split('?')[0].endsWith(path)).map((c) => c.body);
const at = (h: number) => { const d = new Date(); d.setHours(Math.floor(h), (h % 1) * 60, 0, 0); return d.toISOString(); };
const today = iso(new Date());

const members = { results: [
  { id: 'm1', user_id: 'u1', display_name: 'Arvind', email: '', role: 'owner', status: 'active' },
  { id: 'm2', user_id: 'u2', display_name: 'Priya', email: '', role: 'member', status: 'active' }] };
const full = {
  '/members': members,
  '/booking/resources': { results: [{ id: 'r1', name: 'Arvind', user_id: 'u1' }, { id: 'r2', name: 'Priya', user_id: 'u2' }] },
  '/booking/services': { results: [{ id: 's1', item: 'i1', duration_min: 30, capacity: 1, resource_ids: ['r1', 'r2'] },
    { id: 's2', item: 'i2', duration_min: 20, capacity: 1, resource_ids: ['r1', 'r2'] }] },
  '/items': { results: [{ id: 'i1', name: 'Video call' }, { id: 'i2', name: 'Phone call' }] },
  '/booking/bookings': { results: [
    { id: 'b1', contact: 'c1', contact_name: 'Meena Iyer', status: 'booked', source: 'staff', notes: 'Measure tiles', starts_at: at(15), ends_at: at(15.5), service: 's1', resource: 'r2' },
    { id: 'b2', contact: 'c2', contact_name: 'Ravi Kumar', status: 'completed', source: 'whatsapp', notes: '', starts_at: at(10), ends_at: at(10 + 1 / 3), service: 's2', resource: 'r1' }] },
  '/contacts': { results: [{ id: 'c3', name: 'Deepa Nair', phone: '+919800000003' }] },
};

afterEach(cleanup);
beforeEach(() => {
  calls = [];
  routes = full;
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
  openTenant({ id: 't1', name: 'Demo Traders', city: 'Bengaluru', role: 'owner', display_name: 'Arvind' }, 'u1');
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = url.replace(/^.*\/api/, '');
    const method = init?.method ?? 'GET';
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (method !== 'GET') return json({ id: `new${calls.length}` });
    const key = Object.keys(routes).sort((a, b) => b.length - a.length).find((k) => path.split('?')[0].endsWith(k));
    return json(key ? routes[key] : { results: [] });
  });
});

it('shows the day, moves a status, books a meeting and moves one to a new time', async () => {
  render(<Meetings />);
  expect(await screen.findByText('Meena Iyer')).toBeTruthy();
  expect(screen.getByText('Video call · Priya')).toBeTruthy();
  expect(screen.getByText('Phone call · Arvind · booked from WhatsApp')).toBeTruthy();
  expect((screen.getByLabelText('Status of Ravi Kumar') as HTMLSelectElement).disabled).toBe(true); // done: nowhere to go

  fireEvent.change(screen.getByLabelText('Status of Meena Iyer'), { target: { value: 'confirmed' } });
  await waitFor(() => expect(sent('POST', '/booking/bookings/b1/confirm')).toHaveLength(1));

  fireEvent.click(screen.getByRole('button', { name: 'Book meeting' }));
  const dialog = within(document.querySelector('dialog')!);
  fireEvent.change(await dialog.findByLabelText('Client'), { target: { value: 'c3' } });
  await waitFor(() => expect(dialog.getByRole('option', { name: 'Deepa Nair · +919800000003' })).toBeTruthy());
  fireEvent.change(dialog.getByLabelText('Client'), { target: { value: 'c3' } });
  fireEvent.change(dialog.getByLabelText('About'), { target: { value: 'Demo' } });
  fireEvent.change(dialog.getByLabelText('Type'), { target: { value: 's2' } });
  fireEvent.click(dialog.getByRole('button', { name: 'Book meeting' }));
  await waitFor(() => expect(sent('POST', '/booking/bookings')).toEqual([
    { contact: 'c3', service: 's2', resource: 'r1', starts_at: new Date(`${today}T11:00`).toISOString(), notes: 'Demo' }]));

  await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
  fireEvent.click(screen.getByText('Meena Iyer'));
  const edit = within(document.querySelector('dialog')!);
  fireEvent.change(edit.getByLabelText('Time'), { target: { value: '16:00' } });
  fireEvent.click(edit.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('POST', '/booking/bookings/b1/cancel')).toHaveLength(1));
  expect(sent('POST', '/booking/bookings')[1]).toEqual(
    { contact: 'c1', service: 's1', resource: 'r2', starts_at: new Date(`${today}T16:00`).toISOString(), notes: 'Measure tiles' });
}, 15000);

it('sets up meetings: the team takes them, four meeting types', async () => {
  routes = { '/members': members };
  render(<Meetings />);
  fireEvent.click(await screen.findByRole('button', { name: 'Set up meetings' }));
  await waitFor(() => expect(sent('POST', '/booking/services')).toHaveLength(4));
  expect(sent('POST', '/booking/resources')).toEqual([{ kind: 'staff', name: 'Arvind', user_id: 'u1' }, { kind: 'staff', name: 'Priya', user_id: 'u2' }]);
  expect(sent('POST', '/items').map((b) => (b as { name: string }).name)).toEqual(['Video call', 'Phone call', 'Visit at client', 'Showroom demo']);
  const [first] = sent('POST', '/booking/services') as { resource_ids: string[]; online_bookable: boolean; duration_min: number }[];
  expect(first.resource_ids).toHaveLength(2);
  expect(first.online_bookable).toBe(false);
  expect(first.duration_min).toBe(30);
});
