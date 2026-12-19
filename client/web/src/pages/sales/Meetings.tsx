import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Field, Modal, PageHeader, SegmentedTabs, ToggleSwitch, btn, inputCls } from '../../ui';

// Sample data, kept in the page until the booking API is wired (see ROADMAP). Nothing is saved on reload.
export type Meeting = { id: number; client: string; topic: string; date: string; time: string; mins: number; mode: string; owner: string; status: string; byAi?: boolean };

const STATUSES = ['Confirmed', 'Reminder sent', 'Awaiting reply', 'Done', 'No-show', 'Cancelled'];
const MODES = ['Video call', 'Phone call', 'At client office', 'Our showroom'];
const OWNERS = ['Priya S.', 'Mehul J.', 'Rakesh P.'];
const TONE: Record<string, string> = {
  Done: 'bg-[#EFEDEA] text-[#4A4641]', Confirmed: 'bg-[#E4F2EA] text-[#1B6B43]', 'Reminder sent': 'bg-[#E2EEF8] text-[#1F5785]',
  'Awaiting reply': 'bg-[#FFF1D6] text-[#8A5A00]', 'No-show': 'bg-[#FDE7E2] text-[#A42C16]', Cancelled: 'bg-[#FDE7E2] text-[#A42C16]',
};
const VIEWS = ['Day', 'Week', 'Month'] as const;

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const parse = (s: string) => new Date(`${s}T00:00`);
/** Monday to Sunday of the week holding `d`. */
export const weekOf = (d: Date) => Array.from({ length: 7 }, (_, i) => addDays(d, i - ((d.getDay() + 6) % 7)));
/** Six weeks covering the month of `d`, starting on a Monday. */
export const monthGrid = (d: Date) => {
  const first = weekOf(new Date(d.getFullYear(), d.getMonth(), 1))[0];
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
};
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-IN', o);
const clock = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

function sample(): Meeting[] {
  const t = new Date();
  const on = (n: number) => iso(addDays(t, n));
  const rows: Omit<Meeting, 'id'>[] = [
    { client: 'Ananya Hotels', topic: 'Review monthly supply quote', date: on(0), time: '11:30', mins: 30, mode: 'Video call', owner: 'Priya S.', status: 'Done' },
    { client: 'Hetal Joshi · Joshi Gifts', topic: 'Finalise 400 bottles, logo proof', date: on(0), time: '15:00', mins: 20, mode: 'Phone call', owner: 'Priya S.', status: 'Confirmed', byAi: true },
    { client: 'Sunita Desai · Desai Mart', topic: 'Negotiate store opening order', date: on(0), time: '16:30', mins: 45, mode: 'At client office', owner: 'Priya S.', status: 'Reminder sent' },
    { client: 'Pooja Nair · Freshly Co.', topic: 'Product demo: branded flasks', date: on(0), time: '18:00', mins: 30, mode: 'Our showroom', owner: 'Mehul J.', status: 'Awaiting reply', byAi: true },
    { client: 'Kavya Exports', topic: 'Export packaging sample', date: on(-1), time: '12:00', mins: 30, mode: 'Video call', owner: 'Mehul J.', status: 'Done' },
    { client: 'Rajkot Steel Mart', topic: 'Dealership terms', date: on(-1), time: '17:00', mins: 45, mode: 'At client office', owner: 'Rakesh P.', status: 'No-show' },
    { client: 'Green Leaf Cafe', topic: 'Bulk mugs for 3 outlets', date: on(1), time: '11:00', mins: 30, mode: 'Phone call', owner: 'Priya S.', status: 'Confirmed', byAi: true },
    { client: 'Om Caterers', topic: 'Wedding season order', date: on(2), time: '13:00', mins: 30, mode: 'Our showroom', owner: 'Mehul J.', status: 'Confirmed' },
    { client: 'Shree Transport', topic: 'Corporate gifting, Diwali', date: on(2), time: '16:00', mins: 20, mode: 'Phone call', owner: 'Priya S.', status: 'Awaiting reply', byAi: true },
    { client: 'Desai Mart', topic: 'Second store follow-up', date: on(3), time: '10:30', mins: 30, mode: 'Video call', owner: 'Rakesh P.', status: 'Confirmed' },
    { client: 'Patel Sweets', topic: 'Gift boxes quote', date: on(7), time: '15:30', mins: 30, mode: 'At client office', owner: 'Priya S.', status: 'Confirmed', byAi: true },
    { client: 'Ahmedabad Gym Co.', topic: 'Shakers for members', date: on(-6), time: '11:00', mins: 30, mode: 'Phone call', owner: 'Mehul J.', status: 'Done' },
  ];
  return rows.map((r, id) => ({ ...r, id }));
}

