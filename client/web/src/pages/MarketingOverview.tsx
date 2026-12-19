import { Camera, MessageSquare, Plus, Star } from 'lucide-react';
import { useState } from 'react';
import { type MarketingSummary, api, useApi, useList } from '../api';
import { inr, shortDate } from '../format';
import { ErrorNote, PageHeader, SegmentedTabs } from '../ui';

const RANGES = ['7 days', 'This month', 'Last month'] as const;
type Range = (typeof RANGES)[number];

const CHANNEL: Record<string, string> = {
  whatsapp: 'WhatsApp', website: 'Website forms', google_ads: 'Google ads', google_business: 'Google profile',
  instagram: 'Instagram', facebook: 'Facebook', email: 'Email', voice: 'AI calls', manual: 'Added by hand',
};

type Campaign = { id: string; name: string; kind: string; status: string; scheduled_at: string | null };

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
  const [error, setError] = useState<string>();
  const d = s.data;

  const approve = async (c: Campaign) => {
    try { await api(`/marketing/campaigns/${c.id}`, { method: 'PATCH', body: { status: 'scheduled' } }); setError(undefined); }
    catch (e) { setError((e as Error).message); }
    drafts.reload(); s.reload();
  };
  const channels = d ? [...new Set([...Object.keys(d.leads.by_channel), ...Object.keys(d.spend_paise.by_channel)])] : [];
  const waiting = (drafts.data?.length ?? 0) + (d ? d.waiting_approval.posts + d.waiting_approval.reviews : 0);
  const n = (v?: number | null) => (v == null ? '—' : v.toLocaleString('en-IN'));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader
        breadcrumb="Marketing"
        title="Marketing"
        sub="Every channel in one place. Your AI teammates run them; you approve before anything goes live."
      >
        <SegmentedTabs options={RANGES} value={range} onChange={setRange} />
        <a
          href="#/whatsapp/new"
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-coral px-4 py-2 text-xs font-medium text-white hover:bg-coral/90"
        >
          <Plus className="size-3.5" aria-hidden /> New campaign
        </a>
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
            <p className="mt-3 text-xs text-ink-soft">Ads. WhatsApp fees come with the WhatsApp connection.</p>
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
              <table className="w-full min-w-[560px] text-left text-[13px]">
                <thead className="border-b border-line text-xs text-ink-soft">
                  <tr>
                    <th className="px-5 py-3 font-medium">Channel</th>
                    <th className="px-4 py-3 text-right font-medium">Leads</th>
                    <th className="px-4 py-3 text-right font-medium">Qualified</th>
                    <th className="px-4 py-3 text-right font-medium">Spend</th>
                    <th className="px-5 py-3 text-right font-medium">Cost per lead</th>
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
                        <td className="num px-5 py-3.5 text-right text-ink-soft">{leads && spend ? inr(Math.floor(spend / leads)) : '—'}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-paper/50 font-semibold">
                    <td className="px-5 py-3.5 text-ink">Total</td>
                    <td className="num px-4 py-3.5 text-right text-ink">{d!.leads.total}</td>
                    <td className="num px-4 py-3.5 text-right text-ink">{d!.qualified.total}</td>
                    <td className="num px-4 py-3.5 text-right text-ink">{inr(d!.spend_paise.total)}</td>
                    <td className="num px-5 py-3.5 text-right text-ink">{d!.cost_per_lead_paise != null ? inr(d!.cost_per_lead_paise) : '—'}</td>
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
                  <p className="truncate text-xs text-ink-soft">
                    WhatsApp {c.kind.replace('_', ' ')}{c.scheduled_at ? ` · goes out ${shortDate(c.scheduled_at)}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <a href="#/whatsapp/new" className="rounded-[8px] border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper">
                    Edit
                  </a>
                  <button type="button" onClick={() => approve(c)} className="rounded-[8px] bg-ink px-3 py-1.5 text-xs font-medium text-white hover:bg-ink/90">
                    Approve
                  </button>
                </div>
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
