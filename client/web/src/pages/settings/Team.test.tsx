/** Team and roles against a fake API: who has what, invite, edit, and a role's module table. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openTenant } from '../../api';
import Team from './Team';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
type Call = { method: string; path: string; body: unknown };
let calls: Call[] = [];
const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path.split('?')[0].endsWith(path)).map((c) => c.body);
const member = (id: string, display_name: string, o: object = {}) => ({ id, user_id: `u-${id}`, display_name, email: '', phone: '', role: 'member', custom_role: null, status: 'active', ...o });
const routes: Record<string, unknown> = {
  '/members': { results: [member('m1', 'Divya', { custom_role: 'r1' }), member('m0', 'Arvind', { role: 'owner' }), member('m2', 'Manjunath', { status: 'invited', phone: '+919845000105', custom_role: 'r2' }),
    member('m3', 'Sunita', { role: 'accountant' })] },
  '/roles': { results: [{ id: 'r1', name: 'Sales', record_scope: 'own', permissions: ['core.contact.*', 'core.item.*.view', 'core.pricelist.*.view', 'crm.*', 'sales.*', 'custom.thing'] },
    { id: 'r2', name: 'Godown', record_scope: 'all', permissions: ['inventory.*'] }] },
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
    return json(key ? routes[key] : {});
  });
});

it('shows access, invites, edits a member and saves a role', async () => {
  render(<Team />);
  const divya = (await screen.findByText('Divya')).closest('tr')!;
  expect(within(divya).getByText('Contacts, Items and prices (view only), Sales')).toBeTruthy();
  expect(screen.getAllByRole('row')[1].textContent).toContain('Arvind'); // owner first
  expect(within(screen.getByText('Manjunath').closest('tr')!).getByText('Invited')).toBeTruthy();
  expect(within(screen.getByText('Sunita').closest('tr')!).getByText('All, except HR, approvals and team settings')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Invite user' }));
  let dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Ramesh' } });
  expect((within(dialog).getByRole('button', { name: 'Invite' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(within(dialog).getByLabelText('Phone'), { target: { value: '9845000106' } });
  fireEvent.change(within(dialog).getByLabelText('Role'), { target: { value: 'r2' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Invite' }));
  await waitFor(() => expect(sent('POST', '/members/invite')).toEqual([{ display_name: 'Ramesh', role: 'member', custom_role: 'r2', phone: '9845000106', email: '' }]));

  fireEvent.click(within(divya).getByRole('button', { name: 'Edit Divya' }));
  dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Status'), { target: { value: 'disabled' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('PATCH', '/members/m1')).toEqual([{ display_name: 'Divya', role: 'member', custom_role: 'r1', status: 'disabled' }]));

  fireEvent.click(screen.getByRole('button', { name: 'Edit role Sales' }));
  dialog = screen.getByRole('dialog');
  expect(within(dialog).queryByRole('button', { name: 'Delete role' })).toBeNull(); // Divya has it
  fireEvent.change(within(dialog).getByLabelText('Tasks access'), { target: { value: 'full' } });
  fireEvent.change(within(dialog).getByLabelText('Sales access'), { target: { value: 'view' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save role' }));
  await waitFor(() => expect(sent('PATCH', '/roles/r1')).toEqual([{ name: 'Sales', record_scope: 'own',
    permissions: ['custom.thing', 'core.contact.*', 'core.item.*.view', 'core.pricelist.*.view', 'crm.*.view', 'sales.*.view', 'tasks.*'] }]));
}, 15000);
