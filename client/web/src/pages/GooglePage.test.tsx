import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openTenant } from '../api';
import GooglePage from './GooglePage';

const json = (body: unknown) => new Response(JSON.stringify(body));
let picked = '';
let ads: object;
let connected = true;
let analytics: object;
let profileSent: unknown[] = [];
let photoCalls: unknown[] = [];
let healthSent: unknown[] = [];

afterEach(cleanup);

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
  picked = '';
  profileSent = [];
  photoCalls = [];
  healthSent = [];
  connected = true;
  analytics = { source: 'live' };
  localStorage.clear();
  openTenant({ id: 't1', name: 'Asha Salon', city: 'Surat', role: 'owner', display_name: 'Asha' }, 'u1');
  location.hash = '#/google?connected=1';
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    if (path.endsWith('/google/ads-accounts')) return json(ads);
    if (path.endsWith('/google/health')) {
      if (init?.method === 'POST') healthSent.push(JSON.parse(String(init.body)));
      return json({ billing: 'missing', verification: { state: 'verified', text: 'Verified: you control this profile on Google.' },
        call: healthSent.length ? '9876543210' : '', location: false, errors: [] });
    }
    if (path.includes('/google/photos')) {
      if (init?.method && init.method !== 'GET') photoCalls.push([init.method, path, init.body && JSON.parse(String(init.body))]);
      return json({ photos: [{ name: 'accounts/2/locations/9/media/m1', url: 'https://lh3/1', thumb: 'https://lh3/t1', category: 'COVER', at: '' }] });
    }
    if (path.endsWith('/google/profile')) {
      if (init?.method === 'PATCH') profileSent.push(JSON.parse(String(init.body)));
      return json(PROFILE);
    }
    if (path.endsWith('/google/config')) picked = JSON.parse(String(init?.body)).selected_ads_customer_id;
    if (path.endsWith('/google/status')) {
      return json({ configured: true, connected, email: 'owner@example.com', gbp_accounts: [], gbp_locations: [], selected_gbp_location: '',
        selected_ads_customer_id: picked, selected_ads_customer_name: '', monthly_budget_inr: 15000, autopilot: {} });
    }
    return json(analytics);
  });
});

it('opens the Ads account picker after Google sends the owner back', async () => {
  ads = { accounts: [{ id: '2223334444', name: 'Bottle shop' }], error: '' };
  render(<GooglePage />);
  await screen.findByRole('option', { name: 'Bottle shop (222-333-4444)' });
  const select = screen.getByLabelText('Google Ads account');
  expect(select).toHaveValue('');
  fireEvent.change(select, { target: { value: '2223334444' } });
  await waitFor(() => expect(picked).toBe('2223334444'));
  expect(await screen.findByText(/Ads account chosen/)).toBeInTheDocument();
  expect(select).toHaveValue('2223334444');
});

