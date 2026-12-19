import { ArrowRight, Camera, Check, ExternalLink, Globe, Phone, RefreshCw, Star, Unplug, Zap } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, isOfflineDemo } from '../api';
import { type Lang, LangToggle, PageHeader, RaasMark, ToggleSwitch } from '../ui';

type AutopilotState = { reviews: boolean; posts: boolean; ads: boolean; profile: boolean };

type GoogleStatus = {
  configured: boolean;
  missing_env: string[];
  connected: boolean;
  email: string;
  gbp_accounts: { name: string; accountName?: string }[];
  gbp_locations: { name: string; title?: string }[];
  selected_gbp_location: string;
  ads_customers: string[];
  selected_ads_customer_id: string;
  monthly_budget_inr: number;
  autopilot: AutopilotState;
};

type GoogleAnalytics = {
  source: 'live' | 'disconnected';
  gbp_performance?: {
    website_clicks: number;
    call_clicks: number;
    direction_requests: number;
    impressions_search: number;
    impressions_maps: number;
  } | null;
  reviews?: { name: string; reviewer: string; rating: string; comment: string; reply: string }[];
  ads_summary?: {
    impressions: number;
    clicks: number;
    spend_inr: number;
    enquiries: number;
    cost_per_enquiry: number;
    campaigns: { id: string; name: string; status: string; impressions: number; clicks: number; spend_inr: number; conversions: number }[];
  } | null;
  errors?: string[];
};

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

