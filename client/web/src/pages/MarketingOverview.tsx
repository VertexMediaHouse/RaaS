import { Camera, Megaphone, MessageSquare, Plus, Star } from 'lucide-react';
import { useState } from 'react';
import { type Audience, type MarketingSummary, api, useApi, useList } from '../api';
import { inr, shortDate } from '../format';
import { CHANNEL_LABEL as CHANNEL, ErrorNote, PageHeader, SegmentedTabs } from '../ui';

const RANGES = ['7 days', 'This month', 'Last month'] as const;
type Range = (typeof RANGES)[number];

type Campaign = {
  id: string; name: string; kind: string; status: string; scheduled_at: string | null; channel: string;
  body?: string; template?: string | null; segment?: string | null;
};
type AdDraft = { id: string; name: string; channel: string };
/** Where a draft campaign is edited: bulk messages (WhatsApp, SMS) on the bulk screen, newsletters on Email. */
const editLink = (c: Campaign) => (c.channel === 'email' ? '#/email' : `#/whatsapp/new?id=${c.id}`);
const NEW: [string, string][] = [
  ['#/whatsapp/new', 'WhatsApp or SMS bulk message'], ['#/email?new=1', 'Email sequence'], ['#/social?new=1', 'Social post'],
  ['#/ads?new=1', 'Google or Instagram ad'],
];
/** How many of the campaign's people agreed to get it, from the consent ledger (same count the send uses). */
function Reach({ c }: { c: Campaign }) {
  const r = useApi<Audience>(`/marketing/segments/audience?channel=${c.channel}${c.segment ? `&segment=${c.segment}` : ''}`).data;
  return r ? <> · {r.agreed.toLocaleString('en-IN')} agreed to get it</> : null;
}

/** Revenue per rupee of spend, "3.2x". */
const roi = (revenue: number, spend: number) => (spend ? `${(revenue / spend).toFixed(1)}x` : '—');

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function period(range: Range) {
  const t = new Date();
  if (range === '7 days') return [iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 6)), iso(t)];
  if (range === 'Last month') return [iso(new Date(t.getFullYear(), t.getMonth() - 1, 1)), iso(new Date(t.getFullYear(), t.getMonth(), 0))];
  return [iso(new Date(t.getFullYear(), t.getMonth(), 1)), iso(t)];
}

