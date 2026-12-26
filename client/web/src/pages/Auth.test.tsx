import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import App from '../App';
import { indianMobile } from '../auth';

const me = { user_id: 'u1', name: '', phone: '+919825012345', email: '', tenants: [] as object[] };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
let google = false; // signed in by the Google session cookie
const calls: { path: string; body: any }[] = [];

beforeEach(() => {
  localStorage.clear();
  location.hash = '';
  calls.length = 0;
  google = false;
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    const token = (init?.headers as Record<string, string>)?.Authorization;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ path, body });
    if (path === '/api/dev/token') return body.code === '123456' ? json({ access_token: 'tok' }) : json({}, 400);
    if (path === '/auth/me') return token === 'Bearer tok' ? json(me) : google && !token ? json({ ...me, phone: '', name: 'Asha Shah', email: 'asha@example.com' }) : json({}, 401);
    if (path === '/auth/logout') { google = false; return new Response(null, { status: 204 }); }
    if (path === '/api/tenants') return json({ id: 't1', name: body.name, city: body.city }, 201);
    if (path.startsWith('/api/dashboard')) return json({ from: '2026-12-01', to: '2026-12-26', previous: { from: '2026-11-01', to: '2026-11-26' }, attention: [] });
    return json({ results: [] });
  });
});

it('reads a mobile number typed in any usual way', () => {
  for (const ok of ['98250 12345', '098250-12345', '+91 98250 12345', '919825012345', '9198250123']) expect(indianMobile(ok), ok).toMatch(/^\+91\d{10}$/);
  for (const bad of ['', '98250', '12345 67890', '+1 415 555 0100 99']) expect(indianMobile(bad), bad).toBeNull();
});

it('registers a business: number, code, details, dashboard', async () => {
  render(<App />);
  const phone = await screen.findByLabelText('Mobile number');
  fireEvent.change(phone, { target: { value: '12' } });
  fireEvent.click(screen.getByRole('button', { name: /Send code/ }));
  expect(await screen.findByRole('alert')).toHaveTextContent('10-digit');

  fireEvent.change(phone, { target: { value: '98250 12345' } });
  fireEvent.click(screen.getByRole('button', { name: /Send code/ }));
  const code = await screen.findByLabelText('Enter the 6-digit code');
  fireEvent.change(code, { target: { value: '000000' } });
  expect(await screen.findByRole('alert')).toHaveTextContent('wrong');
  expect(code).toHaveValue('');
  fireEvent.change(code, { target: { value: '123456' } });

  fireEvent.change(await screen.findByLabelText('Your name'), { target: { value: 'Rakesh Patel' } });
  fireEvent.change(screen.getByLabelText('Business name'), { target: { value: 'Nova Enterprises' } });
  fireEvent.click(screen.getByLabelText('Shop / wholesale'));
  fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Ahmedabad' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByText('Go to my dashboard'));

  expect(calls.find((c) => c.path === '/api/tenants')?.body).toEqual({
    name: 'Nova Enterprises', owner_name: 'Rakesh Patel', industry: 'retail', city: 'Ahmedabad', languages: ['gu', 'hi'],
  });
  expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument();
  expect(screen.getAllByText('Rakesh Patel').length).toBeGreaterThan(0);
});

it('sends a signed-out visitor to the login page, with a link to Google login', async () => {
  location.hash = '#/dashboard';
  render(<App />);
  expect(await screen.findByRole('link', { name: 'Continue with Google' })).toHaveAttribute('href', '/auth/google');
  expect(location.hash).toBe('#/login');
});

it('says so when Google login failed', async () => {
  location.hash = '#/login?error=google';
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Google sign-in');
});

it('continues registration for someone new from Google', async () => {
  google = true;
  location.hash = '#/dashboard';
  render(<App />);
  expect(await screen.findByLabelText('Your name')).toHaveValue('Asha Shah');
  expect(screen.getByText(/asha@example.com/)).toBeInTheDocument();
});
