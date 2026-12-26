import { Plus, Users } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api } from '../../api';
import { Card, Cards, Chip, DataTable, FilterSelect, FormError, Panel, plural, td, today, useRun } from '../../kit';
import { Empty, ErrorNote, Field, Loading, Modal, PageHeader, btn, inputCls } from '../../ui';
import { type Department, type Employee, dayStatus, maskPhone, onLeave, shortName, useHr } from './shared';

const STATUSES: [string, string][] = [['working', 'Working'], ['active', 'Active'], ['on_notice', 'On notice'], ['exited', 'Left'], ['all', 'All']];
const month = (d: string | null) => (d ? new Date(`${d}T00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : '–');

export default function Employees() {
  const day = today();
  const { employees, departments, attendance, leave, holidays, reload } = useHr(day, day);
  const [filter, setFilter] = useState({ department: 'all', status: 'working' });
  const [editing, setEditing] = useState<Employee | 'new'>();

  const all = employees.data ?? [];
  const depts = departments.data ?? [];
  const working = all.filter((e) => e.status !== 'exited');
  const rows = all.filter((e) => (filter.department === 'all' || e.department === filter.department)
    && (filter.status === 'all' || (filter.status === 'working' ? e.status !== 'exited' : e.status === filter.status)));
  const holiday = holidays.data?.find((h) => h.day === day && !h.optional);
  const status = (e: Employee) => dayStatus(attendance.data?.find((a) => a.employee === e.id), onLeave(leave.data ?? [], e.id, day), holiday, true);
  const by = (label: string) => working.filter((e) => status(e)[0] === label);
  const present = working.filter((e) => ['Present', 'Half day'].includes(status(e)[0]));
  const away = by('On leave');
  const notIn = by('Not in yet');
  const names = (list: Employee[]) => list.slice(0, 2).map((e) => shortName(e.name)).join(', ') + (list.length > 2 ? ` +${list.length - 2}` : '');

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Employees" breadcrumb="HR" sub="Records and contact details for your whole team.">
        <button type="button" className={btn.primary} onClick={() => setEditing('new')}><Plus className="size-4" />Add employee</button>
      </PageHeader>
      {employees.error && <ErrorNote message={employees.error} />}
      {!employees.data ? !employees.error && <Loading /> : (
        <div className="space-y-5 px-6 lg:px-8">
          <Cards>
            <Card label="Team" value={working.length}><span>{plural(depts.length, 'department')}</span></Card>
            <Card label="Present today" value={present.length}><span>{holiday ? holiday.name : 'checked in or marked'}</span></Card>
            <Card label="On leave" value={away.length}>{away.length ? <span>{names(away)}</span> : <span>nobody today</span>}</Card>
            <Card label="Not in yet" value={notIn.length}>{notIn.length ? <Chip tone="warn">{names(notIn)}</Chip> : <span>everyone is marked</span>}</Card>
          </Cards>

          <div className="flex flex-wrap gap-2">
            <FilterSelect label="Department" value={filter.department} onChange={(v) => setFilter({ ...filter, department: v })} options={[['all', 'All'], ...depts.map((d): [string, string] => [d.id, d.name])]} />
            <FilterSelect label="Status" value={filter.status} onChange={(v) => setFilter({ ...filter, status: v })} options={STATUSES} />
          </div>

          <Panel title="Employees" right={<span>{plural(rows.length, 'employee')}</span>} flush>
            {rows.length ? (
              <DataTable head={['Name', 'Role', 'Department', 'Phone', 'Joined', 'Today', '']} minWidth={820}>
                {rows.map((e) => {
                  const [label, tone] = status(e);
                  return (
                    <tr key={e.id}>
                      <td className={td}><span className="font-medium">{e.name}</span><span className="block text-xs text-ink-soft">{e.email || '–'}</span></td>
                      <td className={td}>{e.designation || '–'}</td>
                      <td className={td}>{depts.find((d) => d.id === e.department)?.name ?? '–'}</td>
                      <td className={`${td} num whitespace-nowrap`}>{e.phone ? maskPhone(e.phone) : '–'}</td>
                      <td className={`${td} whitespace-nowrap`}>{month(e.joined_on)}</td>
                      <td className={td}>{e.status === 'exited' ? <Chip>Left</Chip> : <Chip tone={tone}>{label}</Chip>}</td>
                      <td className={`${td} text-right`}><button type="button" className={btn.ghost} onClick={() => setEditing(e)} aria-label={`View ${e.name}`}>View</button></td>
                    </tr>
                  );
                })}
              </DataTable>
            ) : <Empty icon={<Users className="size-5" />} title={all.length ? 'Nobody matches' : 'No employees yet'}>{all.length ? 'Change the filters to see more.' : 'Add your team with Add employee.'}</Empty>}
          </Panel>
        </div>
      )}
      {editing && <EmployeeForm employee={editing === 'new' ? undefined : editing} departments={depts} onClose={() => setEditing(undefined)}
        onDone={() => { setEditing(undefined); reload(); departments.reload(); }} />}
    </div>
  );
}

function EmployeeForm({ employee, departments, onClose, onDone }: { employee?: Employee; departments: Department[]; onClose: () => void; onDone: () => void }) {
  const e = employee;
  const [f, setF] = useState({
    name: e?.name ?? '', phone: e?.phone ?? '', email: e?.email ?? '', designation: e?.designation ?? '', department: e?.department ?? '',
    newDept: '', employment_type: e?.employment_type ?? 'full_time', joined_on: e?.joined_on ?? today(), status: e?.status ?? 'active', exited_on: e?.exited_on ?? '',
  });
  const { run, busy, error } = useRun();
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) => setF({ ...f, [k]: ev.target.value });
  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    run(async () => {
      const department = f.department === 'new' ? (await api<Department>('/hrms/departments', { method: 'POST', body: { name: f.newDept } })).id : f.department || null;
      const body = { name: f.name, phone: f.phone, email: f.email, designation: f.designation, department, employment_type: f.employment_type,
        joined_on: f.joined_on || null, status: f.status, exited_on: f.status === 'exited' ? f.exited_on || null : null };
      await api(e ? `/hrms/employees/${e.id}` : '/hrms/employees', { method: e ? 'PATCH' : 'POST', body });
      onDone();
    });
  };
  return (
    <Modal title={e ? e.name : 'Add employee'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><input value={f.name} onChange={set('name')} className={inputCls} required /></Field>
          <Field label="Phone"><input type="tel" value={f.phone} onChange={set('phone')} className={inputCls} placeholder="98450 00000" /></Field>
          <Field label="Email"><input type="email" value={f.email} onChange={set('email')} className={inputCls} /></Field>
          <Field label="Role"><input value={f.designation} onChange={set('designation')} className={inputCls} placeholder="Sales executive" /></Field>
          <Field label="Department">
            <select value={f.department} onChange={set('department')} className={inputCls}>
              <option value="">None</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              <option value="new">New department…</option>
            </select>
          </Field>
          {f.department === 'new' && <Field label="Department name"><input value={f.newDept} onChange={set('newDept')} className={inputCls} required /></Field>}
          <Field label="Type">
            <select value={f.employment_type} onChange={set('employment_type')} className={inputCls}>
              <option value="full_time">Full time</option><option value="part_time">Part time</option><option value="contract">Contract</option><option value="intern">Intern</option>
            </select>
          </Field>
          <Field label="Joined"><input type="date" value={f.joined_on} onChange={set('joined_on')} className={inputCls} /></Field>
          {e && (
            <Field label="Status">
              <select value={f.status} onChange={set('status')} className={inputCls}>
                <option value="active">Active</option><option value="on_notice">On notice</option><option value="exited">Left</option>
              </select>
            </Field>
          )}
          {f.status === 'exited' && <Field label="Last day"><input type="date" value={f.exited_on} onChange={set('exited_on')} className={inputCls} required /></Field>}
        </div>
        <FormError message={error} />
        <div className="flex justify-end"><button type="submit" className={btn.primary} disabled={busy}>{e ? 'Save' : 'Add employee'}</button></div>
      </form>
    </Modal>
  );
}