export default function GooglePage() {
  const [lang, setLang] = useState<Lang>('English');
  const [setupMode, setSetupMode] = useState(false);
  const [status, setStatus] = useState<GoogleStatus | null>(null);
  const [analytics, setAnalytics] = useState<GoogleAnalytics | null>(null);
  const [toggles, setToggles] = useState<AutopilotState>({ reviews: true, posts: true, ads: true, profile: true });
  const [budget, setBudget] = useState(15000);
  const [editingBudget, setEditingBudget] = useState(false);
  const [reviewPosted, setReviewPosted] = useState(false);
  const [replyDraft, setReplyDraft] = useState(
    'Sorry, Ramesh. You should have heard from us before the delay. Mehul from our team will call you today to make it right.',
  );
  const [notice, setNotice] = useState<string | null>(null);

  const loadGoogle = useCallback(async () => {
    if (isOfflineDemo()) return;
    try {
      const s = await api<GoogleStatus>('/marketing/google/status');
      setStatus(s);
      setToggles(s.autopilot);
      setBudget(s.monthly_budget_inr || 15000);
      if (s.connected) {
        const a = await api<GoogleAnalytics>('/marketing/google/analytics?days=30');
        setAnalytics(a);
      } else {
        setAnalytics(null);
      }
    } catch {
      // Fall back gracefully to preview mode if backend is unavailable.
    }
  }, []);

  useEffect(() => {
    loadGoogle();
  }, [loadGoogle]);

  const connectGoogle = async () => {
    setNotice(null);
    if (isOfflineDemo()) {
      setNotice('Start the Django API server and set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_ADS_DEVELOPER_TOKEN in .env to launch live Google OAuth.');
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

  const saveConfig = async (patch: Record<string, unknown>) => {
    if (isOfflineDemo() || !status?.connected) return;
    try {
      await api('/marketing/google/config', { method: 'POST', body: patch });
      await loadGoogle();
    } catch (e) {
      setNotice((e as Error).message);
    }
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
    const liveReview = analytics?.reviews?.find((r) => !r.reply);
    if (!isOfflineDemo() && status?.connected && liveReview?.name) {
      try {
        await api('/marketing/google/reviews/reply', {
          method: 'POST',
          body: { review_name: liveReview.name, comment: replyDraft },
        });
      } catch (e) {
        setNotice((e as Error).message);
        return;
      }
    }
    setReviewPosted(true);
  };

  const isLive = analytics?.source === 'live';
  const liveAds = analytics?.ads_summary;
  const liveGbp = analytics?.gbp_performance;
  const enquiries = liveAds?.enquiries ?? (liveGbp ? liveGbp.call_clicks + liveGbp.website_clicks : 52);
  const spendInr = liveAds?.spend_inr ?? 6400;
  const cpeInr = liveAds?.cost_per_enquiry ?? 123;
  const liveReview = analytics?.reviews?.find((r) => !r.reply);

  if (setupMode) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto pb-10">
        <PageHeader
          breadcrumb="Marketing · Google"
          title="Google"
          sub="3 steps, about 5 minutes. After this you don't need to open this screen again."
        >
          <LangToggle value={lang} onChange={setLang} />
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
                      ? `Signed in as ${status.email} · Profile and Ads connected`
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
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-ink-soft">Google Ads Customer ID</span>
                  <select
                    value={status.selected_ads_customer_id}
                    onChange={(e) => saveConfig({ selected_ads_customer_id: e.target.value })}
                    className="mt-1 w-full rounded-[8px] border border-line bg-paper px-3 py-2 text-xs text-ink"
                  >
                    <option value="">Select Ads account…</option>
                    {status.ads_customers.map((cid) => (
                      <option key={cid} value={cid}>{cid}</option>
                    ))}
                  </select>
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
                    <b className="text-ink">₹{budget.toLocaleString('en-IN')} a month</b> · Ahmedabad and Gandhinagar · paid from your card straight to Google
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
                { key: 'reviews' as const, title: 'Reply to reviews', sub: 'Good reviews on its own, bad ones after you check' },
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
        <LangToggle value={lang} onChange={setLang} />
        <button
          type="button"
          onClick={loadGoogle}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper"
          title="Sync Google Analytics"
        >
          <RefreshCw className="size-3.5" /> {isLive ? 'Live API' : 'Sync'}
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

        <section className="rounded-[16px] bg-ink p-6 text-white md:p-7">
          <p className="inline-flex items-center gap-2 text-xs font-medium text-white/60">
            <RaasMark size={12} /> Your Google, last 30 days {isLive ? '· Live data' : '· Preview'}
          </p>
          <div className="mt-3 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <h2 className="text-[22px] leading-snug font-semibold tracking-tight md:text-[26px]">
                Google brought you <span className="text-coral">{enquiries} enquiries</span> this month. Your agent handled everything else.
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-white/65">
                {liveGbp
                  ? `${liveGbp.call_clicks} calls, ${liveGbp.website_clicks} website clicks, ${liveGbp.direction_requests} direction requests from Google Business Profile.`
                  : '31 people called, 9 sent a WhatsApp, 12 filled a form. All of them are already in Sales.'}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <div>
                <p className="num text-[24px] font-semibold">{enquiries}</p>
                <p className="mt-1 text-[11px] text-white/60">enquiries</p>
                <p className="text-[11px] text-white/40">{liveAds ? `${liveAds.clicks} ad clicks` : '↑ 14 vs Nov'}</p>
              </div>
              <div>
                <p className="num text-[24px] font-semibold">₹{spendInr.toLocaleString('en-IN')}</p>
                <p className="mt-1 text-[11px] text-white/60">spent</p>
                <p className="text-[11px] text-white/40">of ₹{budget.toLocaleString('en-IN')} this month</p>
              </div>
              <div>
                <p className="num text-[24px] font-semibold">₹{cpeInr.toLocaleString('en-IN')}</p>
                <p className="mt-1 text-[11px] text-white/60">per enquiry</p>
              </div>
            </div>
          </div>
        </section>

        <div className="grid gap-5 xl:grid-cols-2">
          <section className="rounded-[14px] border-2 border-ink bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">
                Needs you · <span className="text-coral">{reviewPosted ? 0 : 1}</span>
              </h2>
              <span className="text-xs text-ink-soft">About 30 seconds</span>
            </div>
            <div className="mt-4">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-paper text-xs font-semibold text-ink">
                  {(liveReview?.reviewer ?? 'RK').slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-ink">
                    {liveReview ? `${liveReview.reviewer} left a ${liveReview.rating} review` : 'Ramesh K left a 2-star review'}
                  </p>
                  <p className="text-xs text-marigold">★★☆☆☆ <span className="text-ink-soft">· 1 hour ago</span></p>
                </div>
              </div>
              <p className="mt-3 text-[13px] italic text-ink">
                “{liveReview?.comment || 'Products are good but delivery was 3 days late. Nobody informed me.'}”
              </p>
              <div className="mt-3 rounded-[10px] bg-paper p-3.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft">
                  <RaasMark size={10} /> Reply ready
                </p>
                <textarea
                  rows={2}
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  className="mt-1 w-full resize-none bg-transparent text-[13px] leading-relaxed text-ink focus:outline-none"
                />
              </div>
              <p className="mt-3 text-xs text-ink-soft">Your agent also made a task for Mehul to call him today.</p>
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={postReviewReply}
                  className={`inline-flex items-center gap-1.5 rounded-[10px] px-4 py-2 text-xs font-medium text-white ${
                    reviewPosted ? 'bg-success' : 'bg-ink hover:bg-ink/90'
                  }`}
                >
                  <Check className="size-3.5" /> {reviewPosted ? 'Reply posted' : 'Post reply'}
                </button>
              </div>
            </div>
          </section>

          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">What your agent did this week</h2>
              <span className="text-xs text-ink-soft">15–18 Dec</span>
            </div>
            <ul className="mt-3 divide-y divide-line">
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
            </ul>
          </section>
        </div>

        <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">
                {liveAds?.campaigns?.length ? 'Google Ads campaigns' : 'People who contacted you from Google'}
              </h2>
              <a href="#/leads" className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:underline">
                All in Sales <ArrowRight className="size-3" />
              </a>
            </div>
            {liveAds?.campaigns?.length ? (
              <table className="mt-4 w-full text-left text-[13px]">
                <thead className="border-b border-line text-xs text-ink-soft">
                  <tr>
                    <th className="py-2.5 font-medium">Campaign</th>
                    <th className="py-2.5 text-right font-medium">Clicks</th>
                    <th className="py-2.5 text-right font-medium">Spend</th>
                    <th className="py-2.5 text-right font-medium">Enquiries</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {liveAds.campaigns.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 font-medium text-ink">{c.name}</td>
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
                    <p className="text-xs text-ink-soft">Replies to 4 and 5-star reviews on its own. Asks you before replying to 1 to 3 stars.</p>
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
      </div>
    </div>
  );
}