export default function MarketingOverview() {
  const [range, setRange] = useState<Range>('This month');
  const [from, to] = period(range);
  const s = useApi<MarketingSummary>(`/marketing/summary?from=${from}&to=${to}`);
  const drafts = useList<Campaign>('/marketing/campaigns?status=draft');
  const adDrafts = useList<AdDraft>('/marketing/ad-campaigns?status=draft');
  const [error, setError] = useState<string>();
  const d = s.data;

  const setStatus = async (c: Campaign, status: 'scheduled' | 'cancelled') => {
    if (status === 'cancelled' && !confirm(`Discard “${c.name}”? It will not be sent.`)) return;
    try { await api(`/marketing/campaigns/${c.id}`, { method: 'PATCH', body: { status } }); setError(undefined); }
    catch (e) { setError((e as Error).message); }
    drafts.reload(); s.reload();
  };
  const revenue = d?.revenue_paise ?? { total: 0, by_channel: {} };
  const channels = d ? [...new Set([...Object.keys(d.leads.by_channel), ...Object.keys(d.spend_paise.by_channel), ...Object.keys(revenue.by_channel)])] : [];
  const waiting = (drafts.data?.length ?? 0) + (adDrafts.data?.length ?? 0) + (d ? d.waiting_approval.posts + d.waiting_approval.reviews : 0);
  const n = (v?: number | null) => (v == null ? '—' : v.toLocaleString('en-IN'));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader
        breadcrumb="Marketing"
        title="Marketing"
        sub="Every channel in one place. Your AI teammates run them; you approve before anything goes live."
      >
        <SegmentedTabs options={RANGES} value={range} onChange={setRange} />
        <details className="relative">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-[10px] bg-coral px-4 py-2 text-xs font-medium text-white hover:bg-coral/90">
            <Plus className="size-3.5" aria-hidden /> New campaign
          </summary>
          <ul className="panel absolute right-0 z-10 mt-1 w-60 p-1 text-[13px]">
            {NEW.map(([to, label]) => <li key={to}><a href={to} className="block rounded-[8px] px-3 py-2 hover:bg-paper">{label}</a></li>)}
          </ul>
        </details>
      </PageHeader>

      <div className="space-y-5 px-6 lg:px-8">
        {(s.error ?? error) && <ErrorNote message={(s.error ?? error)!} />}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="panel p-5">
            <p className="text-xs font-medium text-ink-soft">Leads from marketing</p>
            <p className="rise num mt-2 text-[34px] leading-none font-semibold tracking-tight text-ink">{n(d?.leads.total)}</p>
            <p className="mt-3 text-xs text-ink-soft">{n(d?.qualified.total)} qualified</p>
          </div>

          <div className="panel p-5">
            <p className="text-xs font-medium text-ink-soft">Spend</p>
            <p className="rise num mt-2 text-[34px] leading-none font-semibold tracking-tight text-ink">{d ? inr(d.spend_paise.total) : '—'}</p>
            <p className="mt-3 text-xs text-ink-soft">
              Ads. {d && revenue.total ? `${inr(revenue.total)} came back (${roi(revenue.total, d.spend_paise.total)}).` : 'WhatsApp fees come with the WhatsApp connection.'}
            </p>
          </div>

          <div className="panel p-5">
            <p className="text-xs font-medium text-ink-soft">Cost per lead</p>
            <p className="rise num mt-2 text-[34px] leading-none font-semibold tracking-tight text-ink">
              {d?.cost_per_lead_paise != null ? inr(d.cost_per_lead_paise) : '—'}
            </p>
            <p className="mt-3 text-xs text-ink-soft">Spend divided by leads</p>
          </div>

          <div className="panel p-5">
            <p className="text-xs font-medium text-ink-soft">Google rating</p>
            <p className="rise num mt-2 flex items-center gap-1.5 text-[34px] leading-none font-semibold tracking-tight text-ink">
              {d?.reviews.avg_rating ?? '—'} <Star className="size-5 fill-ink text-ink" aria-hidden />
            </p>
            <p className="mt-3 text-xs text-ink-soft">{n(d?.reviews.count)} reviews</p>
          </div>
        </div>

        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Channels</h2>
            <span className="text-xs text-ink-soft">{shortDate(from)} to {shortDate(to)}</span>
          </div>
          {d && channels.length === 0 && <p className="px-5 py-4 text-[13px] text-ink-soft">No leads or spend in this period.</p>}
          {channels.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[13px]">
                <thead className="border-b border-line text-xs text-ink-soft">
                  <tr>
                    <th className="px-5 py-3 font-medium">Channel</th>
                    <th className="px-4 py-3 text-right font-medium">Leads</th>
                    <th className="px-4 py-3 text-right font-medium">Qualified</th>
                    <th className="px-4 py-3 text-right font-medium">Spend</th>
                    <th className="px-4 py-3 text-right font-medium">Cost per lead</th>
                    <th className="px-4 py-3 text-right font-medium">Revenue</th>
                    <th className="px-5 py-3 text-right font-medium">Return</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {channels.map((c) => {
                    const leads = d!.leads.by_channel[c] ?? 0;
                    const spend = d!.spend_paise.by_channel[c] ?? 0;
                    return (
                      <tr key={c} className="hover:bg-paper/60">
                        <td className="px-5 py-3.5 font-medium text-ink">{CHANNEL[c] ?? c}</td>
                        <td className="num px-4 py-3.5 text-right text-ink">{leads}</td>
                        <td className="num px-4 py-3.5 text-right text-ink">{d!.qualified.by_channel[c] ?? 0}</td>
                        <td className="num px-4 py-3.5 text-right text-ink">{inr(spend)}</td>
                        <td className="num px-4 py-3.5 text-right text-ink-soft">{leads && spend ? inr(Math.floor(spend / leads)) : '—'}</td>
                        <td className="num px-4 py-3.5 text-right text-ink">{inr(revenue.by_channel[c] ?? 0)}</td>
                        <td className="num px-5 py-3.5 text-right text-ink-soft">{roi(revenue.by_channel[c] ?? 0, spend)}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-paper/50 font-semibold">
                    <td className="px-5 py-3.5 text-ink">Total</td>
                    <td className="num px-4 py-3.5 text-right text-ink">{d!.leads.total}</td>
                    <td className="num px-4 py-3.5 text-right text-ink">{d!.qualified.total}</td>
                    <td className="num px-4 py-3.5 text-right text-ink">{inr(d!.spend_paise.total)}</td>
                    <td className="num px-4 py-3.5 text-right text-ink">{d!.cost_per_lead_paise != null ? inr(d!.cost_per_lead_paise) : '—'}</td>
                    <td className="num px-4 py-3.5 text-right text-ink">{inr(revenue.total)}</td>
                    <td className="num px-5 py-3.5 text-right text-ink">{roi(revenue.total, d!.spend_paise.total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Waiting for your approval</h2>
            <span className="text-xs text-ink-soft">{waiting} items</span>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {drafts.data?.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-coral-soft text-coral">
                  <MessageSquare className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-ink">{c.name}</p>
                  {(c.body || c.template) && (
                    <p className="mt-0.5 line-clamp-2 text-xs text-ink">{c.body || 'Sends an approved template'}</p>
                  )}
                  <p className="truncate text-xs text-ink-soft">
                    {CHANNEL[c.channel] ?? c.channel} {c.kind.replace('_', ' ')}{c.scheduled_at ? ` · goes out ${shortDate(c.scheduled_at)}` : ''}<Reach c={c} />
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" onClick={() => setStatus(c, 'cancelled')} className="rounded-[8px] px-3 py-1.5 text-xs font-medium text-ink-soft hover:text-danger">
                    Discard
                  </button>
                  <a href={editLink(c)} className="rounded-[8px] border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper">
                    Edit
                  </a>
                  <button type="button" onClick={() => setStatus(c, 'scheduled')} className="rounded-[8px] bg-ink px-3 py-1.5 text-xs font-medium text-white hover:bg-ink/90">
                    Approve
                  </button>
                </div>
              </li>
            ))}
            {adDrafts.data?.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-line bg-paper text-ink-soft">
                  <Megaphone className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-ink">{a.name}</p>
                  <p className="truncate text-xs text-ink-soft">{CHANNEL[a.channel] ?? a.channel} ad draft · check the words and approve</p>
                </div>
                <a href={`#/ads?id=${a.id}`} className="shrink-0 rounded-[8px] border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper">
                  Review
                </a>
              </li>
            ))}
            {!!d?.waiting_approval.posts && (
              <li className="flex items-center gap-3 py-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-line bg-paper text-ink-soft">
                  <Camera className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-ink">{d.waiting_approval.posts} posts to approve</p>
                  <p className="truncate text-xs text-ink-soft">Drafted by your marketing agent</p>
                </div>
                <a href="#/social" className="shrink-0 rounded-[8px] border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper">
                  Review
                </a>
              </li>
            )}
            {!!d?.waiting_approval.reviews && (
              <li className="flex items-center gap-3 py-3 last:pb-0">
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-line bg-paper text-ink-soft">
                  <Star className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-ink">{d.waiting_approval.reviews} Google reviews to reply to</p>
                </div>
                <a href="#/google" className="shrink-0 rounded-[8px] border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper">
                  Review
                </a>
              </li>
            )}
            {d && waiting === 0 && <li className="py-3 text-[13px] text-ink-soft">Nothing waiting.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
