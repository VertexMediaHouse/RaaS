import { Boxes, CheckCircle2, FileCheck2, IndianRupee, Plus, Users } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { type Member, api, currentUserId, useList } from '../api';
import { shortDate, time, when } from '../format';
import { Avatar, Empty, ErrorNote, Field, Loading, Modal, PageHeader, SegmentedTabs, btn, inputCls } from '../ui';

export type Task = {
  id: string; title: string; description: string; status: 'todo' | 'doing' | 'review' | 'done' | 'cancelled'; priority: string;
  assignee_user_id: string | null; due_at: string | null; completed_at: string | null; recurrence_rule: string;
  ref_type: string; source_event: string | null; created_at: string;
};
type Comment = { id: string; user_id: string; body: string; created_at: string };

const VIEWS = ['My tasks', 'Team board', 'Recurring'] as const;
const OPEN = (t: Task) => t.status === 'todo' || t.status === 'doing' || t.status === 'review';
const sameDay = (iso: string, now: Date) => new Date(iso).toDateString() === now.toDateString();

/** Which section of "My tasks" a task sits in; null hides it (old done or cancelled work). */
export function bucket(t: Task, now = new Date()): 'today' | 'overdue' | 'later' | null {
  if (!OPEN(t)) return t.status === 'done' && t.completed_at && sameDay(t.completed_at, now) ? 'today' : null;
  if (!t.due_at) return 'later';
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const due = new Date(t.due_at);
  if (due < start) return 'overdue';
  return sameDay(t.due_at, now) ? 'today' : 'later';
}

/** Where a task came from, for its pill. */
export function source(t: Task): { label: string; tone: string } {
  if (t.recurrence_rule) return { label: 'Recurring', tone: 'bg-[#E2EEF8] text-[#1F5785]' };
  const auto = { 'core.approval': 'approval', 'inventory.itemsetting': 'stock', 'crm.deal': 'lead' }[t.ref_type]
    ?? (t.ref_type.startsWith('accounting.') ? 'payment' : t.source_event ? 'RaaS' : '');
  return auto ? { label: `Auto · ${auto}`, tone: 'bg-[#FFE3DC] text-[#A42C16]' } : { label: 'Manual', tone: 'bg-[#EFEDEA] text-[#4A4641]' };
}

const FREQ: Record<string, [string, string]> = { DAILY: ['daily', 'day'], WEEKLY: ['weekly', 'week'], MONTHLY: ['monthly', 'month'], YEARLY: ['yearly', 'year'] };
export function repeatLabel(rule: string) {
  const m = /FREQ=(\w+)(?:;INTERVAL=(\d+))?/.exec(rule.toUpperCase());
  if (!m || !FREQ[m[1]]) return '';
  const n = Number(m[2] ?? 1);
  return n === 1 ? FREQ[m[1]][0] : `every ${n} ${FREQ[m[1]][1]}s`;
}

