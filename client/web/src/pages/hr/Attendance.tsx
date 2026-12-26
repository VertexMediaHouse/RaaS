import { CalendarCheck } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api';
import { shortDate, time } from '../../format';
import { Chip, DataTable, FilterSelect, FormError, Panel, iso, plural, td, tdNum, today, useRun } from '../../kit';
import { Empty, ErrorNote, Loading, PageHeader, SegmentedTabs, btn } from '../../ui';
import { type Attendance as Att, type Employee, type Leave, dayStatus, hm, hours, onLeave, useHr, where } from './shared';

const TABS = ['Today', 'This week', 'This month'] as const;
type Tab = (typeof TABS)[number];
const MARK: [string, string][] = [['present', 'Present'], ['half_day', 'Half day'], ['absent', 'Absent']];

function range(tab: Tab, now = new Date()) {
  const start = new Date(now);
  if (tab === 'This week') start.setDate(now.getDate() - ((now.getDay() + 6) % 7)); // from Monday
  if (tab === 'This month') start.setDate(1);
  return { from: iso(start), to: iso(now) };
}
const days = (from: string, to: string) => {
  const out: string[] = [];
  for (const d = new Date(`${from}T00:00`); iso(d) <= to; d.setDate(d.getDate() + 1)) out.push(iso(d));
  return out;
};
const leaveWhen = (l: Leave) => `${l.half_day ? 'Half day' : l.leave_type_name} · ${l.from_day === l.to_day ? shortDate(l.from_day) : `${shortDate(l.from_day)} to ${shortDate(l.to_day)}`}`;

