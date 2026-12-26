import { AlertCircle, ArrowRight, CheckSquare, Download, IndianRupee, MessageCircle, Package, Users } from 'lucide-react';
import { useState } from 'react';
import { useApi } from '../api';
import { ago, inr, inrCompact } from '../format';
import { Card, Chip, downloadCsv, iso, useMembers } from '../kit';
import { CHANNEL_LABEL, ErrorNote, Loading, RaasMark, SegmentedTabs, StagePill } from '../ui';

/** GET /api/dashboard. A section is missing when the person may not see it. */
type Attention = { kind: string; title: string; body: string; count: number | null; amount_paise: number | null };
type DashboardData = {
  from: string; to: string; previous: { from: string; to: string }; attention: Attention[];
  crm?: {
    leads: { total: number; previous: number; by_channel: Record<string, number> };
    by_stage: { pipeline: string; key: string; name: string; kind: string; count: number }[];
    won: { count: number; value_paise: number; average_paise: number | null };
    latest: { id: string; title: string; contact_name: string; channel: string; stage: string; stage_name: string;
      value_paise: number; owner_user_id: string | null; created_at: string }[];
  };
  marketing?: {
    first_reply: { median_s: number | null; previous_median_s: number | null; chats: number };
    needs_you: number; ai_replies: number; agents: { id: string; name: string; kind: string; enabled: boolean }[];
  };
  accounting?: { receivable: { open: number; due_paise: number; overdue: number; overdue_paise: number } };
};

const TIMEFRAMES = ['Today', '7 days', 'This month'] as const;
type Timeframe = (typeof TIMEFRAMES)[number];
const LABEL: Record<Timeframe, string> = { Today: 'Today', '7 days': 'Last 7 days', 'This month': 'Month to date' };

function range(t: Timeframe) {
  const to = new Date();
  const from = t === 'Today' ? to : t === '7 days' ? new Date(to.getFullYear(), to.getMonth(), to.getDate() - 6) : new Date(to.getFullYear(), to.getMonth(), 1);
  return `from=${iso(from)}&to=${iso(to)}`;
}
/** "1–16 Dec 2026", "16 Dec", "28 Nov – 4 Dec". */
export function span(a: string, b: string, year = true) {
  const [x, y] = [new Date(`${a}T00:00`), new Date(`${b}T00:00`)];
  const mon = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short' });
  const yr = year ? ` ${y.getFullYear()}` : '';
  if (a === b) return `${y.getDate()} ${mon(y)}${yr}`;
  return x.getMonth() === y.getMonth() ? `${x.getDate()}–${y.getDate()} ${mon(y)}${yr}` : `${x.getDate()} ${mon(x)} – ${y.getDate()} ${mon(y)}${yr}`;
}
/** 46 sec, 9 min, 2 h 40 m. */
export function duration(s: number) {
  if (s < 60) return `${s} sec`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return m ? `${h} h ${m} m` : `${h} h`;
}

// Where each attention item is handled. Kinds without a screen yet show no button.
const ACT: Record<string, { href: string; cta: string; icon: typeof AlertCircle }> = {
  'crm.waiting': { href: '#/pipeline', cta: 'Open pipeline', icon: Users },
  'marketing.needs_you': { href: '#/inbox', cta: 'Open chats', icon: MessageCircle },
  'tasks.overdue': { href: '#/tasks', cta: 'Open tasks', icon: CheckSquare },
  'accounting.overdue': { href: '#/invoices', cta: 'Open invoices', icon: IndianRupee },
  'inventory.low_stock': { href: '#/inventory', cta: 'Open stock', icon: Package },
};

