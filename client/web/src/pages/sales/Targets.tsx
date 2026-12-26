import { Target } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api, useApi } from '../../api';
import { inr, inrCompact } from '../../format';
import { Bar, Card, Cards, DataTable, FormError, Panel, iso, pct, td, today, useRun } from '../../kit';
import { Empty, ErrorNote, Loading, Modal, PageHeader, btn, inputAutoCls, inputCls } from '../../ui';
import { type Employee, type Kpi, type KpiTarget, type SalesSummary, isRevenue, monthName, useTargets } from './data';

const money = (k: Kpi, n: number) => (isRevenue(k) || k.unit === '₹' ? inrCompact(n * 100) : `${n}${k.unit ? ` ${k.unit}` : ''}`);

export default function Targets() {
  const [month, setMonth] = useState(today().slice(0, 7));
  const start = `${month}-01`;
  const [y, m] = month.split('-').map(Number);
  const end = iso(new Date(y, m, 0));
  const t = useTargets(start);
  const s = useApi<SalesSummary>(`/crm/summary?from=${start}&to=${end < today() ? end : today()}`);
  const [editing, setEditing] = useState(false);

  const kpis = [...t.kpis.filter((k) => k.period === 'month')].sort((a, b) => Number(isRevenue(b)) - Number(isRevenue(a)));
  const people = t.employees.filter((e) => e.status !== 'exited' && (e.user_id || t.targets.some((x) => x.employee === e.id)));
  const target = (k: Kpi, e: Employee) => t.targets.find((x) => x.kpi === k.id && x.employee === e.id);
  /** Revenue is deals won by the person; other KPIs are what HR counts or someone typed in. */
  const actual = (k: Kpi, e: Employee) => (isRevenue(k)
    ? (s.data?.by_owner.find((o) => o.owner_user_id === e.user_id)?.won_paise ?? 0) / 100
    : Number(target(k, e)?.actual ?? 0));
  const goal = t.revenueTarget();
  const won = people.reduce((n, e) => n + (t.revenue ? actual(t.revenue, e) : 0), 0);
  const onTrack = t.revenue ? people.filter((e) => target(t.revenue!, e) && actual(t.revenue!, e) >= Number(target(t.revenue!, e)!.target)).length : 0;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Targets" breadcrumb="Sales" sub="What each person should bring in this month, and how far they are.">
        <input type="month" aria-label="Month" value={month} max={today().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} className={inputAutoCls} />
        {t.allowed && <button type="button" className={btn.primary} onClick={() => setEditing(true)} disabled={!t.employees.length}><Target className="size-4" />Set targets</button>}
      </PageHeader>
      {s.error && <ErrorNote message={s.error} />}
      {!t.allowed ? <Empty title="Targets are kept in HR">Ask the owner for access to HR to see and set targets.</Empty>
        : !s.data ? <Loading />
        : !t.employees.length ? <Empty title="No team in HR yet">Add your people in <a className="underline" href="#/hr">Employees</a>, then set their targets here.</Empty>
        : (
          <div className="space-y-5 px-6 lg:px-8">
            <Cards>
              <Card label={`${monthName(start)} revenue`} value={inrCompact(won * 100)}>{goal ? <span>{pct(won, goal)}% of {inrCompact(goal * 100)}</span> : <span>no revenue target set</span>}</Card>
              <Card label="Team target" value={goal ? inrCompact(goal * 100) : '–'}><span>sum of everyone's revenue targets</span></Card>
              <Card label="Reached target" value={`${onTrack} of ${people.length}`}><span>people at or over revenue target</span></Card>
              <Card label="Still to win" value={goal ? inrCompact(Math.max(0, goal - won) * 100) : '–'}><span>{s.data.open.count} open deals worth {inrCompact(s.data.open.value_paise)}</span></Card>
            </Cards>
            <Panel title="Target vs achieved" right={<span>revenue counts deals won by their owner</span>} flush>
              {kpis.length ? (
                <DataTable head={['Salesperson', ...kpis.map((k) => k.name)]} minWidth={300 + kpis.length * 200}>
                  {people.map((e) => (
                    <tr key={e.id}>
                      <td className={td}><p className="font-medium">{e.name}</p><p className="text-xs text-ink-soft">{e.designation}</p></td>
                      {kpis.map((k) => {
                        const goalOf = Number(target(k, e)?.target ?? 0), got = actual(k, e);
                        return (
                          <td key={k.id} className={`${td} w-52`}>
                            {goalOf ? <div className="space-y-1">
                              <p className="num text-[13px]"><span className="font-medium">{money(k, got)}</span> <span className="text-ink-soft">of {money(k, goalOf)}</span></p>
                              <Bar value={got} max={goalOf} tone={got >= goalOf ? 'coral' : 'ink'} />
                            </div> : <span className="text-xs text-ink-soft">no target{got ? `, ${money(k, got)} so far` : ''}</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </DataTable>
              ) : <Empty title="No targets yet">Set targets to give each person a monthly revenue goal.</Empty>}
            </Panel>
          </div>
        )}
      {editing && <SetTargets start={start} people={t.employees.filter((e) => e.status !== 'exited')} kpis={kpis} targets={t.targets}
        onClose={() => setEditing(false)} onDone={() => { setEditing(false); t.reload(); }} />}
    </div>
  );
}

/** One input per person and monthly KPI. Makes the Revenue KPI the first time. */
function SetTargets({ start, people, kpis, targets, onClose, onDone }: {
  start: string; people: Employee[]; kpis: Kpi[]; targets: KpiTarget[]; onClose: () => void; onDone: () => void;
}) {
  const [revenue] = useState(() => kpis.find(isRevenue));
  const cols = revenue ? kpis : [{ id: 'new', name: 'Revenue', unit: '₹', period: 'month', metric_key: '' } as Kpi, ...kpis];
  const key = (k: string, e: string) => `${k}:${e}`;
  const [v, setV] = useState<Record<string, string>>(() =>
    Object.fromEntries(targets.filter((x) => x.period_start === start).map((x) => [key(x.kpi, x.employee), String(Number(x.target))])));
  const { run, busy, error } = useRun(onDone);

  const save = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const made = revenue ?? (Object.entries(v).some(([k, x]) => k.startsWith('new:') && x)
        ? await api<Kpi>('/hrms/kpis', { method: 'POST', body: { name: 'Revenue', unit: '₹', period: 'month' } }) : undefined);
      for (const k of cols) for (const p of people) {
        const raw = v[key(k.id, p.id)];
        const kpi = k.id === 'new' ? made?.id : k.id;
        if (!kpi || raw === undefined) continue;
        const had = targets.find((x) => x.kpi === kpi && x.employee === p.id && x.period_start === start);
        if (had && raw === '') await api(`/hrms/kpi-targets/${had.id}`, { method: 'DELETE' });
        else if (had && Number(raw) !== Number(had.target)) await api(`/hrms/kpi-targets/${had.id}`, { method: 'PATCH', body: { target: raw } });
        else if (!had && raw !== '') await api('/hrms/kpi-targets', { method: 'POST', body: { kpi, employee: p.id, period_start: start, target: raw } });
      }
    });
  };

  return (
    <Modal title={`Targets for ${monthName(start)}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="text-xs text-ink-soft"><tr><th className="py-1.5 text-left font-medium">Person</th>{cols.map((k) => <th key={k.id} className="px-1 text-left font-medium">{k.name}{k.unit && ` (${k.unit})`}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {people.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 pr-2">{p.name}</td>
                  {cols.map((k) => (
                    <td key={k.id} className="px-1 py-1.5">
                      <input inputMode="decimal" aria-label={`${k.name} target for ${p.name}`} value={v[key(k.id, p.id)] ?? ''} placeholder="–"
                        onChange={(e) => setV({ ...v, [key(k.id, p.id)]: e.target.value.replace(/[^\d.]/g, '') })} className={`${inputCls} min-w-24`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-ink-soft">Leave a box empty for no target. Revenue is in rupees: {inr(5000000)} is 50000.</p>
        <FormError message={error} />
        <div className="flex justify-end"><button type="submit" className={btn.primary} disabled={busy}>Save targets</button></div>
      </form>
    </Modal>
  );
}