export default function Attendance() {
  const [tab, setTab] = useState<Tab>('Today');
  const [dept, setDept] = useState('all');
  const day = today();
  const { from, to } = range(tab);
  const { employees, departments, attendance, leave, holidays, reload } = useHr(from, to);
  const { run, busy, error } = useRun(reload);

  const depts = departments.data ?? [];
  const people = (employees.data ?? []).filter((e) => e.status !== 'exited' && (dept === 'all' || e.department === dept));
  const rows = attendance.data ?? [];
  const leaves = leave.data ?? [];
  const off = new Set((holidays.data ?? []).filter((h) => !h.optional).map((h) => h.day));
  const holiday = holidays.data?.find((h) => h.day === day && !h.optional);
  const deptName = (e: Employee) => depts.find((d) => d.id === e.department)?.name ?? '';
  const todayOf = (e: Employee) => rows.find((a) => a.employee === e.id && a.day === day);
  const status = (e: Employee) => dayStatus(todayOf(e), onLeave(leaves, e.id, day), holiday, true);
  const count = (label: string) => people.filter((e) => status(e)[0] === label).length;
  const pending = leaves.filter((l) => l.status === 'pending').sort((a, b) => a.from_day.localeCompare(b.from_day));
  const upcoming = (holidays.data ?? []).filter((h) => h.day >= day).slice(0, 4);

  const mark = (e: Employee, value: string) => run(() => {
    const a = todayOf(e);
    return a ? api(`/hrms/attendance/${a.id}`, { method: 'PATCH', body: { status: value } })
      : api('/hrms/attendance', { method: 'POST', body: { employee: e.id, day, status: value, source: 'manual' } });
  });
  const decide = (l: Leave, ok: boolean) => run(() => (l.approval_id
    ? api(`/approvals/${l.approval_id}/decide`, { method: 'POST', body: { status: ok ? 'approved' : 'rejected' } })
    : api(`/hrms/leave-requests/${l.id}/${ok ? 'approve' : 'reject'}`, { method: 'POST' })));

  const totals = (e: Employee) => {
    const mine = rows.filter((a) => a.employee === e.id);
    const leaveDays = days(from, to).filter((d) => !off.has(d) && onLeave(leaves, e.id, d) && !mine.some((a) => a.day === d)).length;
    return {
      present: mine.filter((a) => a.status === 'present').length, half: mine.filter((a) => a.status === 'half_day').length,
      absent: mine.filter((a) => a.status === 'absent').length, leave: leaveDays + mine.filter((a) => a.status === 'leave').length,
      minutes: mine.reduce((n, a) => n + (hours(a) ?? 0), 0),
    };
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Attendance and leave" breadcrumb="HR" sub="Check-ins from the app, marked days, leave and holidays.">
        <SegmentedTabs options={TABS} value={tab} onChange={setTab} />
      </PageHeader>
      {employees.error && <ErrorNote message={employees.error} />}
      {!employees.data || !attendance.data ? !employees.error && <Loading /> : (
        <div className="grid items-start gap-5 px-6 lg:px-8 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <FilterSelect label="Department" value={dept} onChange={setDept} options={[['all', 'All'], ...depts.map((d): [string, string] => [d.id, d.name])]} />
              {tab === 'Today' && <span className="ml-auto text-[13px] text-ink-soft">
                {holiday ? `${holiday.name} · ` : ''}{count('Present') + count('Half day')} present · {count('On leave') + count('Half day leave')} on leave · {count('Not in yet')} not in yet
              </span>}
            </div>
            <Panel title={tab === 'Today' ? `Attendance · ${new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}` : `Attendance · ${shortDate(from)} to ${shortDate(to)}`} flush>
              {!people.length ? <Empty icon={<CalendarCheck className="size-5" />} title="Nobody here">Add employees in HR &gt; Employees.</Empty> : tab === 'Today' ? (
                <DataTable head={['Employee', 'In, out', 'Where', 'Status', '>Hours', 'Mark']} minWidth={700}>
                  {people.map((e) => {
                    const a: Att | undefined = todayOf(e);
                    const [label, tone] = status(e);
                    return (
                      <tr key={e.id}>
                        <td className={td}><span className="font-medium">{e.name}</span><span className="block text-xs text-ink-soft">{deptName(e)}</span></td>
                        <td className={`${td} whitespace-nowrap`}>{a?.check_in_at ? `${time(a.check_in_at)} – ${a.check_out_at ? time(a.check_out_at) : ''}` : '–'}</td>
                        <td className={td}>{a ? where(a) : '–'}</td>
                        <td className={`${td} whitespace-nowrap`}><Chip tone={tone}>{label}</Chip></td>
                        <td className={`${tdNum} whitespace-nowrap`}>{a ? hm(hours(a)) : '–'}</td>
                        <td className={td}>
                          <select aria-label={`Mark ${e.name}`} value="" disabled={busy} onChange={(ev) => ev.target.value && mark(e, ev.target.value)}
                            className="rounded-lg border border-line bg-surface px-2 py-1 text-xs">
                            <option value="">Mark…</option>
                            {MARK.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </DataTable>
              ) : (
                <DataTable head={['Employee', '>Present', '>Half days', '>On leave', '>Absent', '>Hours']} minWidth={640}>
                  {people.map((e) => {
                    const t = totals(e);
                    return (
                      <tr key={e.id}>
                        <td className={td}><span className="font-medium">{e.name}</span><span className="block text-xs text-ink-soft">{deptName(e)}</span></td>
                        <td className={tdNum}>{t.present}</td>
                        <td className={tdNum}>{t.half}</td>
                        <td className={tdNum}>{t.leave}</td>
                        <td className={`${tdNum} ${t.absent ? 'text-danger' : ''}`}>{t.absent}</td>
                        <td className={`${tdNum} whitespace-nowrap`}>{hm(t.minutes)}</td>
                      </tr>
                    );
                  })}
                </DataTable>
              )}
            </Panel>
            <FormError message={error} />
          </div>

          <div className="space-y-5">
            <Panel title="Leave requests" right={<span>{pending.length ? `${pending.length} waiting` : 'none waiting'}</span>}>
              {pending.length ? (
                <ul className="divide-y divide-line">
                  {pending.map((l) => (
                    <li key={l.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                      <div className="text-[13px]">
                        <p className="font-medium">{l.employee_name}</p>
                        <p className="text-ink-soft">{leaveWhen(l)} · {plural(Number(l.days), 'day')}</p>
                        {l.reason && <p className="mt-1">{l.reason}</p>}
                      </div>
                      <div className="flex gap-2">
                        <button type="button" className={btn.ghost} disabled={busy} onClick={() => decide(l, false)} aria-label={`Reject ${l.employee_name}`}>Reject</button>
                        <button type="button" className={btn.dark} disabled={busy} onClick={() => decide(l, true)} aria-label={`Approve ${l.employee_name}`}>Approve</button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-[13px] text-ink-soft">Requests from the app show here.</p>}
            </Panel>
            <Panel title="Holidays">
              {upcoming.length ? (
                <ul className="space-y-2.5 text-[13px]">
                  {upcoming.map((h) => (
                    <li key={h.id} className="flex items-baseline justify-between gap-3">
                      <span><span className="num inline-block w-14 font-medium">{shortDate(h.day)}</span>{h.name}{h.optional ? ' (optional)' : ''}</span>
                      <span className="text-xs text-ink-soft">{new Date(`${h.day}T00:00`).toLocaleDateString('en-IN', { weekday: 'long' })}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-[13px] text-ink-soft">No holidays ahead.</p>}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
