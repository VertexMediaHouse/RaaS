// Shared pieces of the wired screens: figure cards, panels, tables, date ranges, CSV, member names, busy/error state.
import { type ReactNode, useState } from 'react';
import { type Member, currentTenant, useList } from './api';

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());

/** Month, quarter and financial year (from 1 April) so far, as ?from=&to=. */
export const PERIODS = ['This month', 'Quarter', 'Year'] as const;
export type PeriodName = (typeof PERIODS)[number];
export function periodRange(p: PeriodName, now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth();
  const start = p === 'This month' ? new Date(y, m, 1) : p === 'Quarter' ? new Date(y, m - (m % 3), 1) : new Date(m >= 3 ? y : y - 1, 3, 1);
  return { from: iso(start), to: iso(now) };
}
export const rangeQuery = (r: { from: string; to: string }) => `from=${r.from}&to=${r.to}`;

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

export const Chip = ({ tone = 'plain', children }: { tone?: 'good' | 'bad' | 'warn' | 'plain' | 'dark'; children: ReactNode }) => (
  <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${{
    good: 'bg-success-soft text-success', bad: 'bg-danger-soft text-danger', warn: 'bg-marigold-soft text-[#7A5200]',
    plain: 'bg-paper text-ink-soft', dark: 'bg-ink text-white',
  }[tone]}`}>{children}</span>
);

/** A change against the period before, as a chip and "vs <dates>"; `better` says which way is good. Nothing to compare: `none`.
 *  unit '%': the change as a percent of `before`. */
export function Delta({ now, before, unit, better, vs, none }: { now: number | null; before: number | null; unit: string; better: 'up' | 'down'; vs?: string; none: string }) {
  const percent = unit === '%';
  if (now === null || before === null || (percent && !before)) return <span>{none}</span>;
  const d = percent ? Math.round(((now - before) / before) * 100) : Math.round((now - before) * 10) / 10;
  return <>{d ? <Chip tone={(d > 0) === (better === 'up') ? 'good' : 'bad'}>{d > 0 ? '↑' : '↓'} {Math.abs(d)}{percent ? '' : ' '}{unit}</Chip> : <Chip>no change</Chip>}<span>vs {vs}</span></>;
}

/** A figure tile: label, big number, a line of chips and notes under it. */
export function Card({ label, value, children, dark }: { label: string; value: ReactNode; children?: ReactNode; dark?: boolean }) {
  return (
    <div className={dark ? 'rounded-[14px] bg-ink p-5 text-white shadow-sm' : 'panel p-5'}>
      <p className={`text-xs font-medium ${dark ? 'text-white/60' : 'text-ink-soft'}`}>{label}</p>
      <p className="rise num mt-2 text-[30px] leading-none font-semibold tracking-tight">{value}</p>
      <div className="mt-3 flex min-h-5 flex-wrap items-center gap-2 text-xs">{children}</div>
    </div>
  );
}
export const Cards = ({ children }: { children: ReactNode }) => <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;

export function Panel({ title, right, children, flush, className = '' }: { title: ReactNode; right?: ReactNode; children: ReactNode; flush?: boolean; className?: string }) {
  return (
    <section className={`panel ${flush ? 'overflow-hidden' : 'p-5'} ${className}`}>
      <div className={`flex flex-wrap items-center justify-between gap-3 ${flush ? 'border-b border-line px-5 py-4' : ''}`}>
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {right && <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">{right}</div>}
      </div>
      {children}
    </section>
  );
}

/** A table inside a flush Panel. head: column names; a name starting with '>' is right-aligned. */
export function DataTable({ head, minWidth = 680, children }: { head: string[]; minWidth?: number; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[13px]" style={{ minWidth }}>
        <thead className="border-b border-line text-xs text-ink-soft">
          <tr>{head.map((h, i) => <th key={i} scope="col" className={`px-4 py-3 font-medium first:pl-5 last:pr-5 ${h.startsWith('>') ? 'text-right' : ''}`}>{h.replace(/^>/, '')}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}
/** Cell classes matching DataTable's header padding. */
export const td = 'px-4 py-3 first:pl-5 last:pr-5';
export const tdNum = `${td} num text-right`;

export function Bar({ value, max, tone = 'ink' }: { value: number; max: number; tone?: 'ink' | 'coral' | 'soft' }) {
  const w = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-paper">
      <div className={`h-full rounded-full transition-[width] duration-500 ${tone === 'coral' ? 'bg-coral' : tone === 'soft' ? 'bg-coral-soft' : 'bg-ink'}`}
        style={{ width: `${value > 0 ? Math.max(3, w) : 0}%` }} />
    </div>
  );
}

/** Rows (or CSV text the API made) to a .csv download named after the business. */
export function downloadCsv(name: string, rows: (string | number | null | undefined)[][] | string) {
  const cell = (v: string | number | null | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([typeof rows === 'string' ? rows : rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  a.download = `${(currentTenant()?.name ?? 'raas').toLowerCase().replace(/\s+/g, '-')}-${name}-${today()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** The business's people, and a user id -> name lookup. */
export function useMembers() {
  const members = useList<Member>('/members?limit=500').data ?? [];
  const name = (id: string | null | undefined, none = 'Unassigned') =>
    id ? members.find((m) => m.user_id === id)?.display_name || members.find((m) => m.user_id === id)?.email || 'Someone' : none;
  return { members: members.filter((m) => m.status === 'active'), name };
}

/** One action at a time with its error: run(() => api(...)) then `after` (usually a reload). */
export function useRun(after?: () => unknown) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    try { await fn(); await after?.(); return true; }
    catch (e) { setError((e as Error).message); return false; }
    finally { setBusy(false); }
  };
  return { run, busy, error, setError };
}

/** A filter dropdown in the screens' style: "Stage  All ▾". */
export function FilterSelect({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: [string, string][];
}) {
  return (
    <label className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-1.5 text-xs">
      <span className="text-ink-soft">{label}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="bg-transparent font-medium text-ink outline-none">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

/** An error inside a form or modal (ErrorNote has page margins). */
export const FormError = ({ message }: { message?: string }) =>
  message ? <p role="alert" className="rounded-[10px] bg-danger-soft p-2.5 text-xs text-danger">{message}</p> : null;
