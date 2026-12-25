/** The clinic app on the phone (#/m/...): owner's 26-screen design. Bottom tabs Home, Today, Bookings, Patients, More. */
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Home as HomeIcon, Menu, Send, Sparkles, Star, Users, Stethoscope } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { type Conversation, type Deal, type MarketingSummary, api, currentTenant, useApi, useList } from '../../api';
import { inr } from '../../format';
import { type Bill, type Visit, addDays, localDay, queue } from '../clinic/clinic';
import { useDoctors } from '../clinic/parts';
import { Bill as BillScreen, Bookings, Today } from './Front';
import { AdLive, AdWizard, FollowUps, Instagram, Marketing } from './Grow';
import { Chat, Leads, Patient, Patients, WalkIn } from './People';
import { go, parse, setupSteps } from './m';

export type Convo = Conversation & { ai_enabled: boolean; urgent_at: string | null; handover_reason: '' | 'urgent' | 'staff'; contact_source: string };

// ---- small parts every phone screen uses
export const Screen = ({ title, back, action, children }: { title: string; back?: string; action?: ReactNode; children: ReactNode }) => (
  <div className="flex flex-col gap-3 px-4 pt-3 pb-24">
    <header className="flex min-h-11 items-center gap-2">
      {back !== undefined && (
        <button type="button" aria-label="Back" onClick={() => (history.length > 1 ? history.back() : go(back))} className="-ml-2 grid size-10 place-items-center rounded-full hover:bg-surface">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      )}
      <h1 className="min-w-0 flex-1 truncate text-[20px] font-semibold tracking-tight">{title}</h1>
      {action}
    </header>
    {children}
  </div>
);
export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <section className={`rounded-[16px] border border-line bg-surface p-4 ${className}`}>{children}</section>
);
export const Row = ({ to, children }: { to: string; children: ReactNode }) => (
  <a href={`#/m/${to}`} className="flex items-center gap-3 border-t border-[#EEEBE6] py-3 first:border-t-0 first:pt-0 last:pb-0">
    <span className="min-w-0 flex-1">{children}</span><ChevronRight className="size-4 shrink-0 text-ink-faint" aria-hidden />
  </a>
);
export const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick}
    className={`min-h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'}`}>{children}</button>
);
export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="grid rounded-[12px] bg-[#EFEDEA] p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, label]) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} onClick={() => onChange(v)}
          className={`min-h-9 rounded-[9px] text-[13px] font-medium ${value === v ? 'bg-surface shadow-sm' : 'text-ink-soft'}`}>{label}</button>
      ))}
    </div>
  );
}
export const Demo = ({ children }: { children: ReactNode }) => (
  <p className="rounded-[12px] bg-marigold-soft px-3 py-2 text-[12.5px] text-[#7A5200]">{children}</p>
);
export const Big = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-ink px-4 text-[15px] font-semibold text-white disabled:opacity-50';
export const BigGhost = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[15px] font-semibold text-ink disabled:opacity-50';
export const field = 'min-h-11 w-full rounded-[12px] border border-line bg-surface px-3.5 text-[15px] text-ink';
export const errText = (e: unknown) => (e as Error).message;

function useHash() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => { setHash(location.hash); scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return hash;
}

const TABS = [['', 'Home', HomeIcon], ['today', 'Today', Stethoscope], ['bookings', 'Bookings', CalendarDays], ['patients', 'Patients', Users], ['more', 'More', Menu]] as const;
const TAB_OF: Record<string, string> = { bill: 'today', patient: 'patients', leads: 'more', walkin: 'more', chat: 'more', marketing: 'more', ad: 'more', instagram: 'more', followups: 'more', setup: 'more', ask: '' };

