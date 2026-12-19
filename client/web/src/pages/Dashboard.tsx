import { AlertCircle, ArrowRight, Check, Clock, Download, FileText, Package, PhoneCall } from 'lucide-react';
import { useState } from 'react';
import { type Deal, currentTenant, useList } from '../api';
import { inrCompact } from '../format';
import { RaasMark, SegmentedTabs } from '../ui';

const TIMEFRAMES = ['Today', '7 days', 'This month'] as const;
type Timeframe = (typeof TIMEFRAMES)[number];

const SOURCES = [
  { name: 'Meta ads', count: 84, pct: 29 },
  { name: 'IndiaMART', count: 71, pct: 25 },
  { name: 'Google', count: 52, pct: 18 },
  { name: 'Website', count: 38, pct: 13 },
  { name: 'WhatsApp', count: 26, pct: 9 },
  { name: 'Referrals', count: 15, pct: 5 },
];

const FUNNEL = [
  { label: 'New leads', count: 286, pct: null, accent: false },
  { label: 'Replied to', count: 279, pct: '98%', accent: false },
  { label: 'Qualified', count: 121, pct: '42%', accent: false },
  { label: 'Meeting or demo', count: 31, pct: '11%', accent: true },
  { label: 'Proposal sent', count: 18, pct: '6%', accent: false },
  { label: 'Won', count: 9, pct: '3%', accent: false },
];

const AI_TEAM = [
  { name: 'WhatsApp agent', stats: '188 chats · 82% handled without the team', href: '#/whatsapp' },
  { name: 'Marketing agent', stats: '6 posts published · 1 campaign waiting for approval', href: '#/marketing' },
  { name: 'Google agent', stats: '14 review replies · profile health 92/100', href: '#/google' },
  { name: 'Calling agent', stats: '64 calls · 11 meetings booked', href: '#/ai-calls' },
];

const LATEST_LEADS = [
  { name: 'Hetal Joshi', company: 'Joshi Gifts · today, 11:20', source: 'Meta ads', interest: 'Corporate gifting · 400 bottles', value: '₹1.46 L', stage: 'Meeting booked', stageStyle: 'bg-coral-soft text-coral', owner: 'Priya S.', isAi: false, reply: '21 sec' },
  { name: 'Rajesh Kumar', company: 'RK Traders · today, 10:05', source: 'IndiaMART', interest: 'Dealership · Rajkot', value: '₹6 L / yr', stage: 'Qualified', stageStyle: 'bg-marigold-soft text-[#925800]', owner: 'Mehul J.', isAi: false, reply: '34 sec' },
  { name: 'Ananya Hotels', company: 'Purchase team · yesterday', source: 'Website', interest: 'Monthly kitchen supply', value: '₹85k / mo', stage: 'Proposal sent', stageStyle: 'bg-[#EEF2FF] text-[#4338CA]', owner: 'Priya S.', isAi: false, reply: '48 sec' },
  { name: 'Farida Shaikh', company: 'Individual · yesterday', source: 'WhatsApp', interest: 'Wedding gifting · 250 sets', value: '₹2.1 L', stage: 'Contacted', stageStyle: 'bg-[#E0F2FE] text-[#0369A1]', owner: 'AI agent', isAi: true, reply: '12 sec' },
  { name: 'Kiran Mehta', company: 'ShopKart · yesterday', source: 'IndiaMART', interest: 'Online reseller · reorder', value: '₹1.2 L', stage: 'New', stageStyle: 'bg-paper text-ink-soft border border-line', owner: 'Unassigned', isAi: false, reply: '16 sec' },
  { name: 'Vivek Rao', company: 'Rao Kitchenware · 14 Dec', source: 'Google', interest: 'Retail order · 120 pans', value: '₹72k', stage: 'Qualified', stageStyle: 'bg-marigold-soft text-[#925800]', owner: 'Mehul J.', isAi: false, reply: '39 sec' },
  { name: 'Sunita Desai', company: 'Desai Mart · 13 Dec', source: 'Referral', interest: 'Store opening stock', value: '₹3.4 L', stage: 'Negotiation', stageStyle: 'bg-ink text-white', owner: 'Priya S.', isAi: false, reply: '1 min' },
];

