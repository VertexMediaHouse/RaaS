import { Plus, UserPlus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { type Member, api, useList } from '../../api';
import { Chip, DataTable, FormError, Panel, plural, td, useRun } from '../../kit';
import { ErrorNote, Field, Loading, Modal, PageHeader, btn, inputCls } from '../../ui';

export type TeamMember = Member & { phone: string; custom_role: string | null };
export type Role = { id: string; name: string; permissions: string[]; record_scope: 'all' | 'team' | 'own' };
type Level = 'none' | 'view' | 'full';

// Rows of the role table: a label and the permission prefixes it stands for. Full = '<prefix>.*', View = '<prefix>.*.view'.
export const AREAS: [string, string[]][] = [
  ['Contacts', ['core.contact']], ['Items and prices', ['core.item', 'core.pricelist']], ['Marketing', ['marketing']], ['Sales', ['crm', 'sales']],
  ['Accounts', ['accounting']], ['Inventory', ['inventory']], ['HR', ['hrms']], ['Tasks', ['tasks']], ['Bookings', ['booking']],
  ['Events', ['events']], ['Requirements', ['marketplace']], ['Website', ['sites']],
];
const BASE: Record<string, string> = { owner: 'Owner', admin: 'Admin', member: 'Member', accountant: 'Accountant' };
const SCOPE = { all: 'all records', team: "their team's records", own: 'own records only' };

export const levelOf = (role: Role, prefixes: string[]): Level =>
  prefixes.every((p) => role.permissions.includes(`${p}.*`)) ? 'full' : prefixes.every((p) => role.permissions.includes(`${p}.*.view`)) ? 'view' : 'none';
const permsFor = (levels: Record<string, Level>) => AREAS.flatMap(([label, prefixes]) =>
  levels[label] === 'full' ? prefixes.map((p) => `${p}.*`) : levels[label] === 'view' ? prefixes.map((p) => `${p}.*.view`) : []);

export default function Team() {
  const members = useList<TeamMember>('/members?limit=500');
  const roles = useList<Role>('/roles?limit=500');
  const [editing, setEditing] = useState<TeamMember | 'invite'>();
  const [role, setRole] = useState<Role | 'new'>();
  const reload = () => Promise.all([members.reload(), roles.reload()]);
  const all = roles.data ?? [];
  const roleOf = (m: TeamMember) => all.find((r) => r.id === m.custom_role);
  const modules = (m: TeamMember) => {
    if (m.role === 'owner' || m.role === 'admin') return 'All modules';
    const r = roleOf(m);
    if (!r) return 'All, except HR, approvals and team settings';
    const parts = AREAS.map(([label, p]) => [label, levelOf(r, p)] as const).filter(([, l]) => l !== 'none');
    return parts.length ? parts.map(([label, l]) => (l === 'view' ? `${label} (view only)` : label)).join(', ') : 'Nothing yet';
  };
  const people = (members.data ?? []).filter((m) => m.status !== 'disabled');
  const err = members.error || roles.error;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Team and roles" breadcrumb="Settings" sub="Give each person only the modules they need. Owners and admins see everything." />
      {err && <ErrorNote message={err} />}
      {!members.data || !roles.data ? !err && <Loading /> : (
        <div className="space-y-5 px-6 lg:px-8">
          <Panel title={`Users · ${plural(people.length, 'person', 'people')}`} flush
            right={<button type="button" className={btn.primary} onClick={() => setEditing('invite')}><UserPlus className="size-4" />Invite user</button>}>
            <DataTable head={['User', 'Role', 'Modules', '']} minWidth={640}>
              {[...(members.data ?? [])].sort((x, y) => Number(y.role === 'owner') - Number(x.role === 'owner')).map((m) => (
                <tr key={m.id} className={m.status === 'disabled' ? 'text-ink-soft' : ''}>
                  <td className={td}><span className="font-medium">{m.display_name || m.email || m.phone || 'Unnamed'}</span>
                    <span className="block text-xs text-ink-soft">{m.email || m.phone || '–'}</span></td>
                  <td className={td}><span className="flex flex-wrap gap-1.5"><Chip tone={m.role === 'owner' ? 'dark' : 'plain'}>{roleOf(m)?.name ?? BASE[m.role] ?? m.role}</Chip>
                    {m.status === 'invited' && <Chip tone="warn">Invited</Chip>}{m.status === 'disabled' && <Chip tone="bad">Disabled</Chip>}</span></td>
                  <td className={`${td} text-[13px]`}>{modules(m)}</td>
                  <td className={`${td} text-right`}><button type="button" className={btn.ghost} onClick={() => setEditing(m)} aria-label={`Edit ${m.display_name || m.email || m.phone}`}>Edit</button></td>
                </tr>
              ))}
            </DataTable>
          </Panel>
          <Panel title="What each role can do" flush right={<button type="button" className={btn.ghost} onClick={() => setRole('new')}><Plus className="size-4" />New role</button>}>
            {all.length ? (
              <DataTable head={['Module', ...all.map((r) => r.name)]} minWidth={240 + all.length * 120}>
                {AREAS.map(([label, prefixes]) => (
                  <tr key={label}>
                    <td className={`${td} font-medium`}>{label}</td>
                    {all.map((r) => {
                      const l = levelOf(r, prefixes);
                      return <td key={r.id} className={td}>{l === 'none' ? <span className="text-ink-soft">–</span> : <Chip tone={l === 'full' ? 'good' : 'plain'}>{l === 'full' ? 'Full' : 'View'}</Chip>}</td>;
                    })}
                  </tr>
                ))}
                <tr>
                  <td className={`${td} text-ink-soft`}>Sees</td>
                  {all.map((r) => (
                    <td key={r.id} className={`${td} text-xs text-ink-soft`}>{SCOPE[r.record_scope]}
                      <button type="button" className="ml-2 font-medium text-ink underline" onClick={() => setRole(r)} aria-label={`Edit role ${r.name}`}>Edit</button></td>
                  ))}
                </tr>
              </DataTable>
            ) : <p className="p-5 text-[13px] text-ink-soft">No roles yet. Without one, a member sees everything except HR, approvals and team settings. Make a role to give someone less.</p>}
          </Panel>
        </div>
      )}
      {editing && <MemberForm member={editing === 'invite' ? undefined : editing} roles={all} onClose={() => setEditing(undefined)} onSaved={reload} />}
      {role && <RoleForm role={role === 'new' ? undefined : role} used={(members.data ?? []).some((m) => role !== 'new' && m.custom_role === role.id)}
        onClose={() => setRole(undefined)} onSaved={reload} />}
    </div>
  );
}

