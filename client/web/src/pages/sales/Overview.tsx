import { Plus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useApi } from '../../api';
import { inr, inrCompact, shortDate } from '../../format';
import { Bar, Card, Cards, Chip, DataTable, Delta, PERIODS, type PeriodName, Panel, pct, periodRange, plural, rangeQuery, td, tdNum, useMembers } from '../../kit';
import { ErrorNote, Loading, PageHeader, SegmentedTabs, StagePill, btn } from '../../ui';
import NewLead from './NewLead';
import { type SalesSummary, monthName, monthStart, useTargets } from './data';

export default function Overview() {
  const [period, setPeriod] = useState<PeriodName>('This month');
  const s = useApi<SalesSummary>(`/crm/summary?${rangeQuery(periodRange(period))}`);
  const thisMonth = useApi<SalesSummary>(period === 'This month' ? null : '/crm/summary'); // the target panel is always the month
  const month = period === 'This month' ? s.data : thisMonth.data;
  const t = useTargets(monthStart());
  const { name } = useMembers();
  const [adding, setAdding] = useState(false);
  const d = s.data;

  const goal = t.revenueTarget() * 100;
  const now = new Date();
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
  const before = d && `${shortDate(d.previous.from)}–${shortDate(d.previous.to)}`;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Sales" breadcrumb="Sales" sub="Revenue against target, who is selling, and the deals that matter this week.">
        <SegmentedTabs options={PERIODS} value={period} onChange={setPeriod} />
        <button type="button" className={btn.primary} onClick={() => setAdding(true)}><Plus className="size-4" />Add deal</button>
      </PageHeader>
      {s.error && <ErrorNote message={s.error} />}
      {!d ? !s.error && <Loading /> : (
        <div className="space-y-5 px-6 lg:px-8">
          <Cards>
            <Card label="Revenue won" value={inrCompact(d.closed.won_paise)}>
              {period === 'This month' && goal > 0
                ? <><Chip tone={d.closed.won_paise >= goal ? 'good' : 'warn'}>{pct(d.closed.won_paise, goal)}% of target</Chip>target {inrCompact(goal)}</>
                : <span>{plural(d.closed.won, 'deal')} won</span>}
            </Card>
            <Card label="Open pipeline" value={inrCompact(d.open.value_paise)}>
              <span>{plural(d.open.count, 'deal')}, {inrCompact(d.open.due_this_month_paise)} due this month</span>
            </Card>
            <Card label="Win rate" value={d.closed.win_rate === null ? '–' : `${d.closed.win_rate}%`}>
              <Delta now={d.closed.win_rate} before={d.closed_before.win_rate} unit="pts" better="up" vs={before} none={`${plural(d.closed.won + d.closed.lost, 'deal')} closed, none in ${before}`} />
            </Card>
            <Card label="Days to close" value={d.closed.days_to_close ?? '–'}>
              <Delta now={d.closed.days_to_close} before={d.closed_before.days_to_close} unit="days" better="down" vs={before} none="lead to won, average" />
            </Card>
          </Cards>

          <div className="grid items-start gap-5 xl:grid-cols-2">
            <Panel title={`${monthName(monthStart())} target`} right={<span>{plural(daysLeft, 'day')} left</span>}>
              {!t.allowed ? <p className="mt-3 text-[13px] text-ink-soft">Targets live in HR. Ask the owner for access.</p>
                : !goal ? <p className="mt-3 text-[13px] text-ink-soft">No revenue target this month. <a className="font-medium text-ink underline" href="#/targets">Set targets</a></p>
                : month && (
                  <div className="mt-4 space-y-3">
                    <p className="num text-[28px] font-semibold">{inrCompact(month.closed.won_paise)} <span className="text-base font-medium text-ink-soft">of {inrCompact(goal)}</span></p>
                    <Bar value={month.closed.won_paise} max={goal} tone="coral" />
                    <p className="text-xs text-ink-soft">
                      {month.closed.won_paise >= goal ? 'Target reached. ' : `${inrCompact(goal - month.closed.won_paise)} to go. `}
                      If every open deal due this month closes: {inrCompact(month.closed.won_paise + month.open.due_this_month_paise)} ({pct(month.closed.won_paise + month.open.due_this_month_paise, goal)}%).
                    </p>
                  </div>
                )}
            </Panel>

            <Panel title="Closing soon" right={<a className="font-medium text-ink underline" href="#/pipeline">Pipeline</a>} flush>
              {d.closing_soon.length ? (
                <ul className="divide-y divide-line">
                  {d.closing_soon.map((x) => (
                    <li key={x.id} className="flex items-center gap-3 px-5 py-3 text-[13px]">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink">{x.title}</p>
                        <p className="truncate text-xs text-ink-soft">{x.contact_name} · {name(x.owner_user_id)}</p>
                      </div>
                      <StagePill stage={x.stage} />
                      <span className="num w-20 text-right font-medium">{x.value_paise ? inrCompact(x.value_paise) : '–'}</span>
                      <span className="w-14 text-right text-xs text-ink-soft">{x.expected_close_on ? shortDate(x.expected_close_on) : 'no date'}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="px-5 py-6 text-[13px] text-ink-soft">No open deals.</p>}
            </Panel>
          </div>

          <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
            <Panel title={`Team, ${period.toLowerCase()}`} right={<span>leads by who owns them now</span>} flush>
              <DataTable head={['Salesperson', '>Leads', '>Quotes sent', '>Won', '>Revenue', 'Month target']} minWidth={620}>
                {d.by_owner.map((o) => {
                  const goalOf = t.revenueTarget(o.owner_user_id) * 100;
                  const won = month?.by_owner.find((m) => m.owner_user_id === o.owner_user_id)?.won_paise ?? 0;
                  return (
                    <tr key={o.owner_user_id ?? 'none'}>
                      <td className={`${td} font-medium`}>{name(o.owner_user_id)}</td>
                      <td className={tdNum}>{o.leads}</td>
                      <td className={tdNum}>{o.quotes}</td>
                      <td className={tdNum}>{o.won}</td>
                      <td className={tdNum}>{inr(o.won_paise)}</td>
                      <td className={`${td} w-44`}>{goalOf ? <div className="space-y-1"><Bar value={won} max={goalOf} /><p className="num text-xs text-ink-soft">{pct(won, goalOf)}% of {inrCompact(goalOf)}</p></div> : <span className="text-xs text-ink-soft">–</span>}</td>
                    </tr>
                  );
                })}
              </DataTable>
            </Panel>

            <Panel title="Why deals were lost">
              <Reasons rows={d.lost_reasons} empty={<p className="mt-3 text-[13px] text-ink-soft">No deals lost {period === 'This month' ? 'this month' : 'in this period'}.</p>} />
            </Panel>
          </div>
        </div>
      )}
      {adding && <NewLead onClose={() => setAdding(false)} onDone={() => { setAdding(false); s.reload(); }} />}
    </div>
  );
}

function Reasons({ rows, empty }: { rows: SalesSummary['lost_reasons']; empty: ReactNode }) {
  if (!rows.length) return empty;
  const max = Math.max(...rows.map((r) => r.count));
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((r) => (
        <li key={r.reason} className="space-y-1 text-[13px]">
          <div className="flex justify-between"><span>{r.reason}</span><span className="num text-ink-soft">{r.count}</span></div>
          <Bar value={r.count} max={max} tone="soft" />
        </li>
      ))}
    </ul>
  );
}
