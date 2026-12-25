/** People on the phone: Patients, one Patient, Leads, Add walk-in or call, Chat (lead and urgent). */
import { AlertTriangle, Bot, Phone, Search, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { type Deal, type Message, api, useApi, useList } from '../../api';
import { ago, date, inr, time } from '../../format';
import { Avatar } from '../../ui';
import { type Bill, type Patient as P, type Visit, STATUS_LABEL, addDays, age, localDay, waLink } from '../clinic/clinic';
import { BookDialog, useConsent, useDoctors } from '../clinic/parts';
import { Big, BigGhost, Card, Chip, type Convo, Demo, Row, Screen, Tabs, errText, field } from './MobileApp';
import { channelOf, foundUrgent, go, heat, parse } from './m';

type Person = P & { custom?: P['custom'] & { allergies?: string }; source?: string };
const Alert = ({ text }: { text?: string }) => text ? <p role="alert" className="rounded-[12px] bg-danger-soft p-3 text-[13px] text-danger">{text}</p> : null;
const useChats = () => useApi<Convo[]>('/marketing/conversations', 30000);

// ---- Patients
export function Patients() {
  const [q, setQ] = useState('');
  const list = useList<Person>(`/contacts?limit=100${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`);
  const dues = useList<Bill>('/sales/orders?ref_type=booking.attendee&payment_status=unpaid,partial&status=confirmed,fulfilled,completed&limit=100');
  // ponytail: "due for check-up" = a visit 6 to 7 months ago; a patient seen since still shows. Needs a last-visit field to be exact.
  const today = localDay();
  const old = useList<Visit>(`/booking/bookings?from=${addDays(today, -210)}&to=${addDays(today, -180)}&status=completed&limit=100`);
  const checkups = [...new Map((old.data ?? []).map((v) => [v.contact, v])).values()];
  return (
    <Screen title="Patients" action={<a href="#/m/walkin" className="min-h-9 rounded-full bg-ink px-3 py-2 text-[13px] font-medium text-white">+ Add</a>}>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or phone" aria-label="Search patients" className={`${field} pl-10`} />
      </div>
      {!q && (dues.data?.length ?? 0) > 0 && (
        <Card>
          <h2 className="pb-2 text-[15px] font-semibold">Payments pending · {inr((dues.data ?? []).reduce((s, b) => s + b.total_paise - b.paid_paise, 0))}</h2>
          {dues.data?.slice(0, 5).map((b) => b.contact && (
            <Row key={b.id} to={`patient/${b.contact}`}><span className="flex justify-between text-[14px]"><span className="font-medium">{b.contact_name}</span><span className="num text-danger">{inr(b.total_paise - b.paid_paise)}</span></span></Row>
          ))}
        </Card>
      )}
      {!q && checkups.length > 0 && (
        <Card>
          <h2 className="pb-2 text-[15px] font-semibold">Due for check-up</h2>
          {checkups.slice(0, 5).map((v) => <Row key={v.id} to={`patient/${v.contact}`}><span className="block text-[14px] font-medium">{v.contact_name}</span><span className="text-[12.5px] text-ink-soft">Last visit {date(v.starts_at)}</span></Row>)}
        </Card>
      )}
      <Card>
        {list.data?.map((p) => (
          <a key={p.id} href={`#/m/patient/${p.id}`} className="flex items-center gap-3 border-t border-[#EEEBE6] py-2.5 first:border-t-0 first:pt-0 last:pb-0">
            <Avatar name={p.name} size={36} />
            <span className="min-w-0"><span className="block truncate text-[14.5px] font-medium">{p.name}</span>
              <span className="block text-[12.5px] text-ink-soft">{p.phone || 'No phone'}{age(p.custom?.dob) !== null ? ` · ${age(p.custom?.dob)} yrs` : ''}</span></span>
          </a>
        ))}
        {list.loading && <p className="text-[13px] text-ink-soft">Loading…</p>}
        {list.data?.length === 0 && <p className="text-[13px] text-ink-soft">No patient found.</p>}
      </Card>
    </Screen>
  );
}

// ---- One patient
type FileRow = { id: string; name: string; created_at: string; size_bytes: number };

export function Patient({ id }: { id?: string }) {
  const { q } = parse(location.hash);
  const p = useApi<Person>(id ? `/contacts/${id}` : null);
  const visits = useList<Visit>(id ? `/booking/bookings?contact=${id}&limit=100` : null);
  const bills = useList<Bill>(id ? `/sales/orders?contact=${id}&limit=100` : null);
  const files = useList<FileRow>(id ? `/files?ref_type=core.contact&ref_id=${id}&limit=100` : null);
  const chats = useChats();
  const consent = useConsent();
  const docs = useDoctors();
  const [tab, setTab] = useState<'visits' | 'reports' | 'bills'>('visits');
  const [booking, setBooking] = useState(q.get('book') === '1');
  const [allergy, setAllergy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string>();
  const upload = useRef<HTMLInputElement>(null);
  const person = p.data;
  if (!id || !person) return <Screen title="Patient" back="patients"><p className="text-[13px] text-ink-soft">{p.error ?? 'Loading…'}</p></Screen>;
  const chat = chats.data?.find((c) => c.contact === id);
  const answer = consent.answer(id);
  const run = (f: () => Promise<unknown>) => f().then(() => setProblem(undefined), (e) => setProblem(errText(e)));

  const saveAllergy = () => run(async () => {
    await api(`/contacts/${id}`, { method: 'PATCH', body: { custom: { ...person.custom, allergies: (allergy ?? '').trim() } } });
    setAllergy(null);
    await p.reload();
  });
  const addReport = (f?: File) => f && run(async () => {
    // ponytail: metadata only. File storage (Supabase Storage) is not wired, so the bytes stay on the phone.
    await api('/files', { method: 'POST', body: { name: f.name, mime: f.type, size_bytes: f.size, category: 'report', ref_type: 'core.contact', ref_id: id, storage_path: `pending/${id}/${f.name}` } });
    await files.reload();
  });
  const erase = () => {
    if (!confirm(`Remove ${person.name} from the clinic's lists? Their bills stay in the accounts, as the law needs.`)) return;
    run(async () => { await api(`/contacts/${id}/archive`, { method: 'POST', body: {} }); go('patients'); });
  };

  return (
    <Screen title={person.name} back="patients">
      <Alert text={problem} />
      <div className="flex items-center gap-3">
        <Avatar name={person.name} size={52} />
        <div className="min-w-0 text-[13px] text-ink-soft">
          <p>{person.phone || 'No phone'}</p>
          <p>{[age(person.custom?.dob) !== null && `${age(person.custom?.dob)} yrs`, person.custom?.gender].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => run(() => consent.set(id, answer !== 'opted_in'))}
          className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold ${answer === 'opted_in' ? 'bg-[#E3F1E6] text-[#1E6B34]' : 'bg-danger-soft text-danger'}`}>
          {answer === 'opted_in' ? 'WhatsApp: yes' : answer === 'opted_out' ? 'WhatsApp: no' : 'WhatsApp: not asked'}
        </button>
        <button type="button" onClick={() => setAllergy(person.custom?.allergies ?? '')}
          className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold ${person.custom?.allergies ? 'bg-marigold-soft text-[#7A5200]' : 'bg-[#EFEDEA] text-ink-soft'}`}>
          {person.custom?.allergies ? `Allergy: ${person.custom.allergies}` : '+ Allergy'}
        </button>
      </div>
      {allergy !== null && (
        <form onSubmit={(e) => { e.preventDefault(); saveAllergy(); }} className="flex gap-2">
          <input value={allergy} onChange={(e) => setAllergy(e.target.value)} placeholder="e.g. Penicillin" aria-label="Allergies" className={field} autoFocus />
          <button type="submit" className="min-h-11 rounded-[12px] bg-ink px-4 text-[14px] font-semibold text-white">Save</button>
        </form>
      )}
      <div className="grid grid-cols-3 gap-2">
        <a href={`tel:${person.phone}`} className={BigGhost}><Phone className="size-4" aria-hidden />Call</a>
        <a href={chat ? `#/m/chat/${chat.id}` : waLink(person.phone, `Namaste ${person.name}, `)} target={chat ? undefined : '_blank'} rel="noreferrer" className={BigGhost}>Chat</a>
        <button type="button" className={Big} onClick={() => setBooking(true)}>Book</button>
      </div>
      <Tabs value={tab} onChange={setTab} options={[['visits', 'Visits'], ['reports', 'Reports'], ['bills', 'Bills']]} />
      <Card>
        {tab === 'visits' && (visits.data?.length ? visits.data.map((v) => (
          <div key={v.id} className="flex justify-between gap-3 border-t border-[#EEEBE6] py-2.5 text-[14px] first:border-t-0 first:pt-0 last:pb-0">
            <span><span className="block font-medium">{date(v.starts_at)} · {time(v.starts_at)}</span><span className="text-[12.5px] text-ink-soft">{docs.byId(v.resource)?.name}</span></span>
            <span className="text-[12.5px] text-ink-soft">{STATUS_LABEL[v.status]}</span>
          </div>
        )) : <p className="text-[13px] text-ink-soft">No visits yet.</p>)}
        {tab === 'reports' && (
          <div className="flex flex-col gap-2">
            {files.data?.map((f) => <p key={f.id} className="flex justify-between text-[14px]"><span className="truncate font-medium">{f.name}</span><span className="text-[12.5px] text-ink-soft">{date(f.created_at)}</span></p>)}
            {files.data?.length === 0 && <p className="text-[13px] text-ink-soft">No reports yet.</p>}
            <input ref={upload} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => addReport(e.target.files?.[0])} />
            <button type="button" className={BigGhost} onClick={() => upload.current?.click()}><Upload className="size-4" aria-hidden />Upload report</button>
            <Demo>Demo: the report’s name is saved; the file itself is not stored yet.</Demo>
          </div>
        )}
        {tab === 'bills' && (bills.data?.length ? bills.data.map((b) => (
          <div key={b.id} className="flex justify-between gap-3 border-t border-[#EEEBE6] py-2.5 text-[14px] first:border-t-0 first:pt-0 last:pb-0">
            <span><span className="block font-medium">{b.number}</span><span className="text-[12.5px] text-ink-soft">{date(b.created_at)}</span></span>
            <span className={`num ${b.payment_status === 'paid' ? '' : 'text-danger'}`}>{inr(b.total_paise)}{b.payment_status !== 'paid' && ` · ${inr(b.total_paise - b.paid_paise)} due`}</span>
          </div>
        )) : <p className="text-[13px] text-ink-soft">No bills yet.</p>)}
      </Card>
      <button type="button" onClick={erase} className="min-h-11 text-[14px] font-medium text-danger">Delete patient data</button>
      {booking && <BookDialog doctors={docs.doctors} patient={person} onClose={() => setBooking(false)} onBooked={async () => {
        setBooking(false);
        if (q.get('deal')) await api(`/crm/deals/${q.get('deal')}`, { method: 'PATCH', body: { stage: 'qualified' } }).catch(() => undefined);
        visits.reload();
      }} />}
    </Screen>
  );
}

