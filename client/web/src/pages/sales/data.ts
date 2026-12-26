import { useList } from '../../api';

/** GET /api/crm/summary?from=&to= */
export type Closed = { won: number; won_paise: number; lost: number; win_rate: number | null; days_to_close: number | null };
export type SalesSummary = {
  from: string; to: string; previous: { from: string; to: string };
  leads: { total: number; previous: number };
  closed: Closed; closed_before: Closed;
  open: { count: number; value_paise: number; due_this_month_paise: number };
  quotes_sent: number;
  by_owner: { owner_user_id: string | null; leads: number; quotes: number; won: number; won_paise: number }[];
  by_source: { channel: string; leads: number; won: number; won_paise: number; last_lead_at: string | null }[];
  closing_soon: { id: string; title: string; contact_name: string; stage: string; stage_name: string; value_paise: number;
    expected_close_on: string | null; owner_user_id: string | null }[];
  lost_reasons: { reason: string; count: number }[];
};

export type Kpi = { id: string; name: string; unit: string; period: 'month' | 'quarter' | 'year'; metric_key: string };
export type KpiTarget = { id: string; kpi: string; employee: string; period_start: string; target: string; actual: string };
export type Employee = { id: string; user_id: string | null; name: string; designation: string; status: string; department: string | null;
  phone: string; email: string; joined_on: string | null; code: string; manager: string | null; employment_type: string };

/** The revenue KPI is the monthly one named "Revenue" (the Targets screen makes it). */
export const isRevenue = (k: Kpi) => k.period === 'month' && k.name.trim().toLowerCase() === 'revenue';

/** Monthly KPI targets of one month with the people they belong to. Empty without HR access (403). */
export function useTargets(monthStart: string) {
  const kpis = useList<Kpi>('/hrms/kpis?limit=500');
  const targets = useList<KpiTarget>(`/hrms/kpi-targets?period_start=${monthStart}&limit=500`);
  const employees = useList<Employee>('/hrms/employees?limit=500');
  const revenue = kpis.data?.find(isRevenue);
  const userOf = (employeeId: string) => employees.data?.find((e) => e.id === employeeId)?.user_id ?? null;
  /** Rupees of revenue target for a user (or everyone with no argument). */
  const revenueTarget = (userId?: string | null) => (targets.data ?? [])
    .filter((t) => revenue && t.kpi === revenue.id && (userId === undefined || userOf(t.employee) === userId))
    .reduce((n, t) => n + Number(t.target), 0);
  const reload = () => Promise.all([kpis.reload(), targets.reload(), employees.reload()]);
  return { kpis: kpis.data ?? [], targets: targets.data ?? [], employees: employees.data ?? [], revenue, revenueTarget, reload,
    allowed: !kpis.error };
}

export const monthStart = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
export const monthName = (start: string) => new Date(`${start}T00:00`).toLocaleDateString('en-GB', { month: 'long' });
