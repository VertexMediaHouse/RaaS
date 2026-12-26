/** Marketing screens against a fake API: what each button sends. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openTenant } from '../api';
import Contacts from './Contacts';
import Inbox from './Inbox';
import MarketingOverview from './MarketingOverview';
import WhatsAppPage from './WhatsAppPage';
import Ads from './marketing/Ads';
import AiCalls from './marketing/AiCalls';
import AiTraining from './marketing/AiTraining';
import Chatbot from './marketing/Chatbot';
import Audience from './marketing/Audience';
import Templates from './marketing/Templates';
import Website from './marketing/Website';
import WebsiteCreate from './marketing/WebsiteCreate';
import WebsiteDomain from './marketing/WebsiteDomain';
import WebsiteEdit from './marketing/WebsiteEdit';
import WebsiteForms from './marketing/WebsiteForms';
import Email from './marketing/Email';
import Social from './marketing/Social';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
type Call = { method: string; path: string; body: unknown };
let calls: Call[] = [];
let routes: Record<string, unknown> = {};
const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path.endsWith(path)).map((c) => c.body);

afterEach(cleanup);
beforeEach(() => {
  calls = [];
  routes = { '/messages': [], '/timeline': [] }; // lists that are bare arrays
  localStorage.clear();
  Element.prototype.scrollIntoView = () => {}; // jsdom has none
  vi.stubGlobal('confirm', () => true); // destructive buttons ask first
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
  openTenant({ id: 't1', name: 'Asha Salon', city: 'Surat', role: 'owner', display_name: 'Asha' }, 'u1');
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = url.replace(/^.*\/api/, '');
    const method = init?.method ?? 'GET';
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const key = Object.keys(routes).sort((a, b) => b.length - a.length).find((k) => path.split('?')[0].endsWith(k));
    const v = key ? routes[key] : { results: [] };
    return json(typeof v === 'function' ? v(method) : v); // a function route answers per method

  });
});

const conv = (over: object) => ({
  id: 'c1', contact: 'k1', contact_name: 'Ravi', contact_phone: '+919812345678', channel: 'instagram', channel_account: 'ig1', status: 'open',
  last_message_at: '2026-12-24T10:00:00Z', last_preview: 'severe pain', unread_count: 0, ai_enabled: false,
  urgent_at: '2026-12-24T10:00:00Z', handover_reason: 'urgent', assignee_user_id: null, ...over,
});

it('inbox: triage badges, needs-you tab, channel filter, template, assign, pause and close', async () => {
  Object.assign(routes, {
    '/marketing/templates': { results: [{ id: 't1', name: 'Price list', body: 'Our prices start at {{1}}', provider_status: 'draft' }] },
    '/marketing/conversations': [conv({}), conv({ id: 'c2', contact_name: 'Meena', channel: 'whatsapp', handover_reason: '', urgent_at: null, ai_enabled: true, last_preview: 'thanks' }),
      conv({ id: 'c3', contact_name: 'Old', status: 'closed', last_preview: 'bye' })],
    '/members': { results: [{ id: 'm1', user_id: 'u2', display_name: 'Priya', email: '', role: 'staff', status: 'active' }] },
  });
  render(<Inbox />);
  expect(await screen.findByText('Ravi')).toBeInTheDocument();
  expect(screen.queryByText('Old')).not.toBeInTheDocument(); // closed chats sit in their own tab
  fireEvent.change(screen.getByLabelText('Channel'), { target: { value: 'instagram' } });
  expect(screen.queryByText('Meena')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Channel'), { target: { value: '' } });
  expect(screen.getByText('Meena')).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'Needs you (1)' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Needs you (1)' }));
  expect(screen.queryByText('Meena')).not.toBeInTheDocument();

  fireEvent.click(screen.getByText('Ravi'));
  const thread = await screen.findByRole('region', { name: 'Conversation with Ravi' });
  expect(within(thread).getByText(/Instagram, \+919812345678/)).toBeInTheDocument();
  expect(within(thread).getByText('Urgent')).toBeInTheDocument();
  const pick = await within(thread).findByLabelText('Use a template');
  expect(calls.some((c) => c.path.startsWith('/marketing/templates?channel_account=ig1'))).toBe(true);
  expect(within(pick).getByRole('option', { name: 'Price list (not approved)' })).toBeInTheDocument();
  fireEvent.change(pick, { target: { value: 't1' } });
  expect(within(thread).getByLabelText('Reply')).toHaveValue('Our prices start at {{1}}');
  fireEvent.change(await within(thread).findByLabelText('Assigned to'), { target: { value: 'u2' } });
  fireEvent.click(within(thread).getByRole('button', { name: 'Hand back to AI' }));
  fireEvent.click(within(thread).getByRole('button', { name: 'Close chat' }));
  await waitFor(() => expect(sent('PATCH', '/marketing/conversations/c1')).toEqual([
    { assignee_user_id: 'u2' }, { ai_enabled: true }, { status: 'closed' },
  ]));
});

const SUMMARY = {
  from: '2026-12-01', to: '2026-12-24', leads: { total: 4, by_channel: { whatsapp: 4 } }, qualified: { total: 1, by_channel: {} },
  spend_paise: { total: 100000, by_channel: { google_ads: 100000 } }, cost_per_lead_paise: 25000,
  revenue_paise: { total: 450000, by_channel: { whatsapp: 150000, google_ads: 300000 } }, website: { enquiries: 0 },
  calls: { made: 0, received: 0, connected: 0, meetings: 0, minutes: 0 }, email: { sent: 0, open_rate: null, reply_rate: null },
  social: { posts: {} }, reviews: { count: 0, avg_rating: null, unreplied: 0 }, waiting_approval: { campaigns: 1, posts: 0, reviews: 0 },
};

it('overview: revenue and return per channel, edit by channel, discard a draft', async () => {
  Object.assign(routes, {
    '/marketing/summary': SUMMARY,
    '/marketing/campaigns': { results: [{ id: 'k9', name: 'Diwali', kind: 'broadcast', status: 'draft', scheduled_at: null, channel: 'sms', body: 'Diwali offer: 20% off', segment: 's1' }] },
    '/marketing/ad-campaigns': { results: [{ id: 'ad1', name: 'Root canal ad', channel: 'google_ads' }] },
    '/marketing/segments/audience': { contacts: 9, agreed: 7, opted_out: 1 },
  });
  render(<MarketingOverview />);
  const ads = (await screen.findByText('Google ads')).closest('tr')!;
  expect(ads).toHaveTextContent('3.0x'); // ₹3,000 back on ₹1,000 of ads
  expect(screen.getByText(/SMS broadcast/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '#/whatsapp/new?id=k9');
  expect(screen.getByText('Diwali offer: 20% off')).toBeInTheDocument(); // what you approve, before approving
  expect(await screen.findByText(/7 agreed to get it/)).toBeInTheDocument();
  expect(calls.some((c) => c.path === '/marketing/segments/audience?channel=sms&segment=s1')).toBe(true);
  expect(screen.getByText('Root canal ad').closest('li')!.querySelector('a')).toHaveAttribute('href', '#/ads?id=ad1');
  expect(screen.getByText('2 items')).toBeInTheDocument(); // the campaign and the ad
  vi.stubGlobal('confirm', () => false);
  fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
  expect(sent('PATCH', '/marketing/campaigns/k9')).toEqual([]); // said no
  vi.stubGlobal('confirm', () => true);
  fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
  await waitFor(() => expect(sent('PATCH', '/marketing/campaigns/k9')).toEqual([{ status: 'cancelled' }]));
});

const WA = { id: 'wa1', channel: 'whatsapp', display_name: 'Asha Salon', display_phone: '+91 79 4410', status: 'active' };

it('whatsapp: needs-you from real chats, autopilot makes the agent, give a chat to a teammate', async () => {
  Object.assign(routes, {
    '/marketing/summary': SUMMARY,
    '/marketing/conversations': [conv({ channel: 'whatsapp', contact_source: 'site:offer' })],
    '/marketing/channel-accounts': { results: [WA] },
    '/marketing/campaigns': { results: [{ id: 'k1', name: 'Diwali', kind: 'broadcast', status: 'draft', channel: 'whatsapp', body: 'Hi', counts: {}, scheduled_at: null, created_at: '2026-12-20T00:00:00Z' }] },
    '/members': { results: [{ id: 'm1', user_id: 'u2', display_name: 'Priya', email: '', role: 'staff', status: 'active' }] },
    '/tenant': { languages: ['gu', 'en'] },
  });
  render(<WhatsAppPage />);
  expect(await screen.findByText('Ravi needs help now')).toBeInTheDocument();
  expect(screen.getByText('Diwali is ready to send')).toBeInTheDocument();
  expect(screen.getByText('Website forms').closest('li')).toHaveTextContent('1');
  expect(await screen.findByRole('button', { name: 'ગુજરાતી', pressed: true })).toBeInTheDocument();
  fireEvent.change(await screen.findByLabelText('Give Ravi to'), { target: { value: 'u2' } });
  fireEvent.click(screen.getByRole('switch', { name: 'Reply to every new chat' }));
  fireEvent.click(screen.getByRole('button', { name: /Approve and send/ }));
  fireEvent.click(screen.getByRole('button', { name: 'हिंदी' }));
  await waitFor(() => expect(sent('POST', '/marketing/agents')).toEqual([{ kind: 'chat', name: 'WhatsApp agent', channel_account: 'wa1', enabled: true }]));
  expect(sent('PATCH', '/marketing/conversations/c1')).toEqual([{ assignee_user_id: 'u2' }]);
  await waitFor(() => expect(sent('POST', '/marketing/campaigns/k1/send')).toHaveLength(1));
  await waitFor(() => expect(sent('PATCH', '/tenant')).toEqual([{ languages: ['hi', 'gu', 'en'] }]));
});

it('bulk message: counts who agreed, saves the draft, sends it (demo)', async () => {
  location.hash = '#/whatsapp/new';
  Object.assign(routes, {
    '/marketing/channel-accounts': { results: [WA] },
    '/marketing/segments': { results: [{ id: 's1', name: 'VIP buyers', filter: { tags: ['vip'] } }] },
    '/marketing/segments/audience': { contacts: 10, agreed: 7, opted_out: 1 },
    '/marketing/campaigns': { id: 'k2', name: 'Offer', status: 'draft', channel: 'whatsapp', counts: {} },
    '/marketing/campaigns/k2/send': { id: 'k2', name: 'Offer', status: 'done', counts: { recipients: 7, skipped_no_consent: 3 } },
    '/tenant': { languages: ['en'] },
  });
  render(<WhatsAppPage mode="new" />);
  expect(await screen.findByText('7 people')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Audience'), { target: { value: 's1' } });
  await waitFor(() => expect(calls.some((c) => c.path.endsWith('/audience?channel=whatsapp&segment=s1'))).toBe(true));
  fireEvent.change(screen.getByLabelText('Name (only you see it)'), { target: { value: 'Offer' } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: '10% off' } });
  fireEvent.click(screen.getByRole('button', { name: /Approve and send/ }));
  expect(await screen.findByRole('status')).toHaveTextContent('7 queued, 3 skipped without consent. Demo: nothing was sent on WhatsApp.');
  expect(sent('POST', '/marketing/campaigns')).toEqual([{ kind: 'broadcast', name: 'Offer', channel_account: 'wa1', segment: 's1', template: null, body: '10% off', variables: [], scheduled_at: null }]);
});

const IG = { id: 'ig1', channel: 'instagram', display_name: '@asha', display_phone: '', status: 'active' };
const FB = { id: 'fb1', channel: 'facebook', display_name: 'Asha Salon', display_phone: '', status: 'active' };

it('social: approve, reject, edit targets, new post, week arrows', async () => {
  const at = new Date(); at.setHours(11, 0, 0, 0);
  const post = { id: 'p1', body: 'Diwali offer', scheduled_at: at.toISOString(), status: 'draft', ai_generated: true,
    targets: [{ id: 't1', channel_account: 'ig1', channel: 'instagram', status: 'pending', metrics: { likes: 9, reach: 120 } }] };
  Object.assign(routes, {
    '/marketing/summary': SUMMARY,
    '/marketing/channel-accounts': { results: [IG, FB] },
    '/marketing/posts': (m: string) => (m === 'POST' ? { ...post, id: 'p2', targets: [] } : { results: [post] }),
    '/marketing/posts/p1': post,
  });
  render(<Social />);
  expect(await screen.findByText('Diwali offer')).toBeInTheDocument();
  expect(screen.getByText('9 likes · 120 reach')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
  await waitFor(() => expect(sent('PATCH', '/marketing/posts/p1')).toEqual([{ status: 'scheduled' }]));
  expect(calls.some((c) => c.method === 'DELETE' && c.path === '/marketing/posts/p1')).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Edit' })); // move it off Instagram, onto Facebook
  const edit = within(await screen.findByRole('dialog', { name: 'Edit post' }));
  fireEvent.click(edit.getByLabelText(/Instagram/));
  fireEvent.click(edit.getByLabelText(/Facebook/));
  fireEvent.click(edit.getByRole('button', { name: 'Save draft' }));
  await waitFor(() => expect(sent('POST', '/marketing/post-targets')).toEqual([{ post: 'p1', channel_account: 'fb1' }]));
  expect(calls.some((c) => c.method === 'DELETE' && c.path === '/marketing/post-targets/t1')).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Create post' }));
  const dlg = within(await screen.findByRole('dialog', { name: 'Create post' }));
  fireEvent.change(dlg.getByLabelText('Post'), { target: { value: 'New hours' } });
  fireEvent.click(dlg.getByRole('button', { name: 'Save draft' }));
  await waitFor(() => expect(sent('POST', '/marketing/post-targets')).toHaveLength(3)); // both accounts ticked by default
  expect(sent('POST', '/marketing/posts')[0]).toMatchObject({ body: 'New hours', status: 'draft' });

  fireEvent.click(screen.getAllByRole('button', { name: /^Plan a post on/ })[0]); // today's column
  const planned = within(await screen.findByRole('dialog', { name: 'Create post' }));
  const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  expect(planned.getByLabelText('Goes live on')).toHaveValue(`${day}T10:00`);
  fireEvent.click(planned.getByRole('button', { name: 'Cancel' }));

  expect(screen.getByRole('button', { name: 'Today' })).toBeDisabled();
  const before = calls.filter((c) => c.path.startsWith('/marketing/posts?')).length;
  fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
  await waitFor(() => expect(calls.filter((c) => c.path.startsWith('/marketing/posts?')).length).toBeGreaterThan(before));
  fireEvent.click(screen.getByRole('button', { name: 'Today' }));
  expect(screen.getByRole('button', { name: 'Today' })).toBeDisabled();
  expect(screen.getByRole('note')).toHaveTextContent('Instagram, Facebook and LinkedIn are not published yet');
});

it('email: new sequence, add, edit and remove a step, turn it on', async () => {
  const seq = { id: 'q1', name: 'Follow-up', trigger: 'crm.lead_created', is_active: false, enrolled: 0, active: 0, stopped: 0,
    steps: [{ id: 's1', position: 1, delay_minutes: 0, subject: 'Thanks', body: 'Hi', stop_on_reply: true }] };
  Object.assign(routes, {
    '/marketing/summary': SUMMARY,
    '/marketing/channel-accounts': { results: [{ id: 'm1', channel: 'email', display_name: 'asha@gmail.com', display_phone: '', status: 'active' }] },
    '/marketing/sequences': (m: string) => (m === 'POST' ? { ...seq, id: 'q2', steps: [] } : { results: [seq] }),
  });
  render(<Email />);
  fireEvent.click(await screen.findByRole('button', { name: 'Turn on' }));
  await waitFor(() => expect(sent('PATCH', '/marketing/sequences/q1')).toEqual([{ is_active: true }]));
  fireEvent.click(screen.getByRole('button', { name: 'Remove step 1' }));
  fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Still keen?' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'A slot opened up' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add email' }));
  await waitFor(() => expect(sent('POST', '/marketing/sequence-steps')).toEqual([{
    sequence: 'q1', position: 2, delay_minutes: 2 * 1440, channel_account: 'm1', subject: 'Still keen?', body: 'A slot opened up', stop_on_reply: true }]));
  expect(calls.some((c) => c.method === 'DELETE' && c.path === '/marketing/sequence-steps/s1')).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Edit step 1' }));
  const row = within(screen.getByRole('button', { name: 'Save email' }).closest('li')!);
  expect(row.getByLabelText('Subject')).toHaveValue('Thanks');
  fireEvent.change(row.getByLabelText('Day'), { target: { value: '1' } });
  fireEvent.change(row.getByLabelText('Subject'), { target: { value: 'Thanks again' } });
  fireEvent.click(row.getByRole('button', { name: 'Save email' }));
  await waitFor(() => expect(sent('PATCH', '/marketing/sequence-steps/s1')).toEqual([{ delay_minutes: 1440, subject: 'Thanks again', body: 'Hi' }]));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Save email' })).not.toBeInTheDocument());

  fireEvent.click(screen.getByRole('button', { name: 'New sequence' }));
  const dlg = within(await screen.findByRole('dialog', { name: 'New sequence' }));
  fireEvent.change(dlg.getByLabelText('Name'), { target: { value: 'Quote chase' } });
  fireEvent.click(dlg.getByRole('button', { name: 'Create' }));
  await waitFor(() => expect(sent('POST', '/marketing/sequences')).toEqual([{ name: 'Quote chase', trigger: 'crm.lead_created', is_active: false }]));
});

it('ai calls: outcome filter, search, train links to AI training, call a list counts who agreed', async () => {
  Object.assign(routes, {
    '/marketing/summary': SUMMARY,
    '/marketing/segments/audience': { contacts: 12, agreed: 5, opted_out: 2 },
  });
  render(<AiCalls />);
  fireEvent.change(await screen.findByRole('combobox', { name: /Outcome/ }), { target: { value: 'meeting_booked' } });
  await waitFor(() => expect(calls.some((c) => c.path.startsWith('/marketing/calls?') && c.path.includes('outcome=meeting_booked'))).toBe(true));

  fireEvent.change(screen.getByLabelText('Search calls'), { target: { value: 'Ravi' } });
  await waitFor(() => expect(calls.some((c) => c.path.includes('outcome=meeting_booked&q=Ravi'))).toBe(true)); // after typing stops
  expect(screen.getByRole('link', { name: 'Train agent' })).toHaveAttribute('href', '#/ai-training?tab=voice');

  fireEvent.click(screen.getByRole('button', { name: 'Call a list' }));
  const list = within(await screen.findByRole('dialog', { name: 'Call a list' }));
  expect(await list.findByText('5 of 12 agreed to calls, 2 said no.')).toBeInTheDocument();
  fireEvent.click(list.getByRole('button', { name: 'Call 5 people' }));
  expect(list.getByRole('status')).toHaveTextContent('Demo: no calls were placed');
});

it('ads: new draft, edit words and approve', async () => {
  const ad = (status: string) => ({ id: 'a1', name: 'Book a visit · 5 km', status, channel: 'google_ads', goal: 'more_patients', radius_km: 5,
    monthly_budget_paise: 0, spec: { headlines: ['Asha Salon', 'Haircut in Surat'], descriptions: ['Easy booking'], keywords: ['haircut surat'] },
    approved_at: null, started_at: null, created_at: '2026-12-24T00:00:00Z', external_id: '' });
  Object.assign(routes, {
    '/marketing/ad-campaigns': (m: string) => (m === 'POST' ? ad('draft') : { results: [ad('draft')] }),
    '/stats': { spend_paise: 120000, leads: 4, booked: 1, cost_per_patient_paise: 120000, budget_paise: 1000000, fee_paise: 150000 },
  });
  const { unmount } = render(<Ads />);
  fireEvent.click(await screen.findByRole('button', { name: 'New ad' }));
  const dlg = within(await screen.findByRole('dialog', { name: 'New ad' }));
  fireEvent.change(dlg.getByLabelText(/Services/), { target: { value: 'Haircut, Facial' } });
  fireEvent.click(dlg.getByRole('button', { name: 'Write my ad' }));
  await waitFor(() => expect(sent('POST', '/marketing/ad-campaigns')).toEqual([{ platform: 'google_ads', goal: 'more_patients', radius_km: 5, services: ['Haircut', 'Facial'] }]));

  fireEvent.change(await screen.findByLabelText(/Headlines/), { target: { value: 'Asha Salon\nHaircut in Surat\n\nWalk in today' } });
  fireEvent.click(screen.getByRole('button', { name: 'Approve this ad' }));
  await waitFor(() => expect(sent('POST', '/a1/approve')).toEqual([{ headlines: ['Asha Salon', 'Haircut in Surat', 'Walk in today'], descriptions: ['Easy booking'], keywords: ['haircut surat'] }]));
  unmount();
});

it('ads: start with a budget, then pause a live ad', async () => {
  let status = 'approved';
  const ad = () => ({ id: 'a1', name: 'Ad', status, channel: 'google_ads', goal: '', radius_km: 5, monthly_budget_paise: 0, spec: {},
    approved_at: null, started_at: null, created_at: '2026-12-24T00:00:00Z', external_id: '' });
  Object.assign(routes, { '/marketing/ad-campaigns': () => ({ results: [ad()] }), '/stats': { spend_paise: 120000, leads: 4, booked: 1, cost_per_patient_paise: 120000, budget_paise: 1000000, fee_paise: 150000 } });
  const r = render(<Ads />);
  fireEvent.click(await screen.findByRole('button', { name: 'Start the ad' }));
  await waitFor(() => expect(sent('POST', '/a1/start')).toEqual([{ monthly_budget_paise: 10_000_00 }]));
  r.unmount();
  status = 'live';
  render(<Ads />);
  expect(await screen.findByText('Enquiries')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  await waitFor(() => expect(sent('POST', '/a1/pause')).toEqual([{}]));
});

it('ads on Google: needs a landing page, asks before spending, changes the budget', async () => {
  let status = 'approved';
  const ad = () => ({ id: 'a1', name: 'Ad', status, channel: 'google_ads', goal: '', radius_km: 5, monthly_budget_paise: status === 'live' ? 10_000_00 : 0,
    spec: status === 'live' ? { google: { campaign: 'customers/222/campaigns/1' }, google_review: { approval: 'DISAPPROVED', strength: 'POOR', problems: ['HEALTH_CLAIMS'] } } : {},
    approved_at: null, started_at: null, created_at: '2026-12-24T00:00:00Z', external_id: status === 'live' ? 'customers/222/campaigns/1' : '',
    final_url: status === 'live' ? 'https://asha.in' : '', to_google: true });
  Object.assign(routes, { '/marketing/ad-campaigns': () => ({ results: [ad()] }), '/stats': { spend_paise: 0, leads: 0, booked: 0, cost_per_patient_paise: null, budget_paise: 1000000, fee_paise: 150000 },
    '/history': { error: '', changes: [{ at: '2026-12-23T09:00:00', where: 'raas', by: 'Autopilot', change: 'paused', detail: 'monthly budget used' },
      { at: '2026-12-23T10:00:00', where: 'google', by: 'owner@clinic.example', change: 'update campaign budget', detail: 'amountMicros' }] },
    '/ad-metrics': { results: [{ day: new Date().toLocaleDateString('en-CA'), clicks: 4, spend_paise: 32000, conversions: 1 }] },
    '/a1/google': { keywords: [{ resource: 'k1', text: 'root canal surat', match: 'PHRASE', status: 'ENABLED' }], blocked: [], schedule: [],
      searches: [{ text: 'dentist jobs', status: 'NONE', clicks: 6, spend_paise: 42000, conversions: 0 }],
      bidding: { strategy: 'maximize_conversions', target_cpa_paise: 0, max_cpc_paise: 0 } } });
  const r = render(<Ads />);
  const start = await screen.findByRole('button', { name: 'Start on Google' });
  expect(start).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Page the ad opens'), { target: { value: 'https://asha.in' } });
  vi.stubGlobal('confirm', () => false);
  fireEvent.click(start);
  expect(sent('POST', '/a1/start')).toEqual([]);
  vi.stubGlobal('confirm', () => true);
  fireEvent.click(start);
  await waitFor(() => expect(sent('POST', '/a1/start')).toEqual([{ monthly_budget_paise: 10_000_00, final_url: 'https://asha.in' }]));
  r.unmount();
  status = 'live';
  render(<Ads />);
  expect(await screen.findByText(/On your Google Ads account/)).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent("Stopped by Google · Ad strength: poor · Google's reasons: health claims");
  expect(await screen.findByText('Changes (2)')).toBeInTheDocument();
  expect(screen.getByText(/owner@clinic.example on Google/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('New budget a month'), { target: { value: String(15_000_00) } });
  fireEvent.click(screen.getByRole('button', { name: 'Change budget' }));
  await waitFor(() => expect(sent('POST', '/a1/budget')).toEqual([{ monthly_budget_paise: 15_000_00 }]));

  expect(screen.getByRole('img', { name: 'Spent a day, last 30 days' })).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: 'Block this search' }));
  await waitFor(() => expect(sent('POST', '/a1/google')).toEqual([{ block: 'dentist jobs' }]));
  fireEvent.change(screen.getByLabelText('Bidding'), { target: { value: 'target_cpa' } });
  fireEvent.change(screen.getByLabelText('Cost per enquiry (₹)'), { target: { value: '450' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save bidding' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sat' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save days and hours' }));
  await waitFor(() => expect(sent('POST', '/a1/google').slice(1)).toEqual([
    { bidding: 'target_cpa', target_cpa_paise: 45000, max_cpc_paise: 0 }, { schedule: { days: ['SATURDAY'], from: 9, to: 21 } }]));
});

it('templates: SMS needs a DLT id, submit marks it pending, delete', async () => {
  Object.assign(routes, {
    '/marketing/channel-accounts': { results: [WA, { id: 'sms1', channel: 'sms', display_name: 'ASHASL', display_phone: '', status: 'active' }] },
    '/marketing/templates': { results: [{ id: 'tp1', channel_account: 'wa1', name: 'reminder', language: 'en', category: 'utility', body: 'Hi {{1}}', variables: ['{{1}}'], provider_status: 'draft', dlt_template_id: '' }] },
  });
  render(<Templates />);
  fireEvent.click(await screen.findByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(sent('PATCH', '/marketing/templates/tp1')).toEqual([{ provider_status: 'pending' }]));
  fireEvent.click(screen.getByRole('button', { name: 'Delete reminder' }));
  await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/marketing/templates/tp1')).toBe(true));

  fireEvent.click(screen.getByRole('button', { name: 'New template' }));
  const dlg = within(await screen.findByRole('dialog', { name: 'New template' }));
  fireEvent.change(dlg.getByLabelText('Send from'), { target: { value: 'sms1' } });
  fireEvent.change(dlg.getByLabelText('Name'), { target: { value: 'offer' } });
  const msg = dlg.getByLabelText('Message');
  fireEvent.change(msg, { target: { value: 'Hi ' } });
  fireEvent.click(dlg.getByRole('button', { name: '+ Name' }));
  fireEvent.change(msg, { target: { value: 'Hi {{1}}, ' } });
  fireEvent.click(dlg.getByRole('button', { name: '+ Amount' }));
  fireEvent.change(msg, { target: { value: 'Hi {{1}}, {{2}} off' } });
  expect(dlg.getByLabelText('Message preview')).toHaveTextContent('Hi Ravi, ₹1,500 off');
  expect(dlg.getByRole('button', { name: 'Save' })).toBeDisabled(); // no DLT id yet
  fireEvent.change(dlg.getByLabelText(/DLT template id/), { target: { value: '1107000000001' } });
  fireEvent.click(dlg.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('POST', '/marketing/templates')).toEqual([{ channel_account: 'sms1', name: 'offer', language: 'en', category: 'marketing',
    body: 'Hi {{1}}, {{2}} off', dlt_template_id: '1107000000001', variables: ['Name', 'Amount'] }]));
});

it('audience: list counts per channel, new list filter, record a yes', async () => {
  Object.assign(routes, {
    '/marketing/segments': { results: [{ id: 's1', name: 'VIP', filter: { tags: ['vip'], lifecycle_stage: ['won'] } }] },
    '/marketing/segments/audience': { contacts: 9, agreed: 4, opted_out: 1 },
    '/marketing/consents': { results: [{ id: 'cn1', contact: 'k1', contact_name: 'Ravi', channel: 'whatsapp', status: 'opted_out', source: 'webhook', evidence: 'STOP', captured_at: '2026-12-24T10:00:00Z' }] },
    '/contacts': { results: [{ id: 'k2', name: 'Meena', phone: '+919800000001' }] },
  });
  render(<Audience />);
  expect(await screen.findByText('Won, tagged vip')).toBeInTheDocument();
  expect(screen.getByText('STOP')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Channel'), { target: { value: 'sms' } });
  await waitFor(() => expect(calls.some((c) => c.path === '/marketing/segments/audience?channel=sms&segment=s1')).toBe(true));

  fireEvent.click(screen.getByRole('button', { name: 'New list' }));
  const dlg = within(await screen.findByRole('dialog', { name: 'New list' }));
  fireEvent.change(dlg.getByLabelText('Name'), { target: { value: 'Instagram leads' } });
  fireEvent.click(dlg.getByLabelText('Instagram'));
  fireEvent.click(dlg.getByLabelText('New'));
  fireEvent.click(dlg.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('POST', '/marketing/segments')).toEqual([{ name: 'Instagram leads', filter: { source: ['instagram'], lifecycle_stage: ['new'], tags: [] } }]));

  fireEvent.click(screen.getByRole('button', { name: 'Record a yes or no' }));
  const rec = within(await screen.findByRole('dialog', { name: 'Record a yes or no' }));
  fireEvent.change(rec.getByLabelText('Find the person'), { target: { value: 'Me' } });
  fireEvent.click(await rec.findByRole('button', { name: /Meena/ }));
  fireEvent.change(rec.getByLabelText(/How you know/), { target: { value: 'Said yes at the counter' } });
  fireEvent.click(rec.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('POST', '/marketing/consents')).toEqual([{ channel: 'sms', status: 'opted_in', source: 'staff', evidence: 'Said yes at the counter', contact: 'k2' }]));
});

const HOME = { id: 'pg1', slug: 'asha-salon', kind: 'landing', title: 'Asha Salon', published: false, updated_at: '2026-12-24T09:00:00Z',
  content: { headline: 'Hair and skin', tagline: 'Surat', sections: [
    { id: 'about', title: 'About us', body: 'Since 2010', on: true }, { id: 'services', title: 'What we offer', body: 'Haircut', on: true }] } };

it('website: no page offers create; a page shows its preview and waiting domain', async () => {
  Object.assign(routes, { '/marketing/summary': SUMMARY, '/sites/pages': { results: [] } });
  const r = render(<Website />);
  expect(await screen.findByRole('link', { name: 'Create my website' })).toHaveAttribute('href', '#/website-create');
  r.unmount();
  Object.assign(routes, { '/sites/pages': { results: [{ ...HOME, content: { ...HOME.content, domain: { name: 'asha.in', status: 'pending' } } }] } });
  render(<Website />);
  expect(await screen.findByText('Hair and skin')).toBeInTheDocument();
  expect(screen.getByText('Not live')).toBeInTheDocument();
  expect(screen.getByText(/asha\.in: waiting to connect/)).toBeInTheDocument();
});

it('website edit: words, hide and move a section, add one, save, make live', async () => {
  Object.assign(routes, { '/sites/pages': { results: [HOME] } });
  render(<WebsiteEdit />);
  fireEvent.change(await screen.findByLabelText('Offer banner (leave empty for none)'), { target: { value: '10% off' } });
  expect(screen.getAllByText('10% off').length).toBeGreaterThan(0); // the preview follows
  fireEvent.click(screen.getByRole('switch', { name: 'Show About us' }));
  fireEvent.click(screen.getByRole('button', { name: 'Move What we offer up' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add a section' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('PATCH', '/sites/pages/pg1')).toHaveLength(1));
  const body = sent('PATCH', '/sites/pages/pg1')[0] as { content: { offer: string; sections: { title: string; on: boolean }[] } };
  expect(body.content.offer).toBe('10% off');
  expect(body.content.sections.map((x) => [x.title, x.on])).toEqual([['What we offer', true], ['About us', false], ['New section', true]]);
  fireEvent.click(screen.getByRole('button', { name: 'Make live' }));
  await waitFor(() => expect(sent('PATCH', '/sites/pages/pg1')[1]).toMatchObject({ published: true }));
});

it('website domain and create', async () => {
  Object.assign(routes, { '/sites/pages': (m: string) => (m === 'POST' ? HOME : { results: [HOME] }) });
  const r = render(<WebsiteDomain />);
  fireEvent.change(await screen.findByLabelText('Your domain'), { target: { value: 'asha.in' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save domain' }));
  await waitFor(() => expect(sent('PATCH', '/sites/pages/pg1')).toEqual([{ content: { ...HOME.content, domain: { name: 'asha.in' } } }]));
  r.unmount();

  render(<WebsiteCreate />);
  expect(screen.getByLabelText(/Page name/)).toHaveValue('asha-salon');
  fireEvent.click(screen.getByRole('button', { name: 'Build my website' }));
  await waitFor(() => expect(sent('POST', '/sites/forms')).toHaveLength(1));
  expect(sent('POST', '/sites/pages')[0]).toMatchObject({ slug: 'asha-salon', kind: 'landing', title: 'Asha Salon', published: false });
  expect(sent('POST', '/sites/forms')[0]).toMatchObject({ page: 'pg1' });
  expect(location.hash).toBe('#/website-edit');
});

it('website forms: add a question, move and remove one; name and phone stay', async () => {
  const fields = [{ key: 'name', label: 'Name', type: 'text', required: true, maps_to: 'contact.name' },
    { key: 'phone', label: 'Phone', type: 'phone', required: true, maps_to: 'contact.phone' },
    { key: 'city', label: 'City', type: 'text', required: false, maps_to: '' }];
  Object.assign(routes, { '/marketing/summary': SUMMARY, '/sites/forms': { results: [{ id: 'f1', page: 'pg1', fields }] } });
  render(<WebsiteForms />);
  expect(await screen.findByRole('button', { name: 'Remove City' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Remove Name' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('New question'), { target: { value: 'Best time to call?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  await waitFor(() => expect(sent('PATCH', '/sites/forms/f1')).toHaveLength(1));
  expect((sent('PATCH', '/sites/forms/f1')[0] as { fields: { key: string }[] }).fields.map((f) => f.key)).toEqual(['name', 'phone', 'city', 'best_time_to_call']);
  fireEvent.click(screen.getByRole('button', { name: 'Move City up' }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove City' }));
  await waitFor(() => expect(sent('PATCH', '/sites/forms/f1')).toHaveLength(3));
  const keys = (i: number) => (sent('PATCH', '/sites/forms/f1')[i] as { fields: { key: string }[] }).fields.map((f) => f.key);
  expect([keys(1), keys(2)]).toEqual([['name', 'city', 'phone'], ['name', 'phone']]);
  fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
  expect(screen.getByRole('form', { name: 'Form preview' })).toBeInTheDocument();
});

it('ai training: new agent gets the standard words; edits save the lists and the handover toggle', async () => {
  let agents: unknown[] = [];
  Object.assign(routes, {
    '/marketing/channel-accounts': { results: [WA] },
    '/marketing/agents': () => ({ results: agents }),
  });
  render(<AiTraining />);
  const urgent = await screen.findByLabelText(/Urgent words/);
  expect(urgent).toHaveValue('swelling, bleeding, severe pain, breathing, accident, faint, unconscious, chest pain');
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Facts it can use/), { target: { value: 'Open 10 to 7' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('POST', '/marketing/agents')).toHaveLength(1));
  expect(sent('POST', '/marketing/agents')[0]).toMatchObject({
    kind: 'chat', channel_account: 'wa1', knowledge: 'Open 10 to 7',
    handover_rules: { urgent_words: expect.arrayContaining(['chest pain']), staff_words: expect.arrayContaining(['refund']), handover: true },
  });

  cleanup();
  agents = [{ id: 'a1', kind: 'chat', channel_account: 'wa1', name: 'Bot', instructions: '', knowledge: '', tone: '', language: 'en',
    handover_rules: { urgent_words: ['loose tooth'], staff_words: ['discount'], reply: true }, enabled: true }];
  render(<AiTraining />);
  expect(await screen.findByLabelText(/Urgent words/)).toHaveValue('loose tooth');
  fireEvent.change(screen.getByLabelText(/Urgent words/), { target: { value: ' ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Keep at least one urgent word.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Urgent words/), { target: { value: 'loose tooth, pus' } });
  fireEvent.click(screen.getByRole('switch', { name: 'Hand over on staff words' }));
  expect(screen.getByLabelText(/Staff words/)).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('PATCH', '/marketing/agents/a1')).toHaveLength(1));
  expect(sent('PATCH', '/marketing/agents/a1')[0]).toMatchObject({
    handover_rules: { urgent_words: ['loose tooth', 'pus'], staff_words: ['discount'], handover: false, reply: true },
  });
  expect(await screen.findByRole('status')).toHaveTextContent('Saved');

  agents = []; // no calling agent yet (the fake API ignores ?kind=)
  fireEvent.click(screen.getByRole('button', { name: 'Voice calls' })); // the calling agent lives here too
  expect(screen.queryByLabelText(/Urgent words/)).not.toBeInTheDocument();
  fireEvent.change(await screen.findByLabelText(/Script/), { target: { value: 'Ask for a good time to visit' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('POST', '/marketing/agents')).toHaveLength(2));
  expect(sent('POST', '/marketing/agents')[1]).toEqual({
    kind: 'voice', name: 'Calling agent', tone: 'Warm and short', language: 'hi', instructions: 'Ask for a good time to visit', knowledge: '' });
});

it('contacts: ask a customer for a Google review; clinics have no such button', async () => {
  routes['/contacts'] = { results: [{ id: 'k1', name: 'Ravi', phone: '+919812345678', email: '', lifecycle_stage: 'customer', created_at: '2026-12-01T10:00:00Z' }] };
  routes['/marketing/review-requests'] = { message: 'm1', body: '...' };
  render(<Contacts />);
  fireEvent.click(await screen.findByRole('button', { name: 'Ask for a review' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Review link queued on WhatsApp');
  expect(sent('POST', '/marketing/review-requests')).toEqual([{ contact: 'k1' }]);
  cleanup();
  openTenant({ id: 't2', name: 'Smile Dental', city: 'Surat', role: 'owner', display_name: 'Dr Shah', industry: 'clinic' }, 'u1');
  render(<Contacts />);
  expect(await screen.findByText('Ravi')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Ask for a review' })).not.toBeInTheDocument();
});

it('chatbot: a keyword reply with buttons and handover', async () => {
  Object.assign(routes, { '/marketing/channel-accounts': { results: [{ id: 'wa1', channel: 'whatsapp', display_name: 'Asha Salon', display_phone: '+91 98123 00000', status: 'active' }] } });
  render(<Chatbot />);
  fireEvent.click(await screen.findByRole('button', { name: 'New reply' }));
  fireEvent.change(screen.getByLabelText('Words, separated by commas'), { target: { value: 'price, rate' } });
  fireEvent.change(screen.getByLabelText('Reply'), { target: { value: 'Haircut from 300.' } });
  fireEvent.change(screen.getByLabelText('Button 1'), { target: { value: 'Book now' } });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent('POST', '/marketing/bot-replies')).toEqual([
    { channel_account: 'wa1', trigger: 'keyword', keywords: ['price', 'rate'], body: 'Haircut from 300.', buttons: ['Book now'], handover: true, position: 0 }]));
});

it('whatsapp: connect a test number with ids from the Meta app', async () => {
  Object.assign(routes, { '/marketing/summary': SUMMARY, '/marketing/conversations': [],
    '/marketing/whatsapp/status': { missing: [], app_id: '', config_id: '', graph_version: 'v27.0', webhook_url: '', numbers: [] } });
  render(<WhatsAppPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Connect with ids from the Meta app' }));
  fireEvent.change(screen.getByLabelText('WhatsApp Business Account id'), { target: { value: '999' } });
  fireEvent.change(screen.getByLabelText('Phone number id'), { target: { value: '111' } });
  fireEvent.change(screen.getByLabelText('Access token'), { target: { value: 'tok' } });
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  await waitFor(() => expect(sent('POST', '/marketing/whatsapp/connect')).toEqual([{ waba_id: '999', phone_number_id: '111', access_token: 'tok' }]));
});

it('inbox: after 24 hours a WhatsApp chat sends an approved template with its values', async () => {
  Object.assign(routes, {
    '/marketing/templates': { results: [{ id: 'tp1', name: 'follow_up', body: 'Hi {{1}}, still keen?', variables: ['Name'], provider_status: 'approved' }] },
    '/marketing/conversations': [conv({ channel: 'whatsapp', channel_account: 'wa1', handover_reason: '', urgent_at: null, last_inbound_at: '2026-12-01T10:00:00Z' })],
  });
  render(<Inbox />);
  fireEvent.click(await screen.findByText('Ravi'));
  expect(await screen.findByText(/last wrote more than 24 hours ago/)).toBeInTheDocument();
  fireEvent.change(await screen.findByLabelText('Use a template'), { target: { value: 'tp1' } });
  expect(screen.getByLabelText('Name')).toHaveValue('{name}');
  fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));
  await waitFor(() => expect(sent('POST', '/marketing/conversations/c1/messages')).toEqual([{ template: 'tp1', params: ['{name}'] }]));
});