export default function MobileApp() {
  const { parts, q } = parse(useHash());
  const [page = '', id] = parts;
  const today = localDay();
  const visits = useList<Visit>(`/booking/bookings?from=${today}&to=${today}&limit=500`, 30000);
  const waiting = queue(visits.data ?? []).waiting.length;
  const tab = TAB_OF[page] ?? page;

  const screen = (() => {
    switch (page) {
      case '': return <Home visits={visits.data ?? []} />;
      case 'today': return <Today visits={visits} />;
      case 'bill': return <BillScreen visitId={id} />;
      case 'bookings': return <Bookings />;
      case 'patients': return <Patients />;
      case 'patient': return <Patient id={id} />;
      case 'leads': return <Leads />;
      case 'walkin': return <WalkIn />;
      case 'chat': return <Chat id={id} />;
      case 'marketing': return <Marketing />;
      case 'ad': return id === 'new' ? <AdWizard platform={q.get('platform') ?? 'google_ads'} /> : <AdLive id={id} />;
      case 'instagram': return <Instagram />;
      case 'followups': return <FollowUps />;
      case 'setup': return <Setup />;
      case 'ask': return <Ask />;
      default: return <More />;
    }
  })();

  return (
    <div className="mx-auto min-h-dvh max-w-[440px] bg-paper text-ink">
      <main>{screen}</main>
      <nav aria-label="Clinic app" className="fixed inset-x-0 bottom-0 z-40 mx-auto grid max-w-[440px] grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        {TABS.map(([to, label, Icon]) => (
          <a key={label} href={`#/m${to ? `/${to}` : ''}`} aria-current={tab === to ? 'page' : undefined}
            className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${tab === to ? 'text-coral' : 'text-ink-soft'}`}>
            <Icon className="size-5" aria-hidden />{label}
            {to === 'today' && waiting > 0 && (
              <span className="num absolute top-1.5 left-1/2 ml-2 min-w-4 rounded-full bg-coral px-1 text-[10px] leading-4 text-white">{waiting}</span>
            )}
          </a>
        ))}
      </nav>
    </div>
  );
}

// ---- Home
function Home({ visits }: { visits: Visit[] }) {
  const tenant = currentTenant();
  const docs = useDoctors();
  const today = localDay();
  const q = queue(visits);
  const leads = useList<Deal>('/crm/deals?stage=new&limit=100');
  const chats = useApi<Convo[]>('/marketing/conversations?status=open', 30000);
  const summary = useApi<MarketingSummary>('/marketing/summary');
  const drafts = useList<{ id: string; name: string }>('/marketing/campaigns?status=draft&limit=5');
  const tomorrow = useList<Visit>(`/booking/bookings?from=${addDays(today, 1)}&to=${addDays(today, 1)}&status=booked,confirmed&limit=500`);
  const doneIds = visits.filter((v) => v.status === 'completed').map((v) => v.id);
  const bills = useList<Bill>(doneIds.length ? `/sales/orders?ref_type=booking.attendee&ref_id=${doneIds.join(',')}&limit=500` : null);
  const urgent = (chats.data ?? []).filter((c) => c.handover_reason === 'urgent');
  const hour = new Date().getHours();
  const name = tenant?.display_name || docs.doctors[0]?.name || '';
  const unreplied = summary.data?.reviews.unreplied ?? 0;

  return (
    <Screen title={`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}${name ? `, ${name.split(' ').slice(0, 2).join(' ')}` : ''}`}
      action={<a href="#/m/ask" className="flex min-h-9 items-center gap-1.5 rounded-full bg-ink px-3 text-[13px] font-medium text-white"><Sparkles className="size-4" aria-hidden />Ask</a>}>
      <p className="-mt-2 text-[13px] text-ink-soft">{tenant?.name} · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</p>
      <a href="#/m/today" className="rounded-[16px] bg-ink p-4 text-white">
        <p className="text-[13px] text-white/70">Today · {visits.filter((v) => v.status !== 'cancelled').length} patients</p>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          {[['Done', q.done.length], ['With you', q.withDoctor.length], ['Coming', q.coming.length + q.waiting.length]].map(([l, n]) => (
            <div key={l} className="rounded-[12px] bg-white/10 py-2.5"><p className="num text-[24px] font-semibold">{n}</p><p className="text-[12px] text-white/70">{l}</p></div>
          ))}
        </div>
      </a>
      {urgent.map((c) => (
        <a key={c.id} href={`#/m/chat/${c.id}`} className="flex items-start gap-3 rounded-[16px] border border-danger/30 bg-danger-soft p-4 text-danger">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span className="min-w-0"><span className="block font-semibold">Urgent: {c.contact_name || c.contact_phone}</span>
            <span className="block truncate text-[13px]">“{c.last_preview}” · AI stopped, call now</span></span>
        </a>
      ))}
      {(unreplied > 0 || (drafts.data?.length ?? 0) > 0) && (
        <Card>
          <h2 className="pb-2 text-[15px] font-semibold">Needs you</h2>
          {unreplied > 0 && <Row to="marketing"><span className="block text-[14px] font-medium">Approve {unreplied} review {unreplied === 1 ? 'reply' : 'replies'}</span><span className="text-[12.5px] text-ink-soft">Google reviews waiting for an answer</span></Row>}
          {drafts.data?.map((d) => <Row key={d.id} to="followups"><span className="block text-[14px] font-medium">Send “{d.name}”</span><span className="text-[12.5px] text-ink-soft">Bulk message, approve first</span></Row>)}
        </Card>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Tile to="leads" label="New leads" value={String(leads.data?.length ?? '–')} sub="Not booked yet" />
        <Tile to="today" label="Collected today" value={inr((bills.data ?? []).reduce((s, b) => s + b.paid_paise, 0))} sub="UPI, card, cash" />
        <Tile to="followups" label="Follow-ups due" value={String(tomorrow.data?.length ?? '–')} sub="Visits tomorrow" />
        <Tile to="marketing" label="Google rating" value={summary.data?.reviews.avg_rating ? `${summary.data.reviews.avg_rating}` : '–'}
          sub={`${summary.data?.reviews.count ?? 0} reviews`} icon={<Star className="size-4 fill-marigold text-marigold" aria-hidden />} />
      </div>
    </Screen>
  );
}
const Tile = ({ to, label, value, sub, icon }: { to: string; label: string; value: string; sub: string; icon?: ReactNode }) => (
  <a href={`#/m/${to}`} className="flex flex-col gap-0.5 rounded-[16px] border border-line bg-surface p-3.5">
    <span className="text-[12.5px] font-medium text-ink-soft">{label}</span>
    <span className="num flex items-center gap-1 text-[22px] font-semibold tracking-tight">{value}{icon}</span>
    <span className="text-[11.5px] text-ink-soft">{sub}</span>
  </a>
);