export default function Meetings() {
  const [meetings, setMeetings] = useState(sample);
  const [view, setView] = useState<(typeof VIEWS)[number]>('Day');
  const [cursor, setCursor] = useState(() => new Date());
  const [editing, setEditing] = useState<Meeting | 'new' | null>(null);
  const [rules, setRules] = useState({ day: true, hours: true, after: false });

  const today = iso(new Date());
  const on = (day: string) => meetings.filter((m) => m.date === day).sort((a, b) => a.time.localeCompare(b.time));
  const week = weekOf(new Date()).map(iso);
  const thisWeek = meetings.filter((m) => week.includes(m.date) && m.status !== 'Cancelled');
  const held = meetings.filter((m) => m.status === 'Done' || m.status === 'No-show');
  const step = (n: number) => setCursor((c) => (view === 'Day' ? addDays(c, n) : view === 'Week' ? addDays(c, 7 * n) : new Date(c.getFullYear(), c.getMonth() + n, 1)));
  const openDay = (d: Date) => { setCursor(d); setView('Day'); };
  const title = view === 'Day' ? fmt(cursor, { weekday: 'short', day: 'numeric', month: 'short' })
    : view === 'Week' ? `${fmt(weekOf(cursor)[0], { day: 'numeric', month: 'short' })} – ${fmt(weekOf(cursor)[6], { day: 'numeric', month: 'short' })}`
    : fmt(cursor, { month: 'long', year: 'numeric' });

  const save = (m: Omit<Meeting, 'id'>, id?: number) =>
    setMeetings((all) => (id === undefined ? [...all, { ...m, id: Math.max(-1, ...all.map((x) => x.id)) + 1 }] : all.map((x) => (x.id === id ? { ...m, id } : x))));
  const setStatus = (id: number, status: string) => setMeetings((all) => all.map((x) => (x.id === id ? { ...x, status } : x)));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Sales" title="Meetings & demos" sub="Booked by your team or by the AI agent. Clients get reminders automatically.">
        <button type="button" className={btn.primary} onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden />Book meeting</button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 px-6 pb-4 lg:grid-cols-4 lg:px-8">
        <Stat label="This week" value={thisWeek.length} note="meetings and demos" />
        <Stat label="Booked by AI" value={thisWeek.filter((m) => m.byAi).length} note="from chats and calls" />
        <Stat label="Show-up rate" value={held.length ? `${Math.round((100 * held.filter((m) => m.status === 'Done').length) / held.length)}%` : '–'} note="with reminders" />
        <Stat label="Today" value={on(today).filter((m) => m.status !== 'Cancelled').length} note={`${on(today).filter((m) => m.status === 'Done').length} done`} />
      </div>

      <div className="grid items-start gap-4 px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-8">
        <section className="panel flex min-w-0 flex-col gap-4 p-5" aria-label="Calendar">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-[18px] font-semibold">{title}</h2>
            <SegmentedTabs options={VIEWS} value={view} onChange={setView} />
            <button type="button" className={btn.ghost} onClick={() => setCursor(new Date())}>Today</button>
            <button type="button" className={btn.ghost} aria-label="Previous" onClick={() => step(-1)}><ChevronLeft className="size-4" /></button>
            <button type="button" className={btn.ghost} aria-label="Next" onClick={() => step(1)}><ChevronRight className="size-4" /></button>
            <input type="date" aria-label="Go to date" value={iso(cursor)} onChange={(e) => e.target.value && setCursor(parse(e.target.value))} className={inputCls.replace("w-full ", "w-auto ")} />
          </div>

          {view === 'Day' && (
            <div className="flex flex-col">
              {on(iso(cursor)).map((m) => (
                <div key={m.id} className="flex flex-wrap items-center gap-4 border-t border-[#EEEBE6] py-3">
                  <div className="flex w-[70px] flex-col"><span className="num text-[15px] font-semibold">{clock(m.time)}</span><span className="text-[12px] text-ink-soft">{m.mins} min</span></div>
                  <button type="button" onClick={() => setEditing(m)} className="flex min-w-0 flex-1 flex-col text-left">
                    <span className={`text-[14px] font-medium ${m.status === 'Cancelled' ? 'text-ink-faint line-through' : ''}`}>{m.client}</span>
                    <span className="text-[13px] text-ink-soft">{m.topic}</span>
                    <span className="text-[12px] text-ink-soft">{m.mode} · {m.owner}{m.byAi ? ' · booked by AI' : ''}</span>
                  </button>
                  <select aria-label={`Status of ${m.client}`} value={m.status} onChange={(e) => setStatus(m.id, e.target.value)}
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold ${TONE[m.status]}`}>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
              ))}
              {!on(iso(cursor)).length && <p className="py-6 text-center text-[13px] text-ink-soft">No meetings this day.</p>}
            </div>
          )}

          {view === 'Week' && (
            <div className="grid gap-2 md:grid-cols-7">
              {weekOf(cursor).map((d) => (
                <div key={iso(d)} className={`flex min-h-[160px] flex-col gap-1.5 rounded-[12px] border p-2 ${iso(d) === today ? 'border-ink' : 'border-line'}`}>
                  <button type="button" onClick={() => openDay(d)} className="text-left text-[12.5px] font-semibold">{fmt(d, { weekday: 'short', day: 'numeric' })}</button>
                  {on(iso(d)).map((m) => (
                    <button key={m.id} type="button" onClick={() => setEditing(m)} className={`rounded-[8px] px-2 py-1 text-left text-[11.5px] ${TONE[m.status]}`}>
                      <span className="block font-semibold">{clock(m.time)}</span>{m.client}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}

          {view === 'Month' && (
            <div className="grid grid-cols-7 gap-1 text-[12px]">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="px-1 font-medium text-ink-soft">{d}</span>)}
              {monthGrid(cursor).map((d) => {
                const list = on(iso(d));
                return (
                  <button key={iso(d)} type="button" onClick={() => openDay(d)}
                    className={`flex min-h-[72px] flex-col items-start gap-1 rounded-[10px] border p-1.5 text-left hover:bg-paper ${iso(d) === today ? 'border-ink' : 'border-line'} ${d.getMonth() === cursor.getMonth() ? '' : 'opacity-45'}`}>
                    <span className="num font-semibold">{d.getDate()}</span>
                    {list.slice(0, 2).map((m) => <span key={m.id} className={`w-full truncate rounded px-1 ${TONE[m.status]}`}>{clock(m.time)} {m.client}</span>)}
                    {list.length > 2 && <span className="text-ink-soft">+{list.length - 2} more</span>}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="panel flex flex-col p-5">
          <h2 className="pb-2 text-[18px] font-semibold">Automatic reminders</h2>
          {([['day', '1 day before', 'WhatsApp with time, place and map link'], ['hours', '2 hours before', 'Short WhatsApp reminder'], ['after', 'After the meeting', 'Thank-you and next step']] as const).map(([k, t, s]) => (
            <div key={k} className="flex items-center gap-3 border-t border-[#EEEBE6] py-3">
              <div className="flex flex-1 flex-col"><span className="text-[14px] font-medium">{t}</span><span className="text-[12.5px] text-ink-soft">{s}</span></div>
              <ToggleSwitch label={t} checked={rules[k]} onChange={(v) => setRules((r) => ({ ...r, [k]: v }))} />
            </div>
          ))}
          <p className="pt-2 text-[12px] text-ink-soft">Sending needs the WhatsApp connection; until then nothing is sent.</p>
        </section>
      </div>

      {editing && (
        <MeetingDialog
          meeting={editing === 'new' ? null : editing}
          day={iso(cursor)}
          onClose={() => setEditing(null)}
          onSave={(m) => { save(m, editing === 'new' ? undefined : editing.id); setCursor(parse(m.date)); setEditing(null); }}
          onDelete={editing === 'new' ? undefined : () => { setMeetings((all) => all.filter((x) => x.id !== editing.id)); setEditing(null); }}
        />
      )}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: number | string; note: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-[12px] bg-surface p-4 shadow-[inset_0_0_0_1px_var(--line)]">
      <span className="text-[12.5px] text-ink-soft">{label}</span>
      <span className="num text-[22px] font-semibold">{value}</span>
      <span className="text-[12px] text-ink-soft">{note}</span>
    </div>
  );
}

function MeetingDialog({ meeting, day, onClose, onSave, onDelete }: {
  meeting: Meeting | null; day: string; onClose: () => void; onSave: (m: Omit<Meeting, 'id'>) => void; onDelete?: () => void;
}) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    onSave({ client: f.client.trim(), topic: f.topic.trim(), date: f.date, time: f.time, mins: Number(f.mins), mode: f.mode, owner: f.owner, status: f.status ?? 'Confirmed', byAi: meeting?.byAi });
  };
  const m = meeting;
  return (
    <Modal title={m ? m.client : 'Book meeting'} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <Field label="Client"><input name="client" required defaultValue={m?.client} className={inputCls} autoFocus /></Field>
        <Field label="About"><input name="topic" defaultValue={m?.topic} className={inputCls} /></Field>
        <div className="grid gap-3.5 sm:grid-cols-3">
          <Field label="Date"><input name="date" type="date" required defaultValue={m?.date ?? day} className={inputCls} /></Field>
          <Field label="Time"><input name="time" type="time" required defaultValue={m?.time ?? '11:00'} className={inputCls} /></Field>
          <Field label="Minutes"><input name="mins" type="number" min={5} step={5} required defaultValue={m?.mins ?? 30} className={inputCls} /></Field>
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Where"><select name="mode" defaultValue={m?.mode} className={inputCls}>{MODES.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Owner"><select name="owner" defaultValue={m?.owner} className={inputCls}>{OWNERS.map((x) => <option key={x}>{x}</option>)}</select></Field>
          {m && <Field label="Status"><select name="status" defaultValue={m.status} className={inputCls}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select></Field>}
        </div>
        <div className="flex items-center justify-between gap-2 pt-1">
          {onDelete ? <button type="button" className={btn.danger} onClick={onDelete}>Delete</button> : <span />}
          <div className="flex gap-2">
            <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
            <button type="submit" className={btn.dark}>{m ? 'Save' : 'Book meeting'}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
