/** Requirement board against a fake API: the feeds, sending a quote, posting, comparing quotes, chat, the profile. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openTenant } from '../api';
import Requirements from './Requirements';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
type Call = { method: string; path: string; body: unknown };
let calls: Call[] = [];
let routes: Record<string, unknown> = {};
const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path.split('?')[0].endsWith(path)).map((c) => c.body);

const req = (id: string, title: string, o: object = {}) => ({
  id, title, description: '', category: 'Building material', city: 'Bengaluru', quantity: '10', closes_on: '2027-01-07',
  budget_min_paise: null, budget_max_paise: null, status: 'open', created_at: new Date().toISOString(), buyer: 'Greenline Builders',
  buyer_verified: true, mine: false, ...o,
});
const quote = (id: string, requirement: string, seller: string, price: number, o: object = {}) => ({
  id, requirement, message: `${seller} offer`, price_paise: price, status: 'sent', seller, requirement_title: null, mine: false,
  created_at: new Date().toISOString(), ...o,
});
const fake = (profile: unknown) => Object.assign(routes, {
  '/marketplace/profile': profile,
  '/marketplace/requirements': { results: [req('r1', 'TMT bars'), req('r2', 'Uniforms', { category: 'Textiles' }), req('r3', 'Cement'),
    req('m1', 'Cartons', { mine: true, category: 'Packaging', buyer: 'Demo Traders' })] },
  '/marketplace/responses': { results: [quote('q1', 'r3', 'Demo Traders', 158000, { mine: true }),
    quote('q2', 'm1', 'Nandi Packaging', 3560000, { status: 'shortlisted' }), quote('q3', 'm1', 'Om Corrugators', 3840000)] },
  '/marketplace/messages': { results: [{ id: 'x1', body: 'Two colours?', sender: 'Demo Traders', mine: true, created_at: '' }] },
});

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

const me = { display_name: 'Demo Traders', city: 'Bengaluru', industries: ['Building material'], description: '', gstin_verified: true };

it('shows matching requirements, sends a quote, posts one, compares quotes and chats', async () => {
  fake(me);
  render(<Requirements />);
  expect(await screen.findByText('2 requirements match your products')).toBeTruthy();
  expect(screen.queryByText('Uniforms')).toBeNull();
  expect(within(screen.getByText('Cement').closest('article')!).getByText('You quoted · Sent')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'All' }));
  expect(screen.getByText('Uniforms')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Send quote for TMT bars' }));
  let dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Your quote'), { target: { value: '₹61,500 a tonne' } });
  fireEvent.change(within(dialog).getByLabelText('Total price (₹)'), { target: { value: '369000' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Send quote' }));
  await waitFor(() => expect(sent('POST', '/marketplace/responses')).toEqual([{ message: '₹61,500 a tonne', price_paise: 36900000, requirement: 'r1' }]));

  fireEvent.change(screen.getByLabelText('What do you need?'), { target: { value: 'Tempo on rent' } });
  fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Post requirement' }));
  await waitFor(() => expect(sent('POST', '/marketplace/requirements')).toEqual([{ title: 'Tempo on rent', quantity: '2', closes_on: null, city: '', category: '', description: '' }]));

  expect(screen.getByText('2 quotes · lowest ₹35,600')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'My posts' }));
  fireEvent.click(screen.getByRole('button', { name: 'Compare quotes for Cartons' }));
  dialog = screen.getByRole('dialog');
  expect(within(dialog).queryByRole('button', { name: 'Shortlist Nandi Packaging' })).toBeNull(); // already shortlisted
  fireEvent.click(within(dialog).getByRole('button', { name: 'Accept Nandi Packaging' }));
  await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/marketplace/responses/q2/accept')).toBe(true));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Decline Om Corrugators' }));
  await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/marketplace/responses/q3/decline')).toBe(true));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Chat with Nandi Packaging' }));
  expect(await within(dialog).findByText('Two colours?')).toBeTruthy();
  fireEvent.change(within(dialog).getByLabelText('Message'), { target: { value: 'Samples Monday?' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(sent('POST', '/marketplace/messages')).toEqual([{ response: 'q2', body: 'Samples Monday?' }]));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Mark fulfilled' }));
  await waitFor(() => expect(sent('PATCH', '/marketplace/requirements/m1')).toEqual([{ status: 'fulfilled' }]));
}, 20000);

it('asks for a profile before quoting, and saves it', async () => {
  fake(null);
  render(<Requirements />);
  fireEvent.click(await screen.findByRole('button', { name: 'Send quote for TMT bars' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText('Your marketplace profile')).toBeTruthy();
  fireEvent.change(within(dialog).getByLabelText('Business name'), { target: { value: 'Demo Traders' } });
  fireEvent.change(within(dialog).getByLabelText('What you sell (comma separated)'), { target: { value: 'Cement, Steel ' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save profile' }));
  await waitFor(() => expect(sent('PUT', '/marketplace/profile')).toEqual([{ display_name: 'Demo Traders', city: '', industries: ['Cement', 'Steel'], description: '' }]));
});