// ---- More
function More() {
  const items: [string, string, string][] = [
    ['leads', 'Leads', 'WhatsApp, Google, walk-ins'], ['walkin', 'Add walk-in or call', 'Someone who came in or phoned'],
    ['marketing', 'Marketing', 'Google, Instagram, reviews'], ['followups', 'Follow-ups', 'Reminders that go out on their own'],
    ['setup', 'Clinic setup', 'Eight steps to get started'], ['ask', 'Ask RaaS', 'Questions about your clinic'],
  ];
  return (
    <Screen title="More">
      <Card>{items.map(([to, label, sub]) => <Row key={to} to={to}><span className="block text-[15px] font-medium">{label}</span><span className="text-[12.5px] text-ink-soft">{sub}</span></Row>)}</Card>
      <a href="#/clinic" className={BigGhost}>Open the full screen app</a>
    </Screen>
  );
}

// ---- Clinic setup
function Setup() {
  const tenant = useApi<{ address_line: string; city: string }>('/tenant');
  const docs = useDoctors();
  const accounts = useList<{ channel: string; status: string }>('/marketing/channel-accounts?limit=50');
  const patients = useList<{ id: string }>('/contacts?limit=1');
  const seqs = useList<{ is_active: boolean }>('/marketing/sequences?limit=50');
  const has = (ch: string) => (accounts.data ?? []).some((a) => a.channel === ch && a.status === 'active');
  const steps = setupSteps({
    address: Boolean(tenant.data?.address_line || tenant.data?.city), doctors: docs.doctors.length,
    timings: docs.doctors.filter((d) => d.hours.length).length, fees: docs.doctors.filter((d) => d.item?.sale_price_paise).length,
    whatsapp: has('whatsapp'), google: has('google_business'), patients: patients.data?.length ?? 0,
    followUps: (seqs.data ?? []).filter((s) => s.is_active).length,
  });
  const done = steps.filter((s) => s.done).length;
  return (
    <Screen title="Clinic setup" back="more">
      <Card>
        <p className="text-[13px] text-ink-soft">{done} of {steps.length} done</p>
        <div className="mt-2 h-2 rounded-full bg-[#EFEDEA]"><div className="h-2 rounded-full bg-coral" style={{ width: `${(100 * done) / steps.length}%` }} /></div>
      </Card>
      <Card>
        {steps.map((s, i) => (
          <a key={s.key} href={s.to} className="flex items-center gap-3 border-t border-[#EEEBE6] py-3 first:border-t-0 first:pt-0 last:pb-0">
            <span className={`num grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold ${s.done ? 'bg-[#E3F1E6] text-[#1E6B34]' : 'bg-[#EFEDEA] text-ink-soft'}`}>{s.done ? '✓' : i + 1}</span>
            <span className={`flex-1 text-[14.5px] ${s.done ? 'text-ink-soft line-through' : 'font-medium'}`}>{s.label}</span>
            <ChevronRight className="size-4 text-ink-faint" aria-hidden />
          </a>
        ))}
      </Card>
    </Screen>
  );
}