export default function Dashboard() {
  const [timeframe, setTimeframe] = useState<Timeframe>('This month');
  const q = useApi<DashboardData>(`/dashboard?${range(timeframe)}`);
  const ownerName = useMembers().name;
  const d = q.data;
  const crm = d?.crm, mk = d?.marketing, money = d?.accounting?.receivable;

  const leads = crm?.leads;
  const change = leads && leads.previous ? Math.round(((leads.total - leads.previous) / leads.previous) * 100) : null;
  const channels = Object.entries(leads?.by_channel ?? {});
  const most = Math.max(1, ...channels.map(([, n]) => n));
  const stages = crm?.by_stage ?? [];
  const manyPipelines = new Set(stages.map((s) => s.pipeline)).size > 1;
  const reply = mk?.first_reply;
  const on = mk?.agents.filter((a) => a.enabled).length ?? 0;

  const latestCsv = () => downloadCsv('latest-leads', [['Lead', 'Deal', 'Source', 'Value (₹)', 'Stage', 'Owner', 'Came in'],
    ...(crm?.latest ?? []).map((l) => [l.contact_name, l.title, CHANNEL_LABEL[l.channel] ?? l.channel, l.value_paise / 100, l.stage_name, ownerName(l.owner_user_id), l.created_at])]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <header className="flex flex-wrap items-end justify-between gap-4 px-6 pt-6 pb-5 lg:px-8">
        <div>
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-ink">Dashboard</h1>
          <p className="mt-1 text-[13px] text-ink-soft">
            {d ? `${LABEL[timeframe]}, ${span(d.from, d.to)}, compared with ${span(d.previous.from, d.previous.to, false)}` : LABEL[timeframe]}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedTabs options={TIMEFRAMES} value={timeframe} onChange={setTimeframe} />
          <button
            type="button"
            onClick={latestCsv}
            disabled={!crm?.latest.length}
            className="inline-flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-paper disabled:opacity-50"
          >
            <Download className="size-3.5" aria-hidden />
            Download latest leads
          </button>
        </div>
      </header>

      {q.error && <ErrorNote message={q.error} />}
      {!d ? (!q.error && <Loading />) : (
        <div className="space-y-5 px-6 lg:px-8">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card label="New leads" value={leads?.total ?? '—'}>
              {change !== null && <Chip tone={change >= 0 ? 'good' : 'bad'}>{change >= 0 ? '↑' : '↓'} {Math.abs(change)}%</Chip>}
              {leads && <span className="text-ink-soft">vs {leads.previous} in {span(d.previous.from, d.previous.to, false)}</span>}
            </Card>

            <Card dark label="Median first reply" value={reply?.median_s != null ? duration(reply.median_s) : '—'}>
              {reply?.previous_median_s != null && <span className="rounded-full bg-coral/20 px-2 py-0.5 font-medium text-coral">was {duration(reply.previous_median_s)}</span>}
              <span className="text-white/55">
                {!reply ? 'Needs marketing access' : reply.chats ? `${reply.chats} ${reply.chats === 1 ? 'chat' : 'chats'} answered` : 'No new chats in this period'}
              </span>
            </Card>

            <Card label="Revenue won" value={crm ? inrCompact(crm.won.value_paise) : '—'}>
              {crm && <Chip tone={crm.won.count ? 'good' : 'plain'}>{crm.won.count} {crm.won.count === 1 ? 'deal' : 'deals'}</Chip>}
              {crm?.won.average_paise != null && <span className="text-ink-soft">{inrCompact(crm.won.average_paise)} average</span>}
            </Card>

            <Card label="Payments due" value={money ? inrCompact(money.due_paise) : '—'}>
              {money && money.overdue > 0 && <Chip tone="bad">{money.overdue} overdue</Chip>}
              {money && <span className="text-ink-soft">{money.open ? `${money.open} ${money.open === 1 ? 'invoice' : 'invoices'} open` : 'Nothing owed to you'}</span>}
            </Card>
          </div>

          {crm && (
            <div className="grid gap-5 xl:grid-cols-2">
              <section className="panel flex flex-col p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold text-ink">Where leads came from</h2>
                  <span className="num text-xs text-ink-soft">{leads!.total} {leads!.total === 1 ? 'lead' : 'leads'}</span>
                </div>
                {channels.length ? (
                  <ul className="mt-5 space-y-3.5">
                    {channels.map(([ch, n]) => (
                      <li key={ch} className="grid grid-cols-[110px_1fr_64px] items-center gap-3 text-[13px]">
                        <span className="truncate text-ink-soft">{CHANNEL_LABEL[ch] ?? ch}</span>
                        <div className="h-2.5 overflow-hidden rounded-full bg-paper">
                          <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${Math.max(4, (n / most) * 100)}%` }} />
                        </div>
                        <span className="num text-right text-xs">
                          <b className="font-semibold text-ink">{n}</b> <span className="text-ink-faint">{Math.round((n / leads!.total) * 100)}%</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-4 text-[13px] text-ink-soft">No new leads in this period.</p>}
              </section>

              <section className="panel p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold text-ink">Where these leads are now</h2>
                  <span className="text-xs text-ink-soft">{LABEL[timeframe]}</span>
                </div>
                {stages.length ? (
                  <ul className="mt-4 space-y-3">
                    {stages.map((s) => (
                      <li key={`${s.pipeline}:${s.key}`}>
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className={s.kind === 'won' ? 'font-semibold text-ink' : 'text-ink-soft'}>{manyPipelines ? `${s.pipeline} · ` : ''}{s.name}</span>
                          <span className="num"><b className="font-semibold text-ink">{s.count}</b> <span className="ml-1 text-ink-faint">{Math.round((s.count / leads!.total) * 100)}%</span></span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-paper">
                          <div className={`h-full rounded-full transition-[width] duration-500 ${s.kind === 'won' ? 'bg-coral' : 'bg-ink'}`} style={{ width: `${Math.max(3, (s.count / leads!.total) * 100)}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-4 text-[13px] text-ink-soft">No new leads in this period.</p>}
              </section>
            </div>
          )}

          <div className={`grid gap-5 ${mk ? 'xl:grid-cols-2' : ''}`}>
            <section className="panel p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-ink">Needs your attention</h2>
                <span className="text-xs text-ink-soft">{d.attention.length} {d.attention.length === 1 ? 'item' : 'items'}</span>
              </div>
              {d.attention.length ? (
                <ul className="mt-3 divide-y divide-line">
                  {d.attention.map((item) => {
                    const act = ACT[item.kind];
                    const Icon = act?.icon ?? AlertCircle;
                    return (
                      <li key={item.kind} className="flex items-center gap-3 py-3 first:pt-2 last:pb-0">
                        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-line bg-paper text-ink-soft"><Icon className="size-4" aria-hidden /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-ink">{item.title}</p>
                          <p className="truncate text-xs text-ink-soft">{[item.amount_paise ? inr(item.amount_paise) : '', item.body].filter(Boolean).join(' · ')}</p>
                        </div>
                        {act && <a href={act.href} className="shrink-0 rounded-[8px] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper">{act.cta}</a>}
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="mt-4 text-[13px] text-ink-soft">Nothing needs you right now.</p>}
            </section>

            {mk && (
              <section className="panel p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold text-ink">Your AI team</h2>
                  {mk.agents.length > 0 && (
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${on ? 'text-success' : 'text-ink-soft'}`}>
                      <span className={`size-1.5 rounded-full ${on ? 'bg-success' : 'bg-ink-faint'}`} /> {on} of {mk.agents.length} on
                    </span>
                  )}
                </div>
                {mk.agents.length ? (
                  <ul className="mt-3 divide-y divide-line">
                    {mk.agents.map((a) => (
                      <li key={a.id} className="flex items-center gap-3 py-3 first:pt-2">
                        <span className={`grid size-9 shrink-0 place-items-center rounded-full ${a.enabled ? 'bg-ink' : 'bg-ink/40'} text-white`}><RaasMark size={14} /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-ink">{a.name}</p>
                          <p className="text-xs text-ink-soft">{a.kind === 'voice' ? 'Calls' : 'Chats'} · {a.enabled ? 'On' : 'Off'}</p>
                        </div>
                        <a href="#/ai-training" className="shrink-0 text-xs font-medium text-coral hover:underline">Train</a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-[13px] text-ink-soft">No AI agents yet. <a href="#/ai-training" className="font-medium text-coral hover:underline">Set one up</a></p>
                )}
                <p className="num mt-3 border-t border-line pt-3 text-xs text-ink-soft">
                  {mk.ai_replies} AI {mk.ai_replies === 1 ? 'reply' : 'replies'} in this period · {mk.needs_you} {mk.needs_you === 1 ? 'chat needs' : 'chats need'} a person
                </p>
              </section>
            )}
          </div>

          {crm && (
            <section className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <h2 className="text-[15px] font-semibold text-ink">Latest leads</h2>
                <a href="#/pipeline" className="inline-flex items-center gap-1 text-xs font-medium text-coral hover:underline">
                  Pipeline <ArrowRight className="size-3.5" aria-hidden />
                </a>
              </div>
              {crm.latest.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-[13px]">
                    <thead className="border-b border-line text-xs font-medium text-ink-soft">
                      <tr>
                        <th className="px-5 py-3 font-medium">Lead</th>
                        <th className="px-4 py-3 font-medium">Source</th>
                        <th className="px-4 py-3 text-right font-medium">Value</th>
                        <th className="px-4 py-3 font-medium">Stage</th>
                        <th className="px-4 py-3 font-medium">Owner</th>
                        <th className="px-5 py-3 text-right font-medium">Came in</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {crm.latest.map((l) => (
                        <tr key={l.id} className="hover:bg-paper/60">
                          <td className="px-5 py-3"><p className="font-medium text-ink">{l.contact_name}</p><p className="text-xs text-ink-soft">{l.title}</p></td>
                          <td className="px-4 py-3 text-ink-soft">{CHANNEL_LABEL[l.channel] ?? l.channel}</td>
                          <td className="num px-4 py-3 text-right font-medium text-ink">{l.value_paise ? inr(l.value_paise) : <span className="font-normal text-ink-faint">—</span>}</td>
                          <td className="px-4 py-3"><StagePill stage={l.stage} /></td>
                          <td className={`px-4 py-3 ${l.owner_user_id ? 'text-ink' : 'text-ink-faint'}`}>{ownerName(l.owner_user_id)}</td>
                          <td className="num px-5 py-3 text-right text-ink-soft">{ago(l.created_at)} ago</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="px-5 py-6 text-[13px] text-ink-soft">No leads yet. They arrive from WhatsApp, website forms and ads.</p>}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
