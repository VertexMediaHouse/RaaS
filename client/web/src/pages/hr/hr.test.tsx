/** HR screens against a fake API: what they show and what each button sends. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openTenant } from '../../api';
import { today } from '../../kit';
import Attendance from './Attendance';
import Employees from './Employees';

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

const day = today();
const emp = (id: string, name: string, o: object = {}) => ({
  id, user_id: null, code: '', name, email: '', phone: '+919845000101', designation: 'Sales executive', department: 'd1', manager: null,
  employment_type: 'full_time', joined_on: '2024-04-01', exited_on: null, status: 'active', archived_at: null, ...o,
});
const leave = (id: string, employee: string, name: string, o: object) => ({
  id, employee, employee_name: name, leave_type: 'cl', leave_type_name: 'Casual leave', from_day: day, to_day: day, half_day: false, days: '1.0',
  reason: '', status: 'pending', approval_id: null, ...o,
});
const fake = () => Object.assign(routes, {
  '/hrms/employees': { results: [emp('e1', 'Divya Menon'), emp('e2', 'Ramesh K', { department: 'd2' }), emp('e3', 'Salim Pasha', { department: 'd2' }),
    emp('e4', 'Old Hand', { status: 'exited', exited_on: '2025-01-01' })] },
  '/hrms/departments': { results: [{ id: 'd1', name: 'Sales' }, { id: 'd2', name: 'Godown' }] },
  '/hrms/attendance': { results: [{ id: 'a1', employee: 'e1', employee_name: 'Divya Menon', day, check_in_at: `${day}T09:15:00+05:30`, check_out_at: null,
    status: 'present', source: 'mobile', check_in_lat: '12.969800', note: '' }] },
  '/hrms/leave-requests': { results: [
    leave('l1', 'e2', 'Ramesh K', { status: 'approved', reason: 'Wedding' }),
    leave('l2', 'e3', 'Salim Pasha', { from_day: '2099-01-02', to_day: '2099-01-03', days: '2.0', reason: 'Family function in Mysuru.' }),
    leave('l3', 'e1', 'Divya Menon', { from_day: '2099-02-01', to_day: '2099-02-01', half_day: true, days: '0.5', approval_id: 'ap3' }),
  ] },
  '/hrms/holidays': { results: [{ id: 'h1', day: '2099-12-25', name: 'Christmas', optional: false }] },
});

it('employees: today at a glance, adding and editing someone', async () => {
  fake();
  render(<Employees />);
  const row = await screen.findByRole('row', { name: /Divya Menon/ });
  expect(within(row).getByText('Present')).toBeInTheDocument();
  expect(within(row).getByText('+91 98450 •••01')).toBeInTheDocument();
  expect(within(screen.getByRole('row', { name: /Ramesh K/ })).getByText('On leave')).toBeInTheDocument();
  expect(screen.getByText('Salim P.')).toBeInTheDocument(); // the not-in-yet card
  expect(screen.queryByText('Old Hand')).toBeNull(); // left: hidden unless asked for

  fireEvent.click(screen.getByRole('button', { name: 'Add employee' }));
  let dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Asha N' } });
  fireEvent.change(within(dialog).getByLabelText('Department'), { target: { value: 'd2' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add employee' }));
  await waitFor(() => expect(sent('POST', '/hrms/employees')).toEqual([{ name: 'Asha N', phone: '', email: '', designation: '', department: 'd2',
    employment_type: 'full_time', joined_on: day, status: 'active', exited_on: null }]));

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'View Salim Pasha' }));
  dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Status'), { target: { value: 'on_notice' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('PATCH', '/hrms/employees/e3')).toMatchObject([{ status: 'on_notice', department: 'd2' }]));
});

it('attendance: today, marking someone, deciding leave, the month', async () => {
  fake();
  render(<Attendance />);
  const row = await screen.findByRole('row', { name: /Divya Menon/ });
  expect(within(row).getByText('App · location saved')).toBeInTheDocument();
  expect(screen.getByText('1 present · 1 on leave · 1 not in yet')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Mark Salim Pasha'), { target: { value: 'absent' } });
  await waitFor(() => expect(sent('POST', '/hrms/attendance')).toEqual([{ employee: 'e3', day, status: 'absent', source: 'manual' }]));
  fireEvent.change(screen.getByLabelText('Mark Divya Menon'), { target: { value: 'half_day' } });
  await waitFor(() => expect(sent('PATCH', '/hrms/attendance/a1')).toEqual([{ status: 'half_day' }]));

  expect(screen.getByText('Family function in Mysuru.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Approve Salim Pasha' }));
  await waitFor(() => expect(sent('POST', '/hrms/leave-requests/l2/approve')).toHaveLength(1));
  fireEvent.click(screen.getByRole('button', { name: 'Reject Divya Menon' })); // waits in the approvals inbox: decided there
  await waitFor(() => expect(sent('POST', '/approvals/ap3/decide')).toEqual([{ status: 'rejected' }]));
  expect(screen.getByText('Christmas')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'This month' }));
  await waitFor(() => expect(calls.some((c) => c.path.startsWith(`/hrms/attendance?from=${day.slice(0, 8)}01`))).toBe(true));
  expect(await screen.findByRole('columnheader', { name: 'Half days' })).toBeInTheDocument();
});