// ---- Ask RaaS
function Ask() {
  const [thread, setThread] = useState<string>();
  const [msgs, setMsgs] = useState<{ role: 'you' | 'raas'; text: string }[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const send = async (body: string) => {
    if (!body.trim()) return;
    setMsgs((m) => [...m, { role: 'you', text: body }]);
    setText('');
    setBusy(true);
    try {
      const id = thread ?? (await api<{ id: string }>('/assistant/threads', { method: 'POST', body: {} })).id;
      setThread(id);
      const r = await api<{ reply: string }>(`/assistant/threads/${id}/messages`, { method: 'POST', body: { body } });
      setMsgs((m) => [...m, { role: 'raas', text: r.reply }]);
      setProblem(undefined);
    } catch (e) {
      setProblem(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen title="Ask RaaS" back="">
      {!msgs.length && (
        <div className="flex flex-wrap gap-2">
          {['How many patients came this week?', 'Who has payments due?', 'Which ad brought most patients?'].map((s) => (
            <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-line bg-surface px-3.5 py-2 text-left text-[13px]">{s}</button>
          ))}
        </div>
      )}
      {msgs.map((m, i) => (
        <p key={i} className={`max-w-[85%] rounded-[16px] px-3.5 py-2.5 text-[14.5px] whitespace-pre-wrap ${m.role === 'you' ? 'self-end bg-ink text-white' : 'self-start border border-line bg-surface'}`}>{m.text}</p>
      ))}
      {busy && <p className="text-[13px] text-ink-soft">RaaS is reading your clinic’s numbers…</p>}
      {problem && <p role="alert" className="rounded-[12px] bg-danger-soft p-3 text-[13px] text-danger">{problem}</p>}
      <div className="h-16" aria-hidden />
      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="fixed inset-x-0 bottom-14 mx-auto flex max-w-[440px] gap-2 border-t border-line bg-paper p-3">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about patients, money, ads…" aria-label="Question" className={field} />
        <button type="submit" disabled={busy} aria-label="Send" className="grid size-11 shrink-0 place-items-center rounded-full bg-coral text-white"><Send className="size-5" aria-hidden /></button>
      </form>
    </Screen>
  );
}
