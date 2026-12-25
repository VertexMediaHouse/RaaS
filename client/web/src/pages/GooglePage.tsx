import { ArrowRight, Camera, Check, ExternalLink, Globe, Phone, RefreshCw, Star, Unplug, Zap } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, isOfflineDemo } from '../api';
import { CustomerLang, PageHeader, RaasMark, ToggleSwitch } from '../ui';
import GoogleHealth from './GoogleHealth';
import GoogleProfile from './GoogleProfile';

type AutopilotState = { reviews: boolean; posts: boolean; ads: boolean; profile: boolean };

type GoogleStatus = {
  configured: boolean;
  missing_env: string[];
  connected: boolean;
  email: string;
  gbp_accounts: { name: string; accountName?: string }[];
  gbp_locations: { name: string; title?: string }[];
  gbp_error?: string;
  selected_gbp_location: string;
  selected_ads_customer_id: string;
  selected_ads_customer_name: string;
  monthly_budget_inr: number;
  autopilot: AutopilotState;
};

type AdsAccounts = { accounts: { id: string; name: string }[]; error: string };

type GoogleAnalytics = {
  source: 'live' | 'disconnected';
  gbp_performance?: {
    website_clicks: number;
    call_clicks: number;
    direction_requests: number;
    impressions_search: number;
    impressions_maps: number;
  } | null;
  profile?: {
    title: string;
    category: string;
    phone: string;
    address: string;
    website: string;
    hours: string;
    open_status: string;
    maps_uri: string;
    review_uri: string;
  } | null;
  reviews?: { name: string; reviewer: string; rating: string; comment: string; reply: string; create_time: string }[];
  review_count?: number;
  average_rating?: number | null;
  ads_summary?: {
    impressions: number;
    clicks: number;
    spend_inr: number;
    enquiries: number;
    cost_per_enquiry: number;
    campaigns: { id: string; name: string; status: string; daily_budget_inr?: number; impressions: number; clicks: number; spend_inr: number; conversions: number }[];
  } | null;
  errors?: string[];
};

const adsLabel = (a: { id: string; name: string }) => {
  const id = a.id.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3'); // as Google Ads shows it
  return a.name ? `${a.name} (${id})` : id;
};

// Sample data, shown only while no Google account is connected.
const DEMO_REVIEW = { name: '', reviewer: 'Ramesh K', stars: 2, when: '1 hour ago', comment: 'Products are good but delivery was 3 days late. Nobody informed me.' };
const DEMO_REPLY = 'Sorry, Ramesh. You should have heard from us before the delay. Mehul from our team will call you today to make it right.';

const AGENT_WEEK = [
  { title: 'Replied to 12 good reviews', sub: 'Within an hour of each review' },
  { title: 'Posted 2 updates and 3 new photos', sub: 'Christmas offer, new 1 L flask' },
  { title: 'Asked 18 customers for a review', sub: 'WhatsApp sent 2 days after delivery · 6 left one' },
  { title: 'Stopped paying for 4 useless searches', sub: '“bottle company jobs”, “second hand flask”… saved ₹1,900' },
  { title: 'Put more money on your best search', sub: '“steel bottle with logo” brings enquiries at ₹212' },
  { title: 'Added Christmas week opening hours', sub: 'So nobody finds you closed' },
];

const GOOGLE_LEADS = [
  { who: 'Hetal Joshi', when: 'today, 11:20', how: 'Call', about: '400 bottles with logo', to: 'Priya S.' },
  { who: 'Vivek Rao', when: 'today, 9:48', how: 'WhatsApp', about: 'Price for 120 pans', to: 'Mehul J.' },
  { who: 'Ananya Hotels', when: 'yesterday', how: 'Form', about: 'Monthly kitchen supply', to: 'Priya S.' },
  { who: 'Kiran Mehta', when: 'yesterday', how: 'Call', about: 'Dealer rates', to: 'Mehul J.' },
  { who: 'Pooja Nair', when: '16 Dec', how: 'WhatsApp', about: 'Branded flasks · 200', to: 'AI agent' },
];

const STARS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }; // as the reviews API names them
const rupees = (n: number | null | undefined) => (n == null ? '—' : `₹${n.toLocaleString('en-IN')}`);

