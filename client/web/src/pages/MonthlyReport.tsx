import { Camera, Download, MessageSquare, PhoneCall, Send, Star } from 'lucide-react';
import { useState } from 'react';
import { currentTenant } from '../api';
import { DemoStrip, PageHeader, RaasMark } from '../ui';

const MONTHS = ['November 2026', 'October 2026', 'September 2026'] as const;

const METRICS = [
  { label: 'Leads', value: '512', sub: '↑ 21% vs October', up: true },
  { label: 'Replied under 1 min', value: '97%', sub: 'was 31% in August' },
  { label: 'Meetings and demos', value: '58', sub: '11% of leads' },
  { label: 'Deals won', value: '17', sub: '₹1.84 L average' },
  { label: 'Revenue won', value: '₹31.2 L', sub: '↑ ₹6.8 L vs October', up: true },
  { label: 'Payments collected', value: '₹27.8 L', sub: 'overdue down to ₹6.1 L' },
];

const COMPARISON = [
  { result: 'Median first reply', before: '2 h 40 m', now: '44 sec', change: '218× faster' },
  { result: 'Leads followed up', before: '54%', now: '98%', change: '+44 pts' },
  { result: 'Lead to meeting', before: '6%', now: '11%', change: '+5 pts' },
  { result: 'Google rating', before: '4.1 (176 reviews)', now: '4.6 (214 reviews)', change: '+38 reviews' },
  { result: 'Overdue payments', before: '₹14.2 L', now: '₹6.1 L', change: '−₹8.1 L' },
];

const AI_WORK = [
  { icon: MessageSquare, title: '1,240 WhatsApp chats answered', sub: '82% without the team · 96 handed over hot' },
  { icon: Camera, title: '26 posts and reels published', sub: 'Reach 1.1 L · 22 DMs turned into leads' },
  { icon: Star, title: '61 Google reviews replied to', sub: 'Rating up from 4.4 to 4.6' },
  { icon: PhoneCall, title: '210 AI calls made', sub: '23 meetings booked · 642 minutes' },
];

const FOCUS_ITEMS = [
  { num: '01', text: 'Call the 23 hot leads the AI flagged but the team did not call within a day.' },
  { num: '02', text: 'Run the Christmas offer to 1,240 past buyers (drafted, waiting for approval).' },
  { num: '03', text: 'Collect ₹6.1 L overdue: 3 clients get automatic reminders every 4 days.' },
];

export default function MonthlyReport() {
  const [month, setMonth] = useState<(typeof MONTHS)[number]>('November 2026');
  const [shared, setShared] = useState(false);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader
        breadcrumb="Dashboard"
        title="Monthly report"
        sub="Sent to you on the 1st of every month, on WhatsApp and email"
      >
        <select
          aria-label="Select month"
          value={month}
          onChange={(e) => setMonth(e.target.value as (typeof MONTHS)[number])}
          className="rounded-[10px] border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink"
        >
          {MONTHS.map((m) => (
            <option key={m} value={m}>Month {m}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setShared(true)}
          className="inline-flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-paper"
        >
          <Send className="size-3.5" aria-hidden />
          {shared ? 'Not sent: sample report' : 'Share on WhatsApp'}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-[10px] bg-ink px-4 py-2 text-xs font-medium text-white hover:bg-ink/90"
        >
          <Download className="size-3.5" aria-hidden />
          Download PDF
        </button>
      </PageHeader>
      <DemoStrip>Sample report from the design. Your own monthly report needs the report job, which is not built yet.</DemoStrip>

      <div className="px-6 lg:px-8">
        <article className="panel p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-ink-soft">
              <RaasMark size={14} />
              <span>RaaS results report · {currentTenant()?.name ?? 'Your business'}</span>
            </div>
            <span className="rounded-full bg-paper px-3 py-1 text-xs font-medium text-ink-soft">Sent 1 Dec</span>
          </div>

          <h2 className="mt-3 text-[28px] font-semibold tracking-tight text-ink">{month}</h2>
          <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
            You won ₹31.2 L from 17 deals. Leads were answered in 44 seconds on average, and overdue payments fell by ₹8.1 L since August.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {METRICS.map((m) => (
              <div key={m.label} className="rounded-[12px] bg-paper p-4">
                <p className="text-xs text-ink-soft">{m.label}</p>
                <p className="num mt-1.5 text-[24px] font-semibold tracking-tight text-ink">{m.value}</p>
                <p className={`mt-1 text-xs ${m.up ? 'font-medium text-success' : 'text-ink-soft'}`}>{m.sub}</p>
              </div>
            ))}
          </div>

          <div className="mt-8">
            <h3 className="text-[15px] font-semibold text-ink">Before and with RaaS</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-[13px]">
                <thead className="border-b border-line text-xs text-ink-soft">
                  <tr>
                    <th className="py-2.5 font-medium">Result</th>
                    <th className="py-2.5 text-right font-medium">August (before RaaS)</th>
                    <th className="py-2.5 text-right font-medium">November</th>
                    <th className="py-2.5 text-right font-medium">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {COMPARISON.map((row) => (
                    <tr key={row.result}>
                      <td className="py-3 font-medium text-ink">{row.result}</td>
                      <td className="num py-3 text-right text-ink-soft">{row.before}</td>
                      <td className="num py-3 text-right font-medium text-ink">{row.now}</td>
                      <td className="py-3 text-right">
                        <span className="inline-flex rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
                          {row.change}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-8 grid gap-8 border-t border-line pt-7 md:grid-cols-2">
            <div>
              <h3 className="text-[15px] font-semibold text-ink">What your AI team did</h3>
              <ul className="mt-4 space-y-3.5">
                {AI_WORK.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.title} className="flex items-start gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-[8px] border border-line bg-paper text-ink-soft">
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <div>
                        <p className="text-[13px] font-medium text-ink">{item.title}</p>
                        <p className="text-xs text-ink-soft">{item.sub}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <h3 className="text-[15px] font-semibold text-ink">Focus for December</h3>
              <ol className="mt-4 space-y-4">
                {FOCUS_ITEMS.map((item) => (
                  <li key={item.num} className="flex items-start gap-3 text-[13px]">
                    <span className="num font-semibold text-coral">{item.num}</span>
                    <span className="leading-relaxed text-ink">{item.text}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