const daysLate = (iso: string) => Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 86400000));
const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export default function Tasks() {
  const me = currentUserId();
  const open = useList<Task>('/tasks/tasks?open=1&limit=500');
  // ponytail: done list is newest-created first; a long-lived task finished today may fall past 200. Add a completed_at filter if it does.
  const done = useList<Task>('/tasks/tasks?status=done&limit=200');
  const members = useList<Member>('/members?limit=500');
  const [view, setView] = useState<(typeof VIEWS)[number]>('My tasks');
  const [owner, setOwner] = useState<string>('me');
  const [due, setDue] = useState<'all' | 'week' | 'today'>('all');
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const [error, setError] = useState<string>();

  const name = (uid: string | null) => {
    if (!uid) return 'Unassigned';
    if (uid === me) return 'You';
    const m = members.data?.find((x) => x.user_id === uid);
    return m?.display_name || m?.email || 'Team member';
  };
  const reload = () => Promise.all([open.reload(), done.reload()]);
  const save = async (id: string | null, body: Partial<Task>) => {
    try {
      await api(id ? `/tasks/tasks/${id}` : '/tasks/tasks', { method: id ? 'PATCH' : 'POST', body });
      setError(undefined);
      await reload();
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  };
  const toggle = (t: Task) => save(t.id, { status: t.status === 'done' ? 'todo' : 'done' }).catch(() => {});

  const all = [...(open.data ?? []), ...(done.data ?? [])];
  const mine = all.filter((t) => owner === 'all' || t.assignee_user_id === (owner === 'me' ? me : owner));
  const weekEnd = Date.now() + 7 * 86400000;
  const inDue = (t: Task) => due === 'all' || (due === 'week' && (!t.due_at || new Date(t.due_at).getTime() < weekEnd));
  const sections = {
    today: mine.filter((t) => bucket(t) === 'today').sort((a, b) => Number(OPEN(b)) - Number(OPEN(a))),
    overdue: mine.filter((t) => bucket(t) === 'overdue'),
    later: mine.filter((t) => bucket(t) === 'later' && inDue(t)),
  };
  const loading = open.loading || done.loading;
  const loadError = open.error || done.error;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Tasks" sub="Most tasks are created automatically from leads, payments, stock and approvals.">
        <button type="button" className={btn.primary} onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden />Add task</button>
      </PageHeader>
      {(error || loadError) && <ErrorNote message={(error || loadError)!} />}

      <div className="flex flex-wrap items-center gap-2 px-6 pb-4 lg:px-8">
        <SegmentedTabs options={VIEWS} value={view} onChange={setView} />
        <label className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px]">
          <span className="text-ink-soft">Owner</span>
          <select value={owner} onChange={(e) => setOwner(e.target.value)} className="bg-transparent font-medium">
            <option value="me">Me</option>
            <option value="all">Everyone</option>
            {members.data?.filter((m) => m.user_id !== me && m.status === 'active').map((m) => (
              <option key={m.id} value={m.user_id}>{m.display_name || m.email || 'Team member'}</option>
            ))}
          </select>
        </label>
        {view === 'My tasks' && (
          <label className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px]">
            <span className="text-ink-soft">Due</span>
            <select value={due} onChange={(e) => setDue(e.target.value as typeof due)} className="bg-transparent font-medium">
              <option value="all">Any time</option>
              <option value="week">This week</option>
              <option value="today">Today</option>
            </select>
          </label>
        )}
      </div>

      {loading ? <Loading /> : (
        <div className="grid items-start gap-4 px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:px-8">
          <div className="flex min-w-0 flex-col gap-4">
            {view === 'My tasks' && (
              <>
                <Section title="Today" note={`${sections.today.filter(OPEN).length} of ${sections.today.length} left`}>
                  {sections.today.map((t) => <Row key={t.id} t={t} who={name(t.assignee_user_id)} onToggle={toggle} onOpen={setEditing} />)}
                  {!sections.today.length && <p className="py-3 text-[13px] text-ink-soft">Nothing due today.</p>}
                </Section>
                {sections.overdue.length > 0 && (
                  <Section title="Overdue" note={String(sections.overdue.length)}>
                    {sections.overdue.map((t) => <Row key={t.id} t={t} who={name(t.assignee_user_id)} onToggle={toggle} onOpen={setEditing} />)}
                  </Section>
                )}
                {due !== 'today' && (
                  <Section title="Later" note={String(sections.later.length)}>
                    {sections.later.map((t) => <Row key={t.id} t={t} who={name(t.assignee_user_id)} onToggle={toggle} onOpen={setEditing} />)}
                    {!sections.later.length && <p className="py-3 text-[13px] text-ink-soft">Nothing planned.</p>}
                  </Section>
                )}
              </>
            )}
            {view === 'Team board' && <Board tasks={mine} name={name} onSave={save} onOpen={setEditing} />}
            {view === 'Recurring' && (
              <Section title="Repeating tasks" note={String(mine.filter((t) => OPEN(t) && t.recurrence_rule).length)}>
                {mine.filter((t) => OPEN(t) && t.recurrence_rule).map((t) => (
                  <div key={t.id} className="flex flex-wrap items-center gap-3 border-t border-[#EEEBE6] py-3">
                    <button type="button" onClick={() => setEditing(t)} className="flex min-w-0 flex-1 flex-col text-left">
                      <span className="text-[14px] font-medium">{t.title}</span>
                      <span className="text-[12.5px] text-ink-soft">
                        Repeats {repeatLabel(t.recurrence_rule) || t.recurrence_rule} · next {t.due_at ? shortDate(t.due_at) : 'not set'} · {name(t.assignee_user_id)}
                      </span>
                    </button>
                    <button type="button" className={btn.ghost} onClick={() => save(t.id, { recurrence_rule: '' }).catch(() => {})}>Stop repeating</button>
                  </div>
                ))}
                {!mine.some((t) => OPEN(t) && t.recurrence_rule) && (
                  <Empty title="No repeating tasks">Add a task and pick how often it repeats.</Empty>
                )}
              </Section>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <TeamToday tasks={all} members={members.data ?? []} name={name} />
            <Section title="Tasks RaaS creates for you">
              <Rule icon={<FileCheck2 className="size-4" />} title="Something needs approval" sub="Approval task for the approver, closed when they decide" on />
              <Rule icon={<Boxes className="size-4" />} title="Stock below reorder level" sub="Reorder task for the owner" on />
              <Rule icon={<Users className="size-4" />} title="Hot lead not called in 2 hours" sub="Call task for the owner of the lead" />
              <Rule icon={<IndianRupee className="size-4" />} title="Invoice overdue" sub="Follow-up task every 4 days" />
            </Section>
          </div>
        </div>
      )}

      {editing && (
        <TaskDialog
          task={editing === 'new' ? null : editing}
          members={members.data ?? []}
          me={me}
          onClose={() => setEditing(null)}
          onSave={async (body) => { await save(editing === 'new' ? null : editing.id, body); setEditing(null); }}
        />
      )}
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="panel flex min-w-0 flex-col p-5">
      <div className="flex items-center justify-between pb-2">
        <h2 className="text-[18px] font-semibold">{title}</h2>
        {note && <span className="text-[12.5px] text-ink-soft">{note}</span>}
      </div>
      {children}
    </section>
  );
}