export default function GooglePage() {
  const [setupMode, setSetupMode] = useState(() => location.hash.includes('connected=1')); // back from Google: pick the accounts next
  const [status, setStatus] = useState<GoogleStatus | null>(null);
  const [ads, setAds] = useState<AdsAccounts | null>(null); // null while loading
  const [analytics, setAnalytics] = useState<GoogleAnalytics | null>(null);
  const [toggles, setToggles] = useState<AutopilotState>({ reviews: true, posts: true, ads: true, profile: true });
  const [budget, setBudget] = useState(15000);
  const [editingBudget, setEditingBudget] = useState(false);
  const [reviewPosted, setReviewPosted] = useState(false);
  const [draft, setDraft] = useState<string | null>(null); // null until edited
  const [notice, setNotice] = useState<string | null>(null);
  const [editProfile, setEditProfile] = useState(false);

  const loadGoogle = useCallback(async () => {
    if (isOfflineDemo()) return;
    try {
      const s = await api<GoogleStatus>('/marketing/google/status');
      setStatus(s);
      setToggles(s.autopilot);
      setBudget(s.monthly_budget_inr || 15000);
      if (s.connected) {
        setAnalytics(
          await api<GoogleAnalytics>('/marketing/google/analytics?days=30').catch((e: Error) => ({ source: 'live' as const, errors: [e.message] })),
        );
      } else {
        setAnalytics(null);
      }
    } catch (e) {
      setNotice((e as Error).message);
    }
  }, []);

  useEffect(() => {
    loadGoogle();
  }, [loadGoogle]);

  const connected = !!status?.connected;
  useEffect(() => {
    if (!setupMode || !connected) return;
    setAds(null);
    api<AdsAccounts>('/marketing/google/ads-accounts')
      .then(setAds)
      .catch((e: Error) => setAds({ accounts: [], error: e.message }));
  }, [setupMode, connected]);

  const connectGoogle = async () => {
    setNotice(null);
    if (isOfflineDemo()) {
      setNotice('Start the Django API server and set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env to launch live Google OAuth.');
      return;
    }
    try {
      const res = await api<{ configured: boolean; auth_url?: string; message?: string }>('/marketing/google/oauth/start');
      if (res.auth_url) {
        window.location.href = res.auth_url;
      } else {
        setNotice(res.message ?? 'Google OAuth is not configured yet.');
      }
    } catch (e) {
      setNotice((e as Error).message);
    }
  };

  useEffect(() => {
    // From signup step 3: go straight to Google's consent screen instead of the sample page.
    if (location.hash.includes('connect=1')) connectGoogle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveConfig = async (patch: Record<string, unknown>) => {
    if (isOfflineDemo() || !status?.connected) return;
    setNotice(null);
    try {
      await api('/marketing/google/config', { method: 'POST', body: patch });
    } catch (e) {
      setNotice((e as Error).message);
    }
    await loadGoogle();
  };

  const updateToggle = (key: keyof AutopilotState, val: boolean) => {
    const next = { ...toggles, [key]: val };
    setToggles(next);
    saveConfig({ autopilot: next });
  };

  const disconnectGoogle = async () => {
    if (!isOfflineDemo()) {
      await api('/marketing/google/disconnect', { method: 'POST' });
      await loadGoogle();
    }
  };

  const postReviewReply = async () => {
    if (demo) return setReviewPosted(true);
    if (!review) return;
    try {
      await api('/marketing/google/reviews/reply', { method: 'POST', body: { review_name: review.name, comment: reply.trim() } });
    } catch (e) {
      return setNotice((e as Error).message);
    }
    setDraft(null);
    await loadGoogle(); // brings the next review without a reply
  };

  // Connected shows only what Google returned; not connected shows only sample data. Neither until we know which.
  const demo = isOfflineDemo() || status?.connected === false;
  const ready = demo || !!analytics;
  const liveAds = analytics?.ads_summary;
  const liveGbp = analytics?.gbp_performance;
  const enquiries = demo ? 52 : (liveAds?.enquiries ?? (liveGbp ? liveGbp.call_clicks + liveGbp.website_clicks : null));
  const spendInr = demo ? 6400 : liveAds?.spend_inr;
  const cpeInr = demo ? 123 : liveAds?.cost_per_enquiry || null; // 0 means no enquiries to divide by
  const waiting = analytics?.reviews?.find((r) => !r.reply);
  const review = demo
    ? DEMO_REVIEW
    : waiting && {
        ...waiting,
        stars: STARS[waiting.rating] ?? 0,
        when: waiting.create_time && new Date(waiting.create_time).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      };
  const reply = draft ?? (demo ? DEMO_REPLY : '');
  const profile = demo ? null : analytics?.profile;
  const reviewCount = analytics?.review_count ?? 0;

  // Keep the saved account in the list while the list loads, or if Google no longer returns it.
  const savedAds = { id: status?.selected_ads_customer_id ?? '', name: status?.selected_ads_customer_name ?? '' };
  const adsOptions = !savedAds.id || ads?.accounts.some((a) => a.id === savedAds.id) ? (ads?.accounts ?? []) : [savedAds, ...(ads?.accounts ?? [])];

  if (setupMode) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto pb-10">
        <PageHeader
          breadcrumb="Marketing · Google"
          title="Google"
          sub="3 steps, about 5 minutes. After this you don't need to open this screen again."
        >
          <CustomerLang />
        </PageHeader>

        <div className="max-w-3xl space-y-4 px-6 lg:px-8">
          {notice && (
            <div className="rounded-[12px] border border-coral/30 bg-coral-soft px-4 py-3 text-xs text-ink">{notice}</div>
          )}

          <div className="panel space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <span className={`grid size-7 place-items-center rounded-full text-white ${status?.connected ? 'bg-ink' : 'bg-coral'}`}>
                  {status?.connected ? <Check className="size-4" /> : <span className="num text-xs font-semibold">1</span>}
                </span>
                <div>
                  <h2 className="text-[15px] font-semibold text-ink">Connect Google</h2>
                  <p className="text-xs text-ink-soft">
                    {status?.connected
                      ? `Signed in as ${status.email} · ${status.selected_ads_customer_id ? 'Ads account chosen' : 'Choose your Ads account below'}`
                      : 'Connect Google Business Profile Manager & Google Ads API for this workspace'}
                  </p>
                </div>
              </div>
              {status?.connected ? (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-xs font-medium text-success">
                    <span className="size-1.5 rounded-full bg-success" /> Connected
                  </span>
                  <button
                    type="button"
                    onClick={disconnectGoogle}
                    className="inline-flex items-center gap-1 rounded-[8px] border border-line px-2.5 py-1 text-xs text-ink-soft hover:bg-paper"
                  >
                    <Unplug className="size-3" /> Disconnect
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={connectGoogle}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-ink px-4 py-2 text-xs font-medium text-white hover:bg-ink/90"
                >
                  <ExternalLink className="size-3.5" /> Connect Google
                </button>
              )}
            </div>

            {status?.connected && (
              <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="font-medium text-ink-soft">Google Business Location</span>
                  <select
                    value={status.selected_gbp_location}
                    onChange={(e) => saveConfig({ selected_gbp_location: e.target.value })}
                    className="mt-1 w-full rounded-[8px] border border-line bg-paper px-3 py-2 text-xs text-ink"
                  >
                    <option value="">Select location…</option>
                    {status.gbp_locations.map((loc) => (
                      <option key={loc.name} value={loc.name}>{loc.title || loc.name}</option>
                    ))}
                  </select>
                  {status.gbp_error && <span role="alert" className="mt-1 block text-coral">{status.gbp_error}</span>}
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-ink-soft">Google Ads account</span>
                  <select
                    value={status.selected_ads_customer_id}
                    disabled={!ads}
                    onChange={(e) => {
                      setStatus({ ...status, selected_ads_customer_id: e.target.value });
                      saveConfig({ selected_ads_customer_id: e.target.value });
                    }}
                    className="mt-1 w-full rounded-[8px] border border-line bg-paper px-3 py-2 text-xs text-ink"
                  >
                    <option value="">{!ads ? 'Loading Ads accounts…' : ads.accounts.length ? 'Select Ads account…' : 'No Ads account found'}</option>
                    {adsOptions.map((a) => (
                      <option key={a.id} value={a.id}>{adsLabel(a)}</option>
                    ))}
                  </select>
                  {ads?.error && <span role="alert" className="mt-1 block text-coral">{ads.error}</span>}
                </label>
              </div>
            )}
          </div>

          <div className="panel flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="flex items-center gap-3.5">
              <span className="grid size-7 place-items-center rounded-full bg-ink text-white"><Check className="size-4" /></span>
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Monthly ads budget</h2>
                {editingBudget ? (
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="number"
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                      className="w-32 rounded-[8px] border border-line bg-paper px-2.5 py-1 text-xs font-medium text-ink"
                    />
                    <button
                      type="button"
                      onClick={() => { setEditingBudget(false); saveConfig({ monthly_budget_inr: budget }); }}
                      className="rounded-[8px] bg-ink px-3 py-1 text-xs font-medium text-white"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-ink-soft">
                    <b className="text-ink">₹{budget.toLocaleString('en-IN')} a month</b>{demo && ' · Ahmedabad and Gandhinagar'} · paid from your card straight to Google
                  </p>
                )}
              </div>
            </div>
            {!editingBudget && (
              <button
                type="button"
                onClick={() => setEditingBudget(true)}
                className="rounded-[8px] border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper"
              >
                Change
              </button>
            )}
          </div>

          <div className="rounded-[14px] border-2 border-ink bg-surface p-5">
            <div className="flex items-center gap-3.5">
              <span className="num grid size-7 place-items-center rounded-full bg-coral text-xs font-semibold text-white">3</span>
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Turn on autopilot</h2>
                <p className="text-xs text-ink-soft">These are on for you. Your agent will only ask you about bad reviews and spending more money.</p>
              </div>
            </div>

            <div className="mt-4 divide-y divide-line">
              {[
                { key: 'reviews' as const, title: 'Reply to reviews', sub: 'Good reviews on its own, bad ones after you check. Asks customers for a review after a visit' },
                { key: 'posts' as const, title: 'Post on Google', sub: '2 posts a week from your products and offers' },
                { key: 'ads' as const, title: 'Run ads', sub: `Inside ₹${budget.toLocaleString('en-IN')} a month` },
                { key: 'profile' as const, title: 'Keep profile correct', sub: 'Hours, photos and details' },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="text-[13px] font-medium text-ink">{item.title}</p>
                    <p className="text-xs text-ink-soft">{item.sub}</p>
                  </div>
                  <ToggleSwitch checked={toggles[item.key]} onChange={(v) => updateToggle(item.key, v)} label={item.title} />
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setSetupMode(false)}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-coral px-5 py-2.5 text-xs font-medium text-white hover:bg-coral/90"
              >
                <Check className="size-3.5" /> Start autopilot
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] bg-ink p-4 text-white">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-white/15 text-xs font-semibold">PS</span>
              <div>
                <p className="text-[13px] font-semibold">Stuck? Priya from RaaS will do it with you.</p>
                <p className="text-xs text-white/60">10-minute call in Hindi, Gujarati or English</p>
              </div>
            </div>
            <button type="button" className="inline-flex items-center gap-1.5 rounded-[10px] bg-coral px-4 py-2 text-xs font-medium text-white hover:bg-coral/90">
              <Phone className="size-3.5" /> Call me
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader
        breadcrumb="Marketing"
        title="Google"
        sub="Your Google agent gets you enquiries from Google Search and Maps. You only step in when it asks."
      >
        <CustomerLang />
        <button
          type="button"
          onClick={loadGoogle}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper"
          title="Sync Google Analytics"
        >
          <RefreshCw className="size-3.5" /> Sync
        </button>
        <button
          type="button"
          onClick={() => setSetupMode(true)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium hover:opacity-85 ${
            status?.connected ? 'bg-success-soft text-success' : 'bg-paper border border-line text-ink'
          }`}
        >
          <span className={`size-1.5 rounded-full ${status?.connected ? 'bg-success' : 'bg-coral'}`} />
          {status?.connected ? 'Autopilot on' : 'Connect Google'}
        </button>
      </PageHeader>

      <div className="space-y-5 px-6 lg:px-8">
        {notice && (
          <div className="rounded-[12px] border border-coral/30 bg-coral-soft px-4 py-3 text-xs text-ink">{notice}</div>
        )}
        {!!analytics?.errors?.length && (
          <div role="alert" className="space-y-1 rounded-[12px] border border-coral/30 bg-coral-soft px-4 py-3 text-xs text-ink">
            {analytics.errors.map((e) => <p key={e}>{e}</p>)}
          </div>
        )}
        {demo && !isOfflineDemo() && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-coral/30 bg-coral-soft px-4 py-3 text-xs text-ink">
            <p>
              <span className="font-semibold">You're seeing sample data.</span> Signing in with Google doesn't share your Business
              Profile. Connect it to see your real reviews and numbers.
            </p>
            <button type="button" onClick={connectGoogle} className="inline-flex items-center gap-1.5 rounded-[10px] bg-ink px-4 py-2 font-medium text-white hover:bg-ink/90">
              <ExternalLink className="size-3.5" /> Connect Google Business
            </button>
          </div>
        )}
        {!ready && !notice && <p role="status" className="text-xs text-ink-soft">Loading your Google account…</p>}

        {ready && (<>
        <section className="rounded-[16px] bg-ink p-6 text-white md:p-7">
          <p className="inline-flex items-center gap-2 text-xs font-medium text-white/60">
            <RaasMark size={12} /> Your Google, last 30 days {demo ? '· Sample data' : `· ${status?.email}`}
          </p>
          <div className="mt-3 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <h2 className="text-[22px] leading-snug font-semibold tracking-tight md:text-[26px]">
                {enquiries == null ? (
                  'Connected. Google has not sent any numbers yet.'
                ) : (
                  <>Google brought you <span className="text-coral">{enquiries} enquiries</span> this month.{demo && ' Your agent handled everything else.'}</>
                )}
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-white/65">
                {liveGbp
                  ? `${liveGbp.call_clicks} calls, ${liveGbp.website_clicks} website clicks, ${liveGbp.direction_requests} direction requests from Google Business Profile.`
                  : demo
                    ? '31 people called, 9 sent a WhatsApp, 12 filled a form. All of them are already in Sales.'
                    : 'No calls, clicks or directions from Google Business Profile yet.'}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <div>
                <p className="num text-[24px] font-semibold">{enquiries ?? '—'}</p>
                <p className="mt-1 text-[11px] text-white/60">enquiries</p>
                <p className="text-[11px] text-white/40">{demo ? '↑ 14 vs Nov' : liveAds && `${liveAds.clicks} ad clicks`}</p>
              </div>
              <div>
                <p className="num text-[24px] font-semibold">{rupees(spendInr)}</p>
                <p className="mt-1 text-[11px] text-white/60">spent</p>
                <p className="text-[11px] text-white/40">of ₹{budget.toLocaleString('en-IN')} this month</p>
              </div>
              <div>
                <p className="num text-[24px] font-semibold">{rupees(cpeInr)}</p>
                <p className="mt-1 text-[11px] text-white/60">per enquiry</p>
              </div>
            </div>
          </div>
        </section>

        {profile && (
          <section className="panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">{profile.title}</h2>
                <p className="text-xs text-ink-soft">
                  {[
                    profile.category,
                    profile.open_status,
                    reviewCount ? `★ ${analytics?.average_rating ?? '—'} from ${reviewCount} reviews` : 'No reviews yet',
                  ].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setEditProfile(true)} className="rounded-[8px] border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper">
                  Edit profile
                </button>
                {profile.maps_uri && (
                  <a href={profile.maps_uri} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:underline">
                    See on Google Maps <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
            </div>
            {editProfile && <GoogleProfile onClose={() => { setEditProfile(false); loadGoogle(); }} />}
            <dl className="mt-4 grid gap-3 text-[13px] sm:grid-cols-2">
              {[
                ['Phone', profile.phone],
                ['Website', profile.website],
                ['Address', profile.address],
                ['Hours', profile.hours],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-soft">{label}</dt>
                  <dd className={value ? 'text-ink' : 'text-ink-faint'}>{value || 'Not on Google'}</dd>
                </div>
              ))}
            </dl>
            {profile.review_uri && (
              <p className="mt-4 text-xs text-ink-soft">
                Send customers your <a href={profile.review_uri} target="_blank" rel="noreferrer" className="font-medium text-ink underline">review link</a> to ask for a review.
              </p>
            )}
          </section>
        )}
        {!demo && status?.connected && <GoogleHealth phone={profile?.phone ?? ''} />}

        <div className="grid gap-5 xl:grid-cols-2">
          <section className="rounded-[14px] border-2 border-ink bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">
                Needs you · <span className="text-coral">{review && !reviewPosted ? 1 : 0}</span>
              </h2>
              {review && <span className="text-xs text-ink-soft">About 30 seconds</span>}
            </div>
            {!review && (
              <p className="mt-4 text-[13px] text-ink-soft">
                {demo || reviewCount ? 'No reviews are waiting for a reply.' : 'No reviews on Google yet.'}
              </p>
            )}
            {review && <div className="mt-4">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-paper text-xs font-semibold text-ink">
                  {review.reviewer.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-ink">
                    {review.reviewer} left a {review.stars}-star review
                  </p>
                  <p className="text-xs text-marigold">{'★'.repeat(review.stars).padEnd(5, '☆')} <span className="text-ink-soft">· {review.when}</span></p>
                </div>
              </div>
              {review.comment && <p className="mt-3 text-[13px] italic text-ink">“{review.comment}”</p>}
              <div className="mt-3 rounded-[10px] bg-paper p-3.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft">
                  <RaasMark size={10} /> {demo ? 'Reply ready' : 'Your reply'}
                </p>
                <textarea
                  rows={2}
                  aria-label="Reply"
                  placeholder="Write a reply. Everyone on Google can see it."
                  value={reply}
                  onChange={(e) => setDraft(e.target.value)}
                  className="mt-1 w-full resize-none bg-transparent text-[13px] leading-relaxed text-ink focus:outline-none"
                />
              </div>
              {demo && <p className="mt-3 text-xs text-ink-soft">Your agent also made a task for Mehul to call him today.</p>}
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={postReviewReply}
                  disabled={!reply.trim()}
                  className={`disabled:opacity-50 inline-flex items-center gap-1.5 rounded-[10px] px-4 py-2 text-xs font-medium text-white ${
                    reviewPosted ? 'bg-success' : 'bg-ink hover:bg-ink/90'
                  }`}
                >
                  <Check className="size-3.5" /> {reviewPosted ? 'Reply posted' : 'Post reply'}
                </button>
              </div>
            </div>}
          </section>

          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">What your agent did this week</h2>
              {demo && <span className="text-xs text-ink-soft">15–18 Dec</span>}
            </div>
            {!demo && <p className="mt-4 text-[13px] text-ink-soft">Nothing yet.</p>}
            {demo && <ul className="mt-3 divide-y divide-line">
              {AGENT_WEEK.map((w) => (
                <li key={w.title} className="flex items-start gap-3 py-2.5 last:pb-0">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                    <Check className="size-3" aria-hidden />
                  </span>
                  <div>
                    <p className="text-[13px] font-medium text-ink">{w.title}</p>
                    <p className="text-xs text-ink-soft">{w.sub}</p>
                  </div>
                </li>
              ))}
            </ul>}
          </section>
        </div>

        <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">
                {demo ? 'People who contacted you from Google' : 'Google Ads campaigns'}
              </h2>
              <span className="flex items-center gap-3">
                <a href="#/ads" className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:underline">
                  Create or manage ads <ArrowRight className="size-3" />
                </a>
                <a href="#/leads" className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:underline">
                  All in Sales <ArrowRight className="size-3" />
                </a>
              </span>
            </div>
            {!demo && !liveAds?.campaigns.length ? (
              <p className="mt-4 text-[13px] text-ink-soft">
                {status?.selected_ads_customer_id ? 'No campaigns ran in the last 30 days, or Google did not send them.' : (
                  <button type="button" onClick={() => setSetupMode(true)} className="font-medium text-ink underline">Choose your Ads account</button>
                )}
              </p>
            ) : liveAds?.campaigns.length ? (
              <table className="mt-4 w-full text-left text-[13px]">
                <thead className="border-b border-line text-xs text-ink-soft">
                  <tr>
                    <th className="py-2.5 font-medium">Campaign</th>
                    <th className="py-2.5 text-right font-medium">Budget</th>
                    <th className="py-2.5 text-right font-medium">Clicks</th>
                    <th className="py-2.5 text-right font-medium">Spend</th>
                    <th className="py-2.5 text-right font-medium">Enquiries</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {liveAds.campaigns.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3">
                        <p className="font-medium text-ink">{c.name}</p>
                        <p className="text-xs text-ink-soft">{c.status.charAt(0) + c.status.slice(1).toLowerCase()}</p>
                      </td>
                      <td className="num py-3 text-right text-ink">{c.daily_budget_inr ? `₹${c.daily_budget_inr.toLocaleString('en-IN')}/day` : '—'}</td>
                      <td className="num py-3 text-right text-ink">{c.clicks}</td>
                      <td className="num py-3 text-right text-ink">₹{c.spend_inr.toLocaleString('en-IN')}</td>
                      <td className="num py-3 text-right text-ink">{c.conversions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="mt-4 w-full text-left text-[13px]">
                <thead className="border-b border-line text-xs text-ink-soft">
                  <tr>
                    <th className="py-2.5 font-medium">Who</th>
                    <th className="py-2.5 font-medium">How</th>
                    <th className="py-2.5 font-medium">Asked about</th>
                    <th className="py-2.5 font-medium">Sent to</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {GOOGLE_LEADS.map((g) => (
                    <tr key={g.who}>
                      <td className="py-3">
                        <p className="font-medium text-ink">{g.who}</p>
                        <p className="text-xs text-ink-soft">{g.when}</p>
                      </td>
                      <td className="py-3">
                        <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs text-ink-soft">{g.how}</span>
                      </td>
                      <td className="py-3 text-ink">{g.about}</td>
                      <td className="py-3 text-ink-soft">{g.to}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="panel p-5">
            <h2 className="text-[15px] font-semibold text-ink">Autopilot</h2>
            <p className="mt-0.5 text-xs text-ink-soft">What your agent does on its own. Switch anything off to do it yourself.</p>
            <div className="mt-3 divide-y divide-line">
              <div className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-start gap-3">
                  <Star className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden />
                  <div>
                    <p className="text-[13px] font-medium text-ink">Reviews</p>
                    <p className="text-xs text-ink-soft">Replies to 4 and 5-star reviews on its own. Asks you before replying to 1 to 3 stars. After a finished booking, sends the customer your review link on WhatsApp: once in 90 days, only to those who agreed to messages.</p>
                  </div>
                </div>
                <ToggleSwitch checked={toggles.reviews} onChange={(v) => updateToggle('reviews', v)} label="Reviews" />
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-start gap-3">
                  <Camera className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden />
                  <div>
                    <p className="text-[13px] font-medium text-ink">Posts and photos</p>
                    <p className="text-xs text-ink-soft">Posts 2 times a week using your products, offers and photos.</p>
                  </div>
                </div>
                <ToggleSwitch checked={toggles.posts} onChange={(v) => updateToggle('posts', v)} label="Posts and photos" />
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-start gap-3">
                  <Zap className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden />
                  <div>
                    <p className="text-[13px] font-medium text-ink">Ads</p>
                    <p className="text-xs text-ink-soft">Runs your ads inside ₹{budget.toLocaleString('en-IN')} a month and spreads it so it lasts till the 31st.</p>
                    <button
                      type="button"
                      onClick={() => setSetupMode(true)}
                      className="mt-2 rounded-[8px] border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper"
                    >
                      Change budget
                    </button>
                  </div>
                </div>
                <ToggleSwitch checked={toggles.ads} onChange={(v) => updateToggle('ads', v)} label="Ads" />
              </div>

              <div className="flex items-center justify-between gap-4 py-3 last:pb-0">
                <div className="flex items-start gap-3">
                  <Globe className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden />
                  <div>
                    <p className="text-[13px] font-medium text-ink">Profile</p>
                    <p className="text-xs text-ink-soft">Keeps hours, photos and details correct.</p>
                  </div>
                </div>
                <ToggleSwitch checked={toggles.profile} onChange={(v) => updateToggle('profile', v)} label="Profile" />
              </div>
            </div>
          </section>
        </div>
        </>)}
      </div>
    </div>
  );
}