// ---- Leads
const LEAD_TABS = { new: ['new', 'contacted'], booked: ['qualified', 'won'], lost: ['lost'] } as const;
const CHANNELS = ['All', 'WhatsApp', 'Google', 'Instagram', 'Walk-in', 'Call'];
const HEAT = { hot: 'bg-danger-soft text-danger', warm: 'bg-marigold-soft text-[#7A5200]', cold: 'bg-[#E2EEF8] text-[#1F5785]' };

export function Leads() {
  const deals = useList<Deal & { score?: string }>('/crm/deals?limit=500');
  const chats = useChats();
  const [tab, setTab] = useState<keyof typeof LEAD_TABS>('new');
  const [ch, setCh] = useState('All');
  const shown = (deals.data ?? []).filter((d) => (LEAD_TABS[tab] as readonly string[]).includes(d.stage) && (ch === 'All' || channelOf(d.source) === ch));
  const count = (t: keyof typeof LEAD_TABS) => (deals.data ?? []).filter((d) => (LEAD_TABS[t] as readonly string[]).includes(d.stage)).length;
  return (
    <Screen title="Leads" back="more" action={<a href="#/m/walkin" className="min-h-9 rounded-full bg-ink px-3 py-2 text-[13px] font-medium text-white">+ Walk-in</a>}>
      <Tabs value={tab} onChange={setTab} options={[['new', `New ${count('new')}`], ['booked', `Booked ${count('booked')}`], ['lost', `Lost ${count('lost')}`]]} />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4">{CHANNELS.map((c) => <Chip key={c} on={ch === c} onClick={() => setCh(c)}>{c}</Chip>)}</div>
      <Card>
        {shown.map((d) => {
          const chat = chats.data?.find((c) => c.contact === d.contact);
          const h = heat(d);
          return (
            <a key={d.id} href={chat ? `#/m/chat/${chat.id}` : `#/m/patient/${d.contact}${tab === 'new' ? `?deal=${d.id}` : ''}`}
              className="flex items-center gap-3 border-t border-[#EEEBE6] py-3 first:border-t-0 first:pt-0 last:pb-0">
              <Avatar name={d.contact_name} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-medium">{d.contact_name}{chat?.handover_reason === 'urgent' && <span className="ml-1.5 text-danger">· Urgent</span>}</span>
                <span className="block truncate text-[12.5px] text-ink-soft">{channelOf(d.source)} · {chat?.last_preview || d.title}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${HEAT[h]}`}>{h}</span>
                <span className="text-[11px] text-ink-soft">{ago(d.updated_at)}</span>
              </span>
            </a>
          );
        })}
        {!deals.loading && !shown.length && <p className="text-[13px] text-ink-soft">No leads here.</p>}
      </Card>
    </Screen>
  );
}

// ---- Add walk-in or call
const CAME_FOR = ['Consultation', 'Check-up', 'Follow-up', 'Child', 'Fever', 'Report'];
const SOURCES = [['walk_in', 'Walk-in'], ['call', 'Call'], ['google', 'Google'], ['referral', 'Friend']] as const;

export function WalkIn() {
  const [f, setF] = useState({ phone: '', name: '', cameFor: 'Consultation', source: 'walk_in', consent: null as boolean | null });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const save = async (book: boolean) => {
    if (!f.name.trim()) return setProblem('Give the name.');
    if (f.phone && f.consent === null) return setProblem('Ask if they agree to WhatsApp messages.');
    setBusy(true);
    try {
      const digits = f.phone.replace(/\D/g, '').slice(-10);
      const found = digits ? (await api<{ results: Person[] }>(`/contacts?q=${digits}&limit=5`)).results.find((c) => c.phone.endsWith(digits)) : undefined;
      const c = found ?? await api<Person>('/contacts', { method: 'POST', body: { name: f.name.trim(), phone: f.phone, source: `clinic:${f.source}`, lifecycle_stage: 'lead' } });
      if (f.phone && f.consent !== null)
        await api('/marketing/consents', { method: 'POST', body: { contact: c.id, channel: 'whatsapp', status: f.consent ? 'opted_in' : 'opted_out', source: `clinic:${f.source}`, evidence: 'Asked at the front desk' } });
      const deal = await api<Deal>('/crm/deals', { method: 'POST', body: { contact: c.id, title: `${f.cameFor} (${SOURCES.find(([k]) => k === f.source)?.[1]})`, source: `clinic:${f.source}` } });
      go(book ? `patient/${c.id}?book=1&deal=${deal.id}` : 'leads');
    } catch (e) {
      setProblem(errText(e));
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof f, v: unknown) => setF({ ...f, [k]: v });
  return (
    <Screen title="Add walk-in or call" back="more">
      <Alert text={problem} />
      <label className="flex flex-col gap-1.5 text-[13px] font-medium">Phone<input value={f.phone} onChange={(e) => set('phone', e.target.value)} type="tel" inputMode="tel" placeholder="98xxxxxxxx" className={field} autoFocus /></label>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium">Name<input value={f.name} onChange={(e) => set('name', e.target.value)} className={field} /></label>
      <fieldset><legend className="mb-1.5 text-[13px] font-medium">Came for</legend>
        <div className="flex flex-wrap gap-2">{CAME_FOR.map((c) => <Chip key={c} on={f.cameFor === c} onClick={() => set('cameFor', c)}>{c}</Chip>)}</div></fieldset>
      <fieldset><legend className="mb-1.5 text-[13px] font-medium">How they found us</legend>
        <div className="flex flex-wrap gap-2">{SOURCES.map(([k, l]) => <Chip key={k} on={f.source === k} onClick={() => set('source', k)}>{l}</Chip>)}</div></fieldset>
      <fieldset><legend className="mb-1.5 text-[13px] font-medium">OK to send reminders on WhatsApp?</legend>
        <div className="grid grid-cols-2 gap-2"><Chip on={f.consent === true} onClick={() => set('consent', true)}>Yes</Chip><Chip on={f.consent === false} onClick={() => set('consent', false)}>No</Chip></div></fieldset>
      <div className="grid grid-cols-2 gap-2 pt-2">
        <button type="button" className={BigGhost} disabled={busy} onClick={() => save(false)}>Save</button>
        <button type="button" className={Big} disabled={busy} onClick={() => save(true)}>Save & book slot</button>
      </div>
    </Screen>
  );
}

// ---- Chat
export function Chat({ id }: { id?: string }) {
  const convo = useApi<Convo>(id ? `/marketing/conversations/${id}` : null);
  const msgs = useApi<(Message & { by_ai: boolean })[]>(id ? `/marketing/conversations/${id}/messages` : null, 15000);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const c = convo.data;
  if (!id || !c) return <Screen title="Chat" back="leads"><p className="text-[13px] text-ink-soft">{convo.error ?? 'Loading…'}</p></Screen>;
  const words = foundUrgent((msgs.data ?? []).filter((m) => m.direction === 'in').map((m) => m.body));
  const run = (f: () => Promise<unknown>) => f().then(() => setProblem(undefined), (e) => setProblem(errText(e)));
  const handBack = () => run(async () => { await api(`/marketing/conversations/${id}`, { method: 'PATCH', body: { ai_enabled: true } }); await convo.reload(); });
  const send = () => text.trim() && run(async () => {
    await api(`/marketing/conversations/${id}/messages`, { method: 'POST', body: { body: text.trim() } });
    setText('');
    await msgs.reload();
  });
  return (
    <Screen title={c.contact_name || c.contact_phone} back="leads" action={<a href={`tel:${c.contact_phone}`} aria-label="Call" className="grid size-10 place-items-center rounded-full border border-line bg-surface"><Phone className="size-4" aria-hidden /></a>}>
      <p className="-mt-2 text-[12.5px] text-ink-soft">{channelOf(c.contact_source || c.channel)} · {c.contact_phone}</p>
      <Alert text={problem} />
      {c.handover_reason === 'urgent' ? (
        <div className="flex flex-col gap-2 rounded-[16px] border border-danger/30 bg-danger-soft p-3.5 text-danger">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-5" aria-hidden />Urgent words: {words.join(', ') || 'see message'}</p>
          <p className="text-[13px]">AI stopped on this chat. Call or reply yourself.</p>
          <div className="grid grid-cols-2 gap-2">
            <a href={`tel:${c.contact_phone}`} className="flex min-h-11 items-center justify-center rounded-[12px] bg-danger text-[14px] font-semibold text-white">Call patient</a>
            <button type="button" onClick={() => input.current?.focus()} className="min-h-11 rounded-[12px] border border-danger/40 bg-surface text-[14px] font-semibold">Reply</button>
          </div>
        </div>
      ) : !c.ai_enabled ? (
        <div className="flex items-center justify-between gap-2 rounded-[12px] bg-marigold-soft px-3 py-2.5 text-[13px] text-[#7A5200]">
          <span>{c.handover_reason === 'staff' ? 'Price & medical question sent to staff · AI paused' : 'AI is off on this chat'}</span>
          <button type="button" onClick={handBack} className="shrink-0 rounded-[8px] bg-ink px-2.5 py-1.5 text-[12.5px] font-semibold text-white">Hand back to AI</button>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        {msgs.data?.map((m) => (
          <div key={m.id} className={`max-w-[85%] rounded-[16px] px-3.5 py-2 text-[14.5px] ${m.direction === 'in' ? 'self-start border border-line bg-surface' : 'self-end bg-[#DCF3E0]'}`}>
            {m.by_ai && <p className="mb-0.5 flex items-center gap-1 text-[11px] font-semibold text-coral"><Bot className="size-3" aria-hidden />AI</p>}
            <p className="whitespace-pre-wrap">{m.body}</p>
            <p className="mt-0.5 text-right text-[10.5px] text-ink-soft">{time(m.created_at)}{m.status === 'queued' ? ' · not sent' : ''}</p>
          </div>
        ))}
      </div>
      <Demo>Demo: replies are saved here. WhatsApp sending is not connected yet.</Demo>
      <div className="h-16" aria-hidden />
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="fixed inset-x-0 bottom-14 mx-auto flex max-w-[440px] gap-2 border-t border-line bg-paper p-3">
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a reply" aria-label="Reply" className={field} />
        <button type="submit" className="min-h-11 shrink-0 rounded-[12px] bg-ink px-4 text-[14px] font-semibold text-white">Send</button>
      </form>
    </Screen>
  );
}