function Pill({ t }: { t: Task }) {
  const s = source(t);
  return <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${s.tone}`}>{s.label}</span>;
}

function Row({ t, who, onToggle, onOpen }: { t: Task; who: string; onToggle: (t: Task) => void; onOpen: (t: Task) => void }) {
  const isDone = t.status === 'done';
  const meta = isDone
    ? `Done ${t.completed_at ? time(t.completed_at) : ''}`
    : !t.due_at ? 'No due date'
    : bucket(t) === 'overdue' ? `${daysLate(t.due_at)} day${daysLate(t.due_at) > 1 ? 's' : ''} late`
    : `Due ${when(t.due_at)}`;
  return (
    <div className="flex items-center gap-3 border-t border-[#EEEBE6] py-3">
      <input type="checkbox" checked={isDone} onChange={() => onToggle(t)} aria-label={`Mark "${t.title}" ${isDone ? 'not done' : 'done'}`} className="size-[18px] shrink-0 accent-ink" />
      <button type="button" onClick={() => onOpen(t)} className="flex min-w-0 flex-1 flex-col text-left">
        <span className={`text-[14px] ${isDone ? 'text-ink-faint line-through' : ''}`}>{t.title}</span>
        <span className="text-[12.5px] text-ink-soft">
          {meta} · {who}{t.recurrence_rule ? ` · ${repeatLabel(t.recurrence_rule)}` : ''}{t.priority === 'high' || t.priority === 'urgent' ? ` · ${t.priority}` : ''}
        </span>
      </button>
      <Pill t={t} />
    </div>
  );
}

const COLUMNS = [['todo', 'To do'], ['doing', 'Doing'], ['review', 'Review'], ['done', 'Done this week']] as const;

function Board({ tasks, name, onSave, onOpen }: {
  tasks: Task[]; name: (uid: string | null) => string; onSave: (id: string, b: Partial<Task>) => Promise<void>; onOpen: (t: Task) => void;
}) {
  const weekAgo = Date.now() - 7 * 86400000;
  const move = (t: Task, status: Task['status']) => onSave(t.id, { status }).catch(() => {});
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map(([status, label]) => {
        const col = tasks.filter((t) => t.status === status && (status !== 'done' || (t.completed_at && new Date(t.completed_at).getTime() > weekAgo)));
        return (
          <section key={status} className="panel flex min-w-0 flex-col gap-2 p-4">
            <h2 className="flex justify-between text-[15px] font-semibold">{label}<span className="text-[12.5px] font-normal text-ink-soft">{col.length}</span></h2>
            {col.map((t) => (
              <article key={t.id} className="flex flex-col gap-2 rounded-[12px] border border-line bg-paper p-3">
                <button type="button" onClick={() => onOpen(t)} className="text-left text-[13.5px] font-medium">{t.title}</button>
                <div className="flex items-center justify-between gap-2 text-[12px] text-ink-soft">
                  <span>{t.due_at ? when(t.due_at) : 'No date'} · {name(t.assignee_user_id)}</span>
                  <Pill t={t} />
                </div>
                <div className="flex gap-1.5">
                  {status === 'todo' && <button type="button" className={btn.ghost} onClick={() => move(t, 'doing')}>Start</button>}
                  {status === 'doing' && <button type="button" className={btn.ghost} onClick={() => move(t, 'review')}>Send for review</button>}
                  {status !== 'done' && <button type="button" className={btn.dark} onClick={() => move(t, 'done')}>Done</button>}
                  {status === 'done' && <button type="button" className={btn.ghost} onClick={() => move(t, 'todo')}>Reopen</button>}
                </div>
              </article>
            ))}
            {!col.length && <p className="py-2 text-[12.5px] text-ink-soft">Empty</p>}
          </section>
        );
      })}
    </div>
  );
}

function TeamToday({ tasks, members, name }: { tasks: Task[]; members: Member[]; name: (uid: string | null) => string }) {
  const rows = members.filter((m) => m.status === 'active').map((m) => {
    const today = tasks.filter((t) => t.assignee_user_id === m.user_id && bucket(t) === 'today');
    return { uid: m.user_id, total: today.length, done: today.filter((t) => t.status === 'done').length };
  }).filter((r) => r.total > 0);
  return (
    <Section title="Team today">
      {rows.map((r) => (
        <div key={r.uid} className="flex items-center gap-3 border-t border-[#EEEBE6] py-2.5">
          <Avatar name={name(r.uid)} size={32} />
          <div className="flex flex-1 flex-col gap-1.5">
            <div className="flex justify-between text-[13px]"><span className="font-medium">{name(r.uid)}</span><span className="num text-ink-soft">{r.done} of {r.total}</span></div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#F1EEE9]"><div className="h-full rounded-full bg-ink" style={{ width: `${(100 * r.done) / r.total}%` }} /></div>
          </div>
        </div>
      ))}
      {!rows.length && <p className="py-2 text-[13px] text-ink-soft">No one has tasks due today.</p>}
    </Section>
  );
}

function Rule({ icon, title, sub, on = false }: { icon: ReactNode; title: string; sub: string; on?: boolean }) {
  return (
    <div className="flex items-center gap-3.5 border-t border-[#EEEBE6] py-2.5 first-of-type:border-0">
      <span className="grid size-[30px] shrink-0 place-items-center rounded-[10px] bg-[#F1EEE9]">{icon}</span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-[14px] font-medium">{title}</span>
        <span className="text-[12.5px] text-ink-soft">{sub}</span>
      </div>
      {on
        ? <span className="inline-flex items-center gap-1 text-[12px] font-medium text-success"><CheckCircle2 className="size-3.5" aria-hidden />On</span>
        : <span className="text-[12px] text-ink-faint">Not yet</span>}
    </div>
  );
}

const REPEATS = [['', 'Does not repeat'], ['FREQ=DAILY', 'Daily'], ['FREQ=WEEKLY', 'Weekly'], ['FREQ=MONTHLY', 'Monthly'], ['FREQ=YEARLY', 'Yearly']];

function TaskDialog({ task, members, me, onClose, onSave }: {
  task: Task | null; members: Member[]; me?: string; onClose: () => void; onSave: (b: Partial<Task>) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const due = String(f.get('due') || '');
    const rule = String(f.get('repeat') || '');
    if (rule && !due) return setProblem('A repeating task needs a due date.');
    setBusy(true);
    try {
      await onSave({
        title: String(f.get('title')).trim(), description: String(f.get('description') || ''),
        due_at: due ? new Date(due).toISOString() : null, assignee_user_id: String(f.get('assignee')) || null,
        priority: String(f.get('priority')), recurrence_rule: rule,
        ...(task ? { status: f.get('status') as Task['status'] } : {}),
      });
    } catch (err) {
      setProblem((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const repeats = task?.recurrence_rule && !REPEATS.some(([v]) => v === task.recurrence_rule)
    ? [...REPEATS, [task.recurrence_rule, repeatLabel(task.recurrence_rule) || task.recurrence_rule]] : REPEATS;
  return (
    <Modal title={task ? 'Task' : 'Add task'} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        {problem && <p role="alert" className="rounded-[10px] bg-danger-soft p-2.5 text-[12.5px] text-danger">{problem}</p>}
        <Field label="Title"><input name="title" required maxLength={300} defaultValue={task?.title} className={inputCls} autoFocus /></Field>
        <Field label="Notes"><textarea name="description" rows={3} defaultValue={task?.description} className={inputCls} /></Field>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Due"><input name="due" type="datetime-local" defaultValue={toLocalInput(task?.due_at ?? null)} className={inputCls} /></Field>
          <Field label="Owner">
            <select name="assignee" defaultValue={task ? task.assignee_user_id ?? '' : me ?? ''} className={inputCls}>
              <option value="">Unassigned</option>
              {members.filter((m) => m.status === 'active').map((m) => (
                <option key={m.id} value={m.user_id}>{m.user_id === me ? 'You' : m.display_name || m.email || 'Team member'}</option>
              ))}
            </select>
          </Field>
          <Field label="Priority">
            <select name="priority" defaultValue={task?.priority ?? 'normal'} className={inputCls}>
              {['low', 'normal', 'high', 'urgent'].map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
            </select>
          </Field>
          <Field label="Repeats">
            <select name="repeat" defaultValue={task?.recurrence_rule ?? ''} className={inputCls}>
              {repeats.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          {task && (
            <Field label="Status">
              <select name="status" defaultValue={task.status} className={inputCls}>
                <option value="todo">To do</option><option value="doing">Doing</option><option value="review">Review</option><option value="done">Done</option><option value="cancelled">Cancelled</option>
              </select>
            </Field>
          )}
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
          <button type="submit" className={btn.dark} disabled={busy}>{busy ? 'Saving…' : task ? 'Save' : 'Add task'}</button>
        </div>
      </form>
      {task && <Comments taskId={task.id} />}
    </Modal>
  );
}

function Comments({ taskId }: { taskId: string }) {
  const list = useList<Comment>(`/tasks/comments?task=${taskId}&limit=200`);
  const members = useList<Member>('/members?limit=500');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string>();
  const who = (uid: string) => uid === currentUserId() ? 'You' : members.data?.find((m) => m.user_id === uid)?.display_name || 'Team member';
  const post = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    try {
      await api('/tasks/comments', { method: 'POST', body: { task: taskId, body: body.trim() } });
      setBody('');
      await list.reload();
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <div className="mt-5 flex flex-col gap-2.5 border-t border-line pt-4">
      <h3 className="text-[14px] font-semibold">Comments</h3>
      {error && <p role="alert" className="text-[12.5px] text-danger">{error}</p>}
      {list.data?.map((c) => (
        <div key={c.id} className="rounded-[10px] bg-paper p-2.5 text-[13px]">
          <p className="text-[12px] text-ink-soft">{who(c.user_id)} · {when(c.created_at)}</p>
          <p className="whitespace-pre-wrap">{c.body}</p>
        </div>
      ))}
      <form onSubmit={post} className="flex gap-2">
        <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a comment" aria-label="Comment" className={inputCls} />
        <button type="submit" className={btn.ghost}>Post</button>
      </form>
    </div>
  );
}