function MemberForm({ member, roles, onClose, onSaved }: { member?: TeamMember; roles: Role[]; onClose: () => void; onSaved: () => unknown }) {
  const [f, setF] = useState({ display_name: member?.display_name ?? '', phone: member?.phone ?? '', email: member?.email ?? '',
    role: member?.role ?? 'member', custom_role: member?.custom_role ?? '', status: member?.status ?? 'active' });
  const { run, busy, error } = useRun(onSaved);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const base = f.role === 'owner' || f.role === 'admin';
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { display_name: f.display_name, role: f.role, custom_role: base ? null : f.custom_role || null };
    const ok = await run(() => (member
      ? api(`/members/${member.id}`, { method: 'PATCH', body: { ...body, ...(member.status !== 'invited' && { status: f.status }) } })
      : api('/members/invite', { method: 'POST', body: { ...body, phone: f.phone, email: f.email } })));
    if (ok) onClose();
  };
  return (
    <Modal title={member ? member.display_name || 'Edit user' : 'Invite user'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name"><input className={inputCls} required value={f.display_name} onChange={set('display_name')} /></Field>
        {!member && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Phone"><input className={inputCls} type="tel" value={f.phone} onChange={set('phone')} placeholder="98450 12345" /></Field>
          <Field label="Email"><input className={inputCls} type="email" value={f.email} onChange={set('email')} /></Field>
        </div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Access">
            <select className={inputCls} value={f.role} onChange={set('role')}>
              <option value="member">Member</option><option value="accountant">Accountant</option><option value="admin">Admin (everything)</option><option value="owner">Owner</option>
            </select>
          </Field>
          <Field label="Role">
            <select className={inputCls} value={base ? '' : f.custom_role} onChange={set('custom_role')} disabled={base}>
              <option value="">{base ? 'Everything' : 'No role: all but HR and settings'}</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
        </div>
        {member && member.status !== 'invited' && (
          <Field label="Status"><select className={inputCls} value={f.status} onChange={set('status')}><option value="active">Active</option><option value="disabled">Disabled (cannot sign in)</option></select></Field>
        )}
        {!member && <p className="text-xs text-ink-soft">Nothing is sent. They join when they sign in with this phone or email, so tell them yourself.</p>}
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          {member?.status === 'invited' && <button type="button" className={btn.danger} disabled={busy}
            onClick={async () => { if (await run(() => api(`/members/${member.id}`, { method: 'DELETE' }))) onClose(); }}>Cancel invite</button>}
          <button type="submit" className={btn.primary} disabled={busy || (!member && !f.phone && !f.email)}>{member ? 'Save' : 'Invite'}</button>
        </div>
      </form>
    </Modal>
  );
}

function RoleForm({ role, used, onClose, onSaved }: { role?: Role; used: boolean; onClose: () => void; onSaved: () => unknown }) {
  const [name, setName] = useState(role?.name ?? '');
  const [scope, setScope] = useState<Role['record_scope']>(role?.record_scope ?? 'all');
  const [levels, setLevels] = useState<Record<string, Level>>(Object.fromEntries(AREAS.map(([label, p]) => [label, role ? levelOf(role, p) : 'none'])));
  const { run, busy, error } = useRun(onSaved);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Codes the table does not show (a role made elsewhere) are kept as they are.
    const shown = new Set(AREAS.flatMap(([, p]) => p.flatMap((x) => [`${x}.*`, `${x}.*.view`])));
    const permissions = [...(role?.permissions.filter((c) => !shown.has(c)) ?? []), ...permsFor(levels)];
    const body = { name, record_scope: scope, permissions };
    if (await run(() => (role ? api(`/roles/${role.id}`, { method: 'PATCH', body }) : api('/roles', { method: 'POST', body })))) onClose();
  };
  return (
    <Modal title={role ? `Role: ${role.name}` : 'New role'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} placeholder="Warehouse" /></Field>
          <Field label="Sees">
            <select className={inputCls} value={scope} onChange={(e) => setScope(e.target.value as Role['record_scope'])}>
              <option value="all">All records</option><option value="team">Their team's records</option><option value="own">Own records only</option>
            </select>
          </Field>
        </div>
        <div className="divide-y divide-line rounded-[12px] border border-line">
          {AREAS.map(([label]) => (
            <label key={label} className="flex items-center justify-between gap-3 px-3.5 py-2 text-[13px]">
              {label}
              <select aria-label={`${label} access`} className="rounded-[8px] border border-line bg-surface px-2 py-1 text-[13px]" value={levels[label]}
                onChange={(e) => setLevels({ ...levels, [label]: e.target.value as Level })}>
                <option value="none">No access</option><option value="view">View</option><option value="full">Full</option>
              </select>
            </label>
          ))}
        </div>
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          {role && !used && <button type="button" className={btn.danger} disabled={busy}
            onClick={async () => { if (await run(() => api(`/roles/${role.id}`, { method: 'DELETE' }))) onClose(); }}>Delete role</button>}
          <button type="submit" className={btn.primary} disabled={busy}>Save role</button>
        </div>
      </form>
    </Modal>
  );
}
