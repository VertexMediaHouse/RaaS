import { useList } from '../../api';
import { iso } from '../../kit';

export type Employee = {
  id: string; user_id: string | null; code: string; name: string; email: string; phone: string; designation: string; department: string | null;
  manager: string | null; employment_type: 'full_time' | 'part_time' | 'contract' | 'intern'; joined_on: string | null; exited_on: string | null;
  status: 'active' | 'on_notice' | 'exited'; archived_at: string | null;
};
export type Department = { id: string; name: string };
export type Attendance = {
  id: string; employee: string; employee_name: string; day: string; check_in_at: string | null; check_out_at: string | null;
  status: 'present' | 'absent' | 'half_day' | 'leave' | 'holiday'; source: 'mobile' | 'web' | 'manual'; check_in_lat: string | null; note: string;
};
export type Leave = {
  id: string; employee: string; employee_name: string; leave_type: string; leave_type_name: string; from_day: string; to_day: string;
  half_day: boolean; days: string; reason: string; status: 'pending' | 'approved' | 'rejected' | 'cancelled'; approval_id: string | null;
};
export type Holiday = { id: string; day: string; name: string; optional: boolean };
type Tone = 'good' | 'bad' | 'warn' | 'plain' | 'dark';

/** Everything both HR screens read; attendance for [from, to]. ponytail: 500 rows a list, enough for ~15 people a month. */
export function useHr(from: string, to: string) {
  const employees = useList<Employee>('/hrms/employees?limit=500');
  const departments = useList<Department>('/hrms/departments?limit=500');
  const attendance = useList<Attendance>(`/hrms/attendance?from=${from}&to=${to}&limit=500`);
  const leave = useList<Leave>('/hrms/leave-requests?limit=500');
  const holidays = useList<Holiday>('/hrms/holidays?limit=500');
  const reload = () => Promise.all([employees.reload(), attendance.reload(), leave.reload()]);
  return { employees, departments, attendance, leave, holidays, reload };
}

export const onLeave = (leave: Leave[], employee: string, day: string) =>
  leave.find((l) => l.employee === employee && l.status === 'approved' && l.from_day <= day && l.to_day >= day);

const LABEL: Record<Attendance['status'], [string, Tone]> = {
  present: ['Present', 'good'], half_day: ['Half day', 'warn'], absent: ['Absent', 'bad'], leave: ['On leave', 'warn'], holiday: ['Holiday', 'plain'],
};

/** A person's day: the attendance row decides, then approved leave, then a holiday; else not marked yet. */
export function dayStatus(att: Attendance | undefined, leave: Leave | undefined, holiday: Holiday | undefined, isToday: boolean): [string, Tone] {
  if (att) return LABEL[att.status];
  if (leave) return [leave.half_day ? 'Half day leave' : 'On leave', 'warn'];
  if (holiday) return [holiday.name, 'plain'];
  return [isToday ? 'Not in yet' : 'Not marked', 'plain'];
}

export const where = (a: Attendance) => (a.source === 'manual' ? 'Marked by HR' : a.source === 'web' ? 'Web' : a.check_in_lat ? 'App · location saved' : 'App');

export function hours(a: Attendance, now = new Date()) {
  if (!a.check_in_at) return null;
  const end = a.check_out_at ? new Date(a.check_out_at) : a.day === iso(now) ? now : null;
  if (!end) return null;
  return Math.max(0, Math.round((end.getTime() - new Date(a.check_in_at).getTime()) / 60000));
}
export const hm = (min: number | null) => (min === null ? '–' : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} m`);

/** "+91 98450 •••01": the screens show phones masked, as the design does. */
export const maskPhone = (p: string) => p.replace(/^\+91(\d{5})\d{3}(\d{2})$/, '+91 $1 •••$2');
export const shortName = (name: string) => name.replace(/^(\S+)\s+(\S).*$/, '$1 $2.');