it('shows why Google gave no Ads accounts', async () => {
  ads = { accounts: [], error: 'Google API 403: Apply first.' };
  render(<GooglePage />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Apply first.');
});

const SAMPLE = /Ramesh|Mehul|Hetal Joshi|Replied to 12|52 enquiries|₹6,400|₹123|↑ 14|Ahmedabad/;

it('shows sample data while Google is not connected', async () => {
  location.hash = '#/google';
  connected = false;
  render(<GooglePage />);
  expect(await screen.findByText('52 enquiries')).toBeInTheDocument();
  expect(document.body).toHaveTextContent('Sample data');
  expect(document.body).toHaveTextContent('Hetal Joshi');
});

it('shows only what Google sent once connected', async () => {
  location.hash = '#/google';
  analytics = {
    source: 'live',
    reviews: [{ name: 'r1', reviewer: 'Nita', rating: 'FOUR', comment: 'Nice', reply: '', create_time: '2026-12-10T10:00:00Z' }],
    review_count: 12,
    average_rating: 4.6,
    profile: { title: 'Asha Salon', category: 'Beauty salon', phone: '0261 222 3333', address: '12 Ring Road, Surat', website: '',
      hours: 'Every day 09:00-22:30', open_status: 'Open', maps_uri: 'https://maps.google.com/?cid=9', review_uri: '' },
    ads_summary: { impressions: 90, clicks: 7, spend_inr: 5000, enquiries: 4, cost_per_enquiry: 1250, campaigns: [{ id: '1', name: 'Bottles', status: 'PAUSED', daily_budget_inr: 300, impressions: 90, clicks: 7, spend_inr: 5000, conversions: 4 }] },
  };
  render(<GooglePage />);
  expect(document.body).not.toHaveTextContent(SAMPLE); // nor while loading
  expect(await screen.findByText('4 enquiries')).toBeInTheDocument();
  for (const real of ['Nita left a 4-star review', '★★★★☆', 'Bottles', 'Paused', '₹300/day', '₹1,250', 'owner@example.com',
    'Beauty salon · Open · ★ 4.6 from 12 reviews', '0261 222 3333', '12 Ring Road, Surat', 'Every day 09:00-22:30']) expect(document.body).toHaveTextContent(real);
  expect(screen.getByRole('link', { name: /See on Google Maps/ })).toHaveAttribute('href', 'https://maps.google.com/?cid=9');
  expect(document.body).toHaveTextContent('WebsiteNot on Google'); // missing on Google, said so
  expect(document.body).not.toHaveTextContent(SAMPLE);
  expect(screen.getByLabelText('Reply')).toHaveValue(''); // a sample reply must never reach a real review
  expect(screen.getByRole('button', { name: 'Post reply' })).toBeDisabled();
});

it('shows Google\'s error and no sample data when Google sends nothing', async () => {
  location.hash = '#/google';
  analytics = { source: 'live', errors: ['Google Ads: Apply first.'] };
  render(<GooglePage />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Apply first.');
  expect(document.body).not.toHaveTextContent(SAMPLE);
  expect(document.body).toHaveTextContent('No reviews on Google yet.');
});

const PROFILE = {
  phone: '+912612223333', website: 'https://asha.in', description: 'Hair and beauty', booking_link: '',
  hours: [{ day: 'MONDAY', open: '09:00', close: '18:00' }], special_hours: [], services: [{ name: 'Haircut', price_paise: 50000 }],
  pending_edits: false, can_edit_services: true, errors: [],
  verification: { state: 'suspended', text: 'Google suspended this profile. Ask for reinstatement at business.google.com.' },
  google_updates: { fields: ['website'], google: { website: 'https://google-guess.example' } },
};

it('edits the profile on Google, asking first, and sends only what changed', async () => {
  location.hash = '#/google';
  analytics = { source: 'live', profile: { title: 'Asha Salon', category: '', phone: '', address: '', website: '', hours: '', open_status: '', maps_uri: '', review_uri: '' } };
  render(<GooglePage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }));
  expect(await screen.findByText(/Google suspended this profile/)).toBeInTheDocument();
  expect(document.body).toHaveTextContent('Google changed your website. Google shows website: "https://google-guess.example".');
  expect(screen.getByRole('button', { name: 'Save to Google' })).toBeDisabled(); // nothing changed yet
  fireEvent.change(screen.getByLabelText('Phone (with +91)'), { target: { value: '+919876543210' } });
  fireEvent.change(screen.getByLabelText('Price 1 (₹)'), { target: { value: '600' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add a holiday' }));
  fireEvent.change(screen.getByLabelText('Holiday 1'), { target: { value: '2026-12-25' } });
  vi.stubGlobal('confirm', () => false);
  fireEvent.click(screen.getByRole('button', { name: 'Save to Google' }));
  expect(profileSent).toEqual([]);
  vi.stubGlobal('confirm', () => true);
  fireEvent.click(screen.getByRole('button', { name: 'Save to Google' }));
  await waitFor(() => expect(profileSent).toEqual([{ phone: '+919876543210', special_hours: [{ date: '2026-12-25', closed: true, open: '', close: '' }],
    services: [{ name: 'Haircut', price_paise: 60000 }] }]));
  fireEvent.click(await screen.findByRole('button', { name: 'Put mine back' }));
  await waitFor(() => expect(profileSent[1]).toEqual({ website: 'https://asha.in' }));
});

it('adds a photo from a link and removes one, asking first', async () => {
  location.hash = '#/google';
  analytics = { source: 'live', profile: { title: 'Asha Salon', category: '', phone: '', address: '', website: '', hours: '', open_status: '', maps_uri: '', review_uri: '' } };
  render(<GooglePage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }));
  expect(await screen.findByRole('img', { name: 'Cover photo 1' })).toHaveAttribute('src', 'https://lh3/t1');
  fireEvent.change(screen.getByLabelText('Photo link'), { target: { value: 'https://asha.in/front.jpg' } });
  fireEvent.change(screen.getByLabelText('The photo shows'), { target: { value: 'EXTERIOR' } });
  vi.stubGlobal('confirm', () => false);
  fireEvent.click(screen.getByRole('button', { name: 'Add photo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));
  vi.stubGlobal('confirm', () => true);
  fireEvent.click(screen.getByRole('button', { name: 'Add photo' }));
  await waitFor(() => expect(screen.getByLabelText('Photo link')).toHaveValue(''));
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));
  await waitFor(() => expect(photoCalls).toEqual([
    ['POST', '/api/marketing/google/photos', { url: 'https://asha.in/front.jpg', category: 'EXTERIOR' }],
    ['DELETE', '/api/marketing/google/photos?name=accounts%2F2%2Flocations%2F9%2Fmedia%2Fm1', undefined]]));
});

it('shows Google setup and adds the call button after asking', async () => {
  location.hash = '#/google';
  analytics = { source: 'live', profile: { title: 'Asha Salon', category: '', phone: '+91 98765 43210', address: '', website: '', hours: '', open_status: '', maps_uri: '', review_uri: '' } };
  render(<GooglePage />);
  const setup = await screen.findByRole('region', { name: 'Google setup' });
  expect(await within(setup).findByText(/No billing yet/)).toBeInTheDocument();
  expect(within(setup).getByRole('link', { name: 'Open Google Ads' })).toHaveAttribute('href', 'https://ads.google.com');
  vi.stubGlobal('confirm', () => false);
  fireEvent.click(within(setup).getByRole('button', { name: 'Add call button' }));
  expect(healthSent).toEqual([]);
  vi.stubGlobal('confirm', () => true);
  fireEvent.click(within(setup).getByRole('button', { name: 'Add call button' }));
  expect(await within(setup).findByText('Your ads show a call button: 9876543210.')).toBeInTheDocument();
  expect(healthSent).toEqual([{ add: 'call', phone: '+919876543210' }]);
  expect(within(setup).getByRole('button', { name: 'Show address on ads' })).toBeInTheDocument();
});
