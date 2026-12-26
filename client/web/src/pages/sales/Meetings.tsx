/** Sales meetings on the booking module: who takes them = booking resources, meeting types = booking services,
 * the client = the attendee, "about" = its notes. Moving a meeting books the new time and cancels the old one. */
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { type Contact, api, currentUserId, useList } from '../../api';
import { time } from '../../format';
import { FormError, plural, useMembers, useRun } from '../../kit';
import { Empty, ErrorNote, Field, Loading, Modal, PageHeader, SegmentedTabs, btn, inputCls } from '../../ui';

export type Booking = {
  id: string; contact: string; contact_name: string; status: string; source: string; notes: string;
  starts_at: string; ends_at: string; service: string; resource: string;
};
type Rep = { id: string; name: string; user_id: string | null };
type Kind = { id: string; item: string; duration_min: number; capacity: number; resource_ids: string[] };

const TYPES: [string, number][] = [['Video call', 30], ['Phone call', 20], ['Visit at client', 45], ['Showroom demo', 30]];
const LABEL: Record<string, string> = {
  booked: 'Booked', confirmed: 'Confirmed', checked_in: 'Arrived', in_progress: 'In meeting', completed: 'Done', no_show: 'No-show', cancelled: 'Cancelled',
};
/** Where each status may go (booking.services.MOVES), and the action that moves it there. */
const NEXT: Record<string, string[]> = {
  booked: ['confirmed', 'completed', 'no_show', 'cancelled'], confirmed: ['completed', 'no_show', 'cancelled'], checked_in: ['completed'], in_progress: ['completed'],
};
const ACTION: Record<string, string> = { confirmed: 'confirm', completed: 'complete', no_show: 'no-show', cancelled: 'cancel' };
const BY: Record<string, string> = { booking_page: 'website', whatsapp: 'WhatsApp', ai: 'AI' };
const TONE: Record<string, string> = {
  completed: 'bg-[#EFEDEA] text-[#4A4641]', confirmed: 'bg-[#E4F2EA] text-[#1B6B43]', checked_in: 'bg-[#E2EEF8] text-[#1F5785]', in_progress: 'bg-[#E2EEF8] text-[#1F5785]',
  booked: 'bg-[#FFF1D6] text-[#8A5A00]', no_show: 'bg-[#FDE7E2] text-[#A42C16]', cancelled: 'bg-[#FDE7E2] text-[#A42C16]',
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
const dayOf = (b: Booking) => iso(new Date(b.starts_at));
const hhmm = (s: string) => new Date(s).toTimeString().slice(0, 5);
const mins = (b: Booking) => Math.round((Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000);

export default function Meetings() {
  const [view, setView] = useState<(typeof VIEWS)[number]>('Day');
  const [cursor, setCursor] = useState(() => new Date());
  const [editing, setEditing] = useState<Booking | 'new' | null>(null);
  const now = new Date();
  const grid = monthGrid(cursor);
  const week = weekOf(now).map(iso);
  // ponytail: 500 bookings per window; a busier team needs paging or a per-day count endpoint
  const shown = useList<Booking>(`/booking/bookings?from=${iso(grid[0])}&to=${iso(grid[41])}&limit=500`);
  const recent = useList<Booking>(`/booking/bookings?from=${iso(addDays(now, -30))}&to=${week[6]}&limit=500`);
  const reps = useList<Rep>('/booking/resources?kind=staff&archived_at=null&limit=200');
  const kindsQ = useList<Kind>('/booking/services?limit=500');
  const items = useList<{ id: string; name: string }>('/items?kind=service&limit=500');
  const { members } = useMembers();
  const reload = () => Promise.all([shown.reload(), recent.reload(), reps.reload(), kindsQ.reload(), items.reload()]);
  const { run, busy, error } = useRun(reload);

  const kinds = (kindsQ.data ?? []).filter((k) => k.capacity === 1);
  const team = reps.data ?? [];
  const kindName = (id: string) => items.data?.find((i) => i.id === kinds.find((k) => k.id === id)?.item)?.name ?? 'Meeting';
  const repName = (id: string) => team.find((r) => r.id === id)?.name ?? 'Someone';
  const missing = members.filter((m) => !team.some((r) => r.user_id === m.user_id));

  const today = iso(now);
  const on = (day: string) => (shown.data ?? []).filter((b) => dayOf(b) === day).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const live = (recent.data ?? []).filter((b) => b.status !== 'cancelled');
  const held = live.filter((b) => b.status === 'completed' || b.status === 'no_show');
  const step = (n: number) => setCursor((c) => (view === 'Day' ? addDays(c, n) : view === 'Week' ? addDays(c, 7 * n) : new Date(c.getFullYear(), c.getMonth() + n, 1)));
  const openDay = (d: Date) => { setCursor(d); setView('Day'); };
  const title = view === 'Day' ? fmt(cursor, { weekday: 'short', day: 'numeric', month: 'short' })
    : view === 'Week' ? `${fmt(weekOf(cursor)[0], { day: 'numeric', month: 'short' })} – ${fmt(weekOf(cursor)[6], { day: 'numeric', month: 'short' })}`
    : fmt(cursor, { month: 'long', year: 'numeric' });

  /** Every active member takes meetings; the four meeting types are made once. Run again to add new members. */
  const setup = () => run(async () => {
    const added: Rep[] = [];
    for (const m of missing) added.push(await api<Rep>('/booking/resources', { method: 'POST', body: { kind: 'staff', name: m.display_name || m.email || 'Team member', user_id: m.user_id } }));
    const ids = [...team, ...added].map((r) => r.id);
    if (!kinds.length) {
      for (const [name, duration_min] of TYPES) {
        const item = await api<{ id: string }>('/items', { method: 'POST', body: { kind: 'service', name, category: 'Meetings' } });
        await api('/booking/services', { method: 'POST', body: { item: item.id, duration_min, resource_ids: ids, online_bookable: false } });
      }
    } else {
      for (const k of kinds) await api(`/booking/services/${k.id}`, { method: 'PATCH', body: { resource_ids: [...new Set([...k.resource_ids, ...ids])] } });
    }
  });
  const move = (b: Booking, status: string) => run(() => api(`/booking/bookings/${b.id}/${ACTION[status]}`, { method: 'POST' }));

  const ready = kinds.length > 0 && team.length > 0;
  const loadError = shown.error || recent.error || reps.error || kindsQ.error;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Sales" title="Meetings & demos" sub="Calls, visits and demos with your clients, by who takes them.">
        {ready && missing.length > 0 && <button type="button" className={btn.ghost} disabled={busy} onClick={setup}>Add {plural(missing.length, 'team member')}</button>}
        {ready && <button type="button" className={btn.primary} onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden />Book meeting</button>}
      </PageHeader>
      {loadError && <ErrorNote message={loadError} />}
      {error && !editing && <div className="px-6 pb-3 lg:px-8"><FormError message={error} /></div>}

      {reps.loading || kindsQ.loading ? <Loading /> : !ready ? (
        <Empty title="Set up meetings">
          <p>Adds your team as people who take meetings, and four meeting types: video call, phone call, visit at client and showroom demo.</p>
          <button type="button" className={`${btn.primary} mt-3`} disabled={busy} onClick={setup}>Set up meetings</button>
        </Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 px-6 pb-4 lg:grid-cols-4 lg:px-8">
            <Stat label="This week" value={live.filter((b) => week.includes(dayOf(b))).length} note="meetings and demos" />
            <Stat label="Today" value={live.filter((b) => dayOf(b) === today).length} note={`${live.filter((b) => dayOf(b) === today && b.status === 'completed').length} done`} />
            <Stat label="Show-up rate" value={held.length ? `${Math.round((100 * held.filter((b) => b.status === 'completed').length) / held.length)}%` : '–'} note="last 30 days" />
            <Stat label="To confirm" value={live.filter((b) => b.status === 'booked' && Date.parse(b.starts_at) > now.getTime()).length} note="booked, not confirmed yet" />
          </div>

          <section className="panel mx-6 flex min-w-0 flex-col gap-4 p-5 lg:mx-8" aria-label="Calendar">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto text-[18px] font-semibold">{title}</h2>
              <SegmentedTabs options={VIEWS} value={view} onChange={setView} />
              <button type="button" className={btn.ghost} onClick={() => setCursor(new Date())}>Today</button>
              <button type="button" className={btn.ghost} aria-label="Previous" onClick={() => step(-1)}><ChevronLeft className="size-4" /></button>
              <button type="button" className={btn.ghost} aria-label="Next" onClick={() => step(1)}><ChevronRight className="size-4" /></button>
              <input type="date" aria-label="Go to date" value={iso(cursor)} onChange={(e) => e.target.value && setCursor(parse(e.target.value))} className={inputCls.replace('w-full ', 'w-auto ')} />
            </div>

            {shown.loading ? <Loading /> : view === 'Day' ? (
              <div className="flex flex-col">
                {on(iso(cursor)).map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center gap-4 border-t border-[#EEEBE6] py-3">
                    <div className="flex w-[70px] flex-col"><span className="num text-[15px] font-semibold">{time(b.starts_at)}</span><span className="text-[12px] text-ink-soft">{mins(b)} min</span></div>
                    <button type="button" onClick={() => setEditing(b)} className="flex min-w-0 flex-1 flex-col text-left">
                      <span className={`text-[14px] font-medium ${b.status === 'cancelled' ? 'text-ink-faint line-through' : ''}`}>{b.contact_name}</span>
                      {b.notes && <span className="text-[13px] text-ink-soft">{b.notes}</span>}
                      <span className="text-[12px] text-ink-soft">{kindName(b.service)} · {repName(b.resource)}{BY[b.source] ? ` · booked from ${BY[b.source]}` : ''}</span>
                    </button>
                    <select aria-label={`Status of ${b.contact_name}`} value={b.status} disabled={busy || !NEXT[b.status]} onChange={(e) => move(b, e.target.value)}
                      className={`rounded-full px-3 py-1 text-[12px] font-semibold ${TONE[b.status]}`}>
                      {[b.status, ...(NEXT[b.status] ?? [])].map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}
                    </select>
                  </div>
                ))}
                {!on(iso(cursor)).length && <p className="py-6 text-center text-[13px] text-ink-soft">No meetings this day.</p>}
              </div>
            ) : view === 'Week' ? (
              <div className="grid gap-2 md:grid-cols-7">
                {weekOf(cursor).map((d) => (
                  <div key={iso(d)} className={`flex min-h-[160px] flex-col gap-1.5 rounded-[12px] border p-2 ${iso(d) === today ? 'border-ink' : 'border-line'}`}>
                    <button type="button" onClick={() => openDay(d)} className="text-left text-[12.5px] font-semibold">{fmt(d, { weekday: 'short', day: 'numeric' })}</button>
                    {on(iso(d)).map((b) => (
                      <button key={b.id} type="button" onClick={() => setEditing(b)} className={`rounded-[8px] px-2 py-1 text-left text-[11.5px] ${TONE[b.status]}`}>
                        <span className="block font-semibold">{time(b.starts_at)}</span>{b.contact_name}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-1 text-[12px]">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="px-1 font-medium text-ink-soft">{d}</span>)}
                {grid.map((d) => {
                  const list = on(iso(d));
                  return (
                    <button key={iso(d)} type="button" onClick={() => openDay(d)}
                      className={`flex min-h-[72px] flex-col items-start gap-1 rounded-[10px] border p-1.5 text-left hover:bg-paper ${iso(d) === today ? 'border-ink' : 'border-line'} ${d.getMonth() === cursor.getMonth() ? '' : 'opacity-45'}`}>
                      <span className="num font-semibold">{d.getDate()}</span>
                      {list.slice(0, 2).map((b) => <span key={b.id} className={`w-full truncate rounded px-1 ${TONE[b.status]}`}>{time(b.starts_at)} {b.contact_name}</span>)}
                      {list.length > 2 && <span className="text-ink-soft">+{list.length - 2} more</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {editing && (
        <MeetingDialog meeting={editing === 'new' ? null : editing} day={iso(cursor)} reps={team} kinds={kinds} kindName={kindName}
          onClose={() => setEditing(null)} onSaved={(day) => { setEditing(null); setCursor(parse(day)); reload(); }} />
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

function MeetingDialog({ meeting: m, day, reps, kinds, kindName, onClose, onSaved }: {
  meeting: Booking | null; day: string; reps: Rep[]; kinds: Kind[]; kindName: (id: string) => string; onClose: () => void; onSaved: (day: string) => void;
}) {
  // ponytail: first 500 contacts in a plain select; a search picker when a business has more
  const contacts = useList<Contact>(m ? null : '/contacts?limit=500');
  const { run, busy, error } = useRun();
  const open = !m || m.status === 'booked' || m.status === 'confirmed'; // the statuses that can still be moved or cancelled
  const mine = reps.find((r) => r.user_id === currentUserId())?.id ?? reps[0]?.id;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const notes = f.notes.trim();
    run(async () => {
      if (m && !open) {
        if (notes !== m.notes) await api(`/booking/bookings/${m.id}`, { method: 'PATCH', body: { notes } });
        return;
      }
      const starts_at = new Date(`${f.date}T${f.time}`).toISOString();
      const moved = !m || starts_at !== new Date(m.starts_at).toISOString() || f.service !== m.service || f.resource !== m.resource;
      if (moved) await api('/booking/bookings', { method: 'POST', body: { contact: m?.contact ?? f.contact, service: f.service, resource: f.resource, starts_at, notes } });
      if (m && moved) await api(`/booking/bookings/${m.id}/cancel`, { method: 'POST' });
      else if (m && notes !== m.notes) await api(`/booking/bookings/${m.id}`, { method: 'PATCH', body: { notes } });
    }).then((ok) => ok && onSaved(f.date ?? (m ? iso(new Date(m.starts_at)) : day)));
  };
  const cancel = () => m && run(() => api(`/booking/bookings/${m.id}/cancel`, { method: 'POST' })).then((ok) => ok && onSaved(iso(new Date(m.starts_at))));

  return (
    <Modal title={m ? m.contact_name : 'Book meeting'} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <FormError message={error} />
        {!m && (
          <Field label="Client">
            <select name="contact" required className={inputCls} defaultValue="">
              <option value="" disabled>{contacts.loading ? 'Loading…' : 'Choose a contact'}</option>
              {[...(contacts.data ?? [])].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}
            </select>
          </Field>
        )}
        <Field label="About"><input name="notes" defaultValue={m?.notes} className={inputCls} autoFocus={!!m} /></Field>
        <fieldset disabled={!open} className="flex flex-col gap-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Date"><input name="date" type="date" required defaultValue={m ? iso(new Date(m.starts_at)) : day} className={inputCls} /></Field>
            <Field label="Time"><input name="time" type="time" required defaultValue={m ? hhmm(m.starts_at) : '11:00'} className={inputCls} /></Field>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Type"><select name="service" defaultValue={m?.service} className={inputCls}>{kinds.map((k) => <option key={k.id} value={k.id}>{kindName(k.id)} · {k.duration_min} min</option>)}</select></Field>
            <Field label="With"><select name="resource" defaultValue={m?.resource ?? mine} className={inputCls}>{reps.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
          </div>
        </fieldset>
        {m && open && <p className="text-[12px] text-ink-soft">Changing the time, type or person books the new time and cancels this one.</p>}
        <div className="flex items-center justify-between gap-2 pt-1">
          {m && open ? <button type="button" className={btn.danger} disabled={busy} onClick={cancel}>Cancel meeting</button> : <span />}
          <div className="flex gap-2">
            <button type="button" className={btn.ghost} onClick={onClose}>Close</button>
            <button type="submit" className={btn.dark} disabled={busy}>{m ? 'Save' : 'Book meeting'}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
