/** Integrations against a fake API: connected state comes from channel accounts and connections. */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openTenant } from '../../api';
import Integrations from './Integrations';

const routes: Record<string, unknown> = {
  '/marketing/channel-accounts': { results: [{ id: 'a1', channel: 'whatsapp', display_name: 'Demo Traders', display_phone: '+91 80 4000 1234', status: 'active' },
    { id: 'a2', channel: 'email', display_name: 'sales@demo.in', display_phone: '', status: 'disconnected' }] },
  '/connections': { results: [{ id: 'c1', provider: 'google', external_account_id: 'owner@demo.in', status: 'active', updated_at: new Date().toISOString() }] },
};

afterEach(cleanup);
beforeEach(() => {
  openTenant({ id: 't1', name: 'Demo Traders', city: 'Bengaluru', role: 'owner', display_name: 'Arvind' }, 'u1');
  vi.stubGlobal('fetch', async (url: string) => {
    const path = url.replace(/^.*\/api/, '').split('?')[0];
    return new Response(JSON.stringify(routes[path] ?? { results: [] }));
  });
});

it('marks what is connected and links to where it is managed', async () => {
  render(<Integrations />);
  const wa = await screen.findByRole('article', { name: 'WhatsApp Business' });
  expect(within(wa).getByText('Connected')).toBeTruthy();
  expect(within(wa).getByText('+91 80 •••• 1234')).toBeTruthy();
  expect(within(wa).getByRole('link', { name: 'Manage' }).getAttribute('href')).toBe('#/whatsapp');
  const email = screen.getByRole('article', { name: 'Email' });
  expect(within(email).getByText('Not connected')).toBeTruthy(); // disconnected account
  expect(within(email).queryByRole('link')).toBeNull(); // no self-serve connect
  expect(within(screen.getByRole('article', { name: 'Google Business Profile and Ads' })).getByText(/owner@demo\.in/)).toBeTruthy();
  expect(screen.getByText(/IndiaMART/)).toBeTruthy();
});