export default function Dashboard() {
  const [timeframe, setTimeframe] = useState<Timeframe>('This month');
  const [doneItems, setDoneItems] = useState<Record<string, boolean>>({});
  const deals = useList<Deal>('/crm/deals?limit=100');
  const tenantName = currentTenant()?.name ?? 'Nova Enterprises';

  const mult = timeframe === 'Today' ? 0.08 : timeframe === '7 days' ? 0.32 : 1;
  const leadsCount = deals.data?.length ? Math.max(deals.data.length, 286) : Math.round(286 * mult);

  const attentionItems = [
    { id: 'inv', icon: AlertCircle, title: '₹1,85,000 from Shah Retail', sub: 'Invoice INV-2026-342 · 21 days overdue', cta: 'Send reminder', primary: true },
    { id: 'calls', icon: PhoneCall, title: '5 hot leads not called in 24 hours', sub: 'AI replied · waiting for a call from the team', cta: 'Assign', primary: false },
    { id: 'quotes', icon: FileText, title: '3 quotes waiting for your approval', sub: 'Total ₹4.8 L · Joshi Gifts, Ananya Hotels, RK Traders', cta: 'Review', primary: false },
    { id: 'stock', icon: Package, title: 'Steel bottle 750 ml is running low', sub: '40 left · sells about 25 a day', cta: 'Reorder', primary: false },
  ];

  const downloadCsv = () => {
    const csv = ['Lead,Source,Interested In,Value,Stage,Owner,First Reply', ...LATEST_LEADS.map((l) => `"${l.name}","${l.source}","${l.interest}","${l.value}","${l.stage}","${l.owner}","${l.reply}"`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${tenantName.toLowerCase().replace(/\s+/g, '-')}-dashboard-report.csv`;
    a.click();
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <header className="flex flex-wrap items-end justify-between gap-4 px-6 pt-6 pb-5 lg:px-8">
        <div>
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-ink">Dashboard</h1>
          <p className="mt-1 text-[13px] text-ink-soft">Month to date, 1–16 Dec 2026, compared with 1–16 Nov</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedTabs options={TIMEFRAMES} value={timeframe} onChange={setTimeframe} />
          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-paper"
          >
            <Download className="size-3.5" aria-hidden />
            Download report
          </button>
        </div>
      </header>

      <div className="space-y-5 px-6 lg:px-8">
        {/* 4 KPI cards */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="panel p-5">
            <p className="text-xs font-medium text-ink-soft">New leads</p>
            <p className="rise num mt-2 text-[34px] leading-none font-semibold tracking-tight text-ink">{leadsCount}</p>
            <div className="mt-3 flex items-center gap-2 text-xs">
              <span className="rounded-full bg-success-soft px-2 py-0.5 font-medium text-success">↑ 14%</span>
              <span className="text-ink-soft">vs {Math.round(251 * mult)} in November</span>
            </div>
          </div>

          <div className="rounded-[14px] bg-ink p-5 text-white shadow-sm">
            <p className="text-xs font-medium text-white/60">Median first reply</p>
            <p className="rise num mt-2 text-[34px] leading-none font-semibold tracking-tight">
              46 <span className="text-lg font-medium text-white/80">sec</span>
            </p>
            <div className="mt-3 flex items-center gap-2 text-xs">
              <span className="rounded-full bg-coral/20 px-2 py-0.5 font-medium text-coral">was 2 h 40 m</span>
              <span className="text-white/55">before RaaS</span>
            </div>
          </div>

          <div className="panel p-5">
            <p className="text-xs font-medium text-ink-soft">Revenue won</p>
            <p className="rise num mt-2 text-[34px] leading-none font-semibold tracking-tight text-ink">
              {timeframe === 'Today' ? '₹1.8 L' : timeframe === '7 days' ? '₹6.4 L' : '₹18.4 L'}
            </p>
            <div className="mt-3 flex items-center gap-2 text-xs">
              <span className="rounded-full bg-success-soft px-2 py-0.5 font-medium text-success">{Math.max(1, Math.round(9 * mult))} deals</span>
              <span className="text-ink-soft">₹2.04 L average</span>
            </div>
          </div>

          <div className="panel p-5">
            <p className="text-xs font-medium text-ink-soft">Payments due</p>
            <p className="rise num mt-2 text-[34px] leading-none font-semibold tracking-tight text-ink">
              {deals.data?.length ? inrCompact(96000000) : '₹9.6 L'}
            </p>
            <div className="mt-3 flex items-center gap-2 text-xs">
              <span className="rounded-full bg-danger-soft px-2 py-0.5 font-medium text-danger">3 overdue</span>
              <span className="text-ink-soft">11 invoices open</span>
            </div>
          </div>
        </div>

        {/* Middle 2-col: Where leads came from + Lead to sale */}
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="panel flex flex-col p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">Where leads came from</h2>
              <span className="num text-xs text-ink-soft">{leadsCount} leads</span>
            </div>
            <ul className="mt-5 space-y-3.5">
              {SOURCES.map((s) => (
                <li key={s.name} className="grid grid-cols-[96px_1fr_58px] items-center gap-3 text-[13px]">
                  <span className="text-ink-soft">{s.name}</span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-paper">
                    <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${Math.max(8, s.pct * 3)}%` }} />
                  </div>
                  <span className="num text-right text-xs">
                    <b className="font-semibold text-ink">{Math.max(1, Math.round(s.count * mult))}</b>{' '}
                    <span className="text-ink-faint">{s.pct}%</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-auto pt-5 text-xs text-ink-soft">
              Meta ads bring the most leads; Google leads book meetings at twice the rate.
            </p>
          </section>

          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">Lead to sale</h2>
              <span className="text-xs text-ink-soft">{timeframe}</span>
            </div>
            <ul className="mt-4 space-y-3">
              {FUNNEL.map((f) => {
                const widthPct = (f.count / 286) * 100;
                return (
                  <li key={f.label}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className={f.accent ? 'font-semibold text-ink' : 'text-ink-soft'}>{f.label}</span>
                      <span className="num">
                        <b className="font-semibold text-ink">{Math.max(1, Math.round(f.count * mult))}</b>
                        {f.pct && <span className="ml-1 text-ink-faint">{f.pct}</span>}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-paper">
                      <div
                        className={`h-full rounded-full transition-[width] duration-500 ${f.accent ? 'bg-coral' : 'bg-ink'}`}
                        style={{ width: `${Math.max(3, widthPct)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        {/* Attention + AI team */}
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">Needs your attention</h2>
              <span className="text-xs text-ink-soft">{attentionItems.filter((i) => !doneItems[i.id]).length} items</span>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {attentionItems.map((item) => {
                const done = doneItems[item.id];
                const Icon = item.icon;
                return (
                  <li key={item.id} className="flex items-center gap-3 py-3 first:pt-2 last:pb-0">
                    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-line bg-paper text-ink-soft">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-[13px] font-medium ${done ? 'text-ink-faint line-through' : 'text-ink'}`}>{item.title}</p>
                      <p className="truncate text-xs text-ink-soft">{item.sub}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDoneItems((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                      className={`shrink-0 rounded-[8px] px-3 py-1.5 text-xs font-medium transition-colors ${
                        done
                          ? 'bg-success-soft text-success'
                          : item.primary
                            ? 'bg-ink text-white hover:bg-ink/90'
                            : 'border border-line bg-surface text-ink hover:bg-paper'
                      }`}
                    >
                      {done ? <span className="inline-flex items-center gap-1"><Check className="size-3" /> Done</span> : item.cta}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">Your AI team this week</h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                <span className="size-1.5 rounded-full bg-success" /> All 4 working
              </span>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {AI_TEAM.map((agent) => (
                <li key={agent.name} className="flex items-center gap-3 py-3 first:pt-2 last:pb-0">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-white">
                    <RaasMark size={14} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-ink">{agent.name}</p>
                    <p className="truncate text-xs text-ink-soft">{agent.stats}</p>
                  </div>
                  <a href={agent.href} className="shrink-0 text-xs font-medium text-coral hover:underline">
                    Review work
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Latest leads table */}
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Latest leads</h2>
            <a href="#/leads" className="inline-flex items-center gap-1 text-xs font-medium text-coral hover:underline">
              All leads <ArrowRight className="size-3.5" />
            </a>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="border-b border-line text-xs font-medium text-ink-soft">
                <tr>
                  <th className="px-5 py-3 font-medium">Lead</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Interested in</th>
                  <th className="px-4 py-3 font-medium">Value</th>
                  <th className="px-4 py-3 font-medium">Stage</th>
                  <th className="px-4 py-3 font-medium">Owner</th>
                  <th className="px-5 py-3 text-right font-medium">First reply</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {LATEST_LEADS.map((lead) => (
                  <tr key={lead.name} className="hover:bg-paper/60">
                    <td className="px-5 py-3">
                      <p className="font-medium text-ink">{lead.name}</p>
                      <p className="text-xs text-ink-soft">{lead.company}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{lead.source}</td>
                    <td className="px-4 py-3 text-ink">{lead.interest}</td>
                    <td className="num px-4 py-3 font-medium text-ink">{lead.value}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${lead.stageStyle}`}>
                        {lead.stage}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {lead.isAi ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                          <span className="grid size-5 place-items-center rounded-full bg-ink text-white"><RaasMark size={10} /></span>
                          {lead.owner}
                        </span>
                      ) : (
                        <span className={lead.owner === 'Unassigned' ? 'text-ink-faint' : 'text-ink'}>{lead.owner}</span>
                      )}
                    </td>
                    <td className="num px-5 py-3 text-right text-ink-soft">
                      <span className="inline-flex items-center gap-1"><Clock className="size-3 text-ink-faint" aria-hidden />{lead.reply}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
