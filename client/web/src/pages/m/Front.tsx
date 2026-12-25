/** Front desk on the phone: Today (reception queue), Bill, Bookings. */
import { Check, Plus, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { api, currentTenant, useApi, useList } from '../../api';
import { inr, time } from '../../format';
import { type Bill as Order, type Visit, MESSAGES, addDays, localDay, queue, tokens, waLink } from '../clinic/clinic';
import { BookDialog, useConsent, useDoctors } from '../clinic/parts';
import { Big, BigGhost, Card, Chip, Screen, Tabs, errText } from './MobileApp';
import { type BillLine, billTotals, go } from './m';

const Alert = ({ text }: { text?: string }) => text ? <p role="alert" className="rounded-[12px] bg-danger-soft p-3 text-[13px] text-danger">{text}</p> : null;

// ---- Today
export function Today({ visits }: { visits: { data?: Visit[]; reload: () => Promise<unknown>; loading: boolean } }) {
  const docs = useDoctors();
  const [tab, setTab] = useState<'waiting' | 'with' | 'done'>('waiting');
  const [problem, setProblem] = useState<string>();
  const all = visits.data ?? [];
  const q = queue(all);
  const token = tokens(all);
  const doneIds = q.done.map((v) => v.id);
  const bills = useList<Order>(doneIds.length ? `/sales/orders?ref_type=booking.attendee&ref_id=${doneIds.join(',')}&limit=500` : null);
  const billOf = (v: Visit) => bills.data?.find((b) => b.ref_id === v.id && b.status !== 'cancelled');
  const move = async (v: Visit, action: string) => {
    try {
      await api(`/booking/bookings/${v.id}/${action}`, { method: 'POST' });
      setProblem(undefined);
      await visits.reload();
      if (action === 'complete') go(`bill/${v.id}`);
    } catch (e) {
      setProblem(errText(e));
    }
  };
  const person = (v: Visit) => (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[15px] font-medium"><span className="num mr-1.5 text-ink-soft">#{token[v.id]}</span>{v.contact_name}</span>
      <span className="block text-[12.5px] text-ink-soft">{time(v.starts_at)} · {docs.byId(v.resource)?.name ?? 'Doctor'}</span>
    </span>
  );
  const small = 'min-h-10 shrink-0 rounded-[10px] bg-ink px-3.5 text-[13.5px] font-semibold text-white';
  const list = tab === 'waiting' ? q.waiting : tab === 'with' ? q.withDoctor : q.done;

  return (
    <Screen title="Today" action={<a href="#/m/walkin" className="flex min-h-9 items-center gap-1.5 rounded-full bg-coral px-3 text-[13px] font-semibold text-white"><UserPlus className="size-4" aria-hidden />Walk-in</a>}>
      <Alert text={problem} />
      {q.withDoctor[0] && (
        <Card className="border-coral/40">
          <p className="text-[12px] font-semibold text-coral uppercase">With {docs.byId(q.withDoctor[0].resource)?.name ?? 'the doctor'} now</p>
          <div className="mt-1.5 flex items-center gap-3">{person(q.withDoctor[0])}
            <button type="button" className={small} onClick={() => move(q.withDoctor[0], 'complete')}>Done → Bill</button></div>
        </Card>
      )}
      <Tabs value={tab} onChange={setTab} options={[['waiting', `Waiting ${q.waiting.length}`], ['with', `With doctor ${q.withDoctor.length}`], ['done', `Done ${q.done.length}`]]} />
      <Card>
        {visits.loading && <p className="text-[13px] text-ink-soft">Loading…</p>}
        {list.map((v) => {
          const b = tab === 'done' ? billOf(v) : undefined;
          return (
            <div key={v.id} className="flex items-center gap-3 border-t border-[#EEEBE6] py-3 first:border-t-0 first:pt-0 last:pb-0">
              {person(v)}
              {tab === 'waiting' && <button type="button" className={small} onClick={() => move(v, 'start')}>Send in</button>}
              {tab === 'with' && <button type="button" className={small} onClick={() => move(v, 'complete')}>Done → Bill</button>}
              {tab === 'done' && (b && b.payment_status === 'paid'
                ? <span className="num text-[13px] font-medium text-[#1E6B34]">Paid {inr(b.paid_paise)}</span>
                : <a href={`#/m/bill/${v.id}`} className="flex min-h-10 shrink-0 items-center rounded-[10px] bg-coral px-3.5 text-[13.5px] font-semibold text-white">{b ? `Collect ${inr(b.total_paise - b.paid_paise)}` : 'Bill'}</a>)}
            </div>
          );
        })}
        {!visits.loading && !list.length && <p className="text-[13px] text-ink-soft">No one here.</p>}
      </Card>
      <Card>
        <h2 className="pb-2 text-[15px] font-semibold">Coming next</h2>
        {q.coming.map((v) => (
          <div key={v.id} className="flex items-center gap-3 border-t border-[#EEEBE6] py-3 first:border-t-0 first:pt-0 last:pb-0">
            {person(v)}<button type="button" className="min-h-10 shrink-0 rounded-[10px] border border-line bg-surface px-3.5 text-[13.5px] font-semibold text-ink" onClick={() => move(v, 'check-in')}>Arrived</button>
          </div>
        ))}
        {!q.coming.length && <p className="text-[13px] text-ink-soft">No more bookings today.</p>}
      </Card>
    </Screen>
  );
}

// ---- Bill
type Item = { id: string; name: string; sale_price_paise: number; gst_rate_bp: number; category: string };
const MODES = [['upi', 'UPI'], ['card', 'Card'], ['cash', 'Cash']] as const;

export function Bill({ visitId }: { visitId?: string }) {
  const visit = useApi<Visit>(visitId ? `/booking/bookings/${visitId}` : null);
  const items = useList<Item>('/items?kind=service&limit=500');
  const existing = useList<Order>(visitId ? `/sales/orders?ref_type=booking.attendee&ref_id=${visitId}&limit=5` : null);
  const docs = useDoctors();
  const consent = useConsent();
  const [extra, setExtra] = useState<string[]>([]);
  const [mode, setMode] = useState<(typeof MODES)[number][0]>('upi');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [paid, setPaid] = useState<Order>();
  const [booking, setBooking] = useState(false);
  const v = visit.data;
  const doctor = v && docs.byId(v.resource);
  const open = existing.data?.find((b) => b.status !== 'cancelled');
  const ids = [doctor?.item?.id, ...extra].filter((x): x is string => Boolean(x));
  const lines: BillLine[] = ids.flatMap((id) => {
    const it = items.data?.find((i) => i.id === id);
    return it ? [{ item: it.id, name: it.name, rate_paise: it.sale_price_paise, qty: 1, gst_rate_bp: it.gst_rate_bp }] : [];
  });
  const t = billTotals(lines);
  const clinic = currentTenant()?.name ?? 'the clinic';

  const pay = async () => {
    if (!v) return;
    setBusy(true);
    try {
      let order = open;
      if (!order) {
        if (!lines.length) throw new Error('Add at least one item.');
        order = await api<Order>('/sales/orders', { method: 'POST', body: { contact: v.contact, ref_type: 'booking.attendee', ref_id: v.id,
          lines: lines.map((l) => ({ item: l.item, qty: l.qty, rate_paise: l.rate_paise })) } });
        order = await api<Order>(`/sales/orders/${order.id}/confirm`, { method: 'POST' });
      }
      const owed = order.total_paise - order.paid_paise;
      if (owed > 0) order = await api<Order>(`/sales/orders/${order.id}/pay`, { method: 'POST', body: { mode, amount_paise: owed } });
      if (order.status === 'confirmed') order = await api<Order>(`/sales/orders/${order.id}/complete`, { method: 'POST' });
      setPaid(order);
    } catch (e) {
      setProblem(errText(e));
    } finally {
      setBusy(false);
    }
  };

  if (!v) return <Screen title="Bill" back="today"><p className="text-[13px] text-ink-soft">{visit.error ?? 'Loading…'}</p></Screen>;
  if (paid)
    return (
      <Screen title="Paid" back="today">
        <Card className="text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#E3F1E6] text-[#1E6B34]"><Check className="size-6" aria-hidden /></span>
          <p className="num mt-2 text-[26px] font-semibold">{inr(paid.paid_paise)}</p>
          <p className="text-[13px] text-ink-soft">{v.contact_name} · bill {paid.number} · {mode.toUpperCase()}</p>
        </Card>
        {v.contact_phone && consent.agreed(v.contact)
          ? <a href={waLink(v.contact_phone, MESSAGES.receipt(clinic, v.contact_name, paid, mode))} target="_blank" rel="noreferrer" className={BigGhost}>Send receipt on WhatsApp</a>
          : <p className="text-[12.5px] text-ink-soft">No WhatsApp receipt: the patient has not agreed to messages.</p>}
        <button type="button" className={BigGhost} onClick={() => setBooking(true)}>Book next visit</button>
        <a href="#/m/today" className={Big}>Back to today</a>
        {booking && <BookDialog doctors={docs.doctors} doctorId={v.resource} patient={{ id: v.contact, name: v.contact_name, phone: v.contact_phone }}
          day={addDays(localDay(), 7)} onClose={() => setBooking(false)} onBooked={() => { setBooking(false); go('today'); }} />}
      </Screen>
    );
  return (
    <Screen title={`Bill · ${v.contact_name}`} back="today">
      <Alert text={problem} />
      <Card>
        {open ? (
          <p className="text-[14px]">Bill {open.number}: {inr(open.total_paise)}, {inr(open.total_paise - open.paid_paise)} due.</p>
        ) : (
          <>
            {lines.map((l) => (
              <div key={l.item} className="flex items-center justify-between gap-3 border-t border-[#EEEBE6] py-2.5 text-[14px] first:border-t-0 first:pt-0">
                <span className="min-w-0"><span className="block truncate font-medium">{l.name}</span><span className="text-[12px] text-ink-soft">GST {l.gst_rate_bp / 100}%</span></span>
                <span className="num">{inr(l.rate_paise)}</span>
                {l.item !== doctor?.item?.id && <button type="button" aria-label={`Remove ${l.name}`} className="text-[13px] text-ink-soft" onClick={() => setExtra(extra.filter((x) => x !== l.item))}>✕</button>}
              </div>
            ))}
            <div className="mt-2 flex flex-col gap-1 border-t border-line pt-2 text-[13.5px]">
              <p className="flex justify-between text-ink-soft"><span>GST</span><span className="num">{inr(t.tax)}</span></p>
              <p className="flex justify-between text-[17px] font-semibold"><span>Total</span><span className="num">{inr(t.total)}</span></p>
            </div>
          </>
        )}
      </Card>
      {!open && (
        <div className="flex flex-wrap gap-2">
          {items.data?.filter((i) => !ids.includes(i.id) && !i.name.startsWith('Consultation')).slice(0, 8).map((i) => (
            <button key={i.id} type="button" onClick={() => setExtra([...extra, i.id])} className="flex min-h-9 items-center gap-1 rounded-full border border-dashed border-line px-3 text-[13px]">
              <Plus className="size-3.5" aria-hidden />{i.name} · {inr(i.sale_price_paise)}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">{MODES.map(([m, label]) => <Chip key={m} on={mode === m} onClick={() => setMode(m)}>{label}</Chip>)}</div>
      <button type="button" className={Big} disabled={busy} onClick={pay}>{busy ? 'Saving…' : `Paid ${inr(open ? open.total_paise - open.paid_paise : t.total)} · Mark done`}</button>
    </Screen>
  );
}

// ---- Bookings
const byAI = (source: string) => /^(ai|assistant|marketing|whatsapp)/.test(source);

export function Bookings() {
  const docs = useDoctors();
  const [day, setDay] = useState(localDay());
  const [doc, setDoc] = useState<string>();
  const [slot, setSlot] = useState<string | null>(null);
  const doctor = docs.byId(doc ?? '') ?? docs.doctors[0];
  const visits = useList<Visit>(`/booking/bookings?from=${day}&to=${day}&limit=500`);
  const free = useApi<{ slots: { starts_at: string }[] }>(
    doctor?.service ? `/booking/slots?service=${doctor.service.id}&date=${day}&resource=${doctor.id}&step=${doctor.service.duration_min}` : null);
  const mine = (visits.data ?? []).filter((v) => v.resource === doctor?.id && v.status !== 'cancelled');
  const rows = [...mine.map((v) => ({ at: v.starts_at, v })), ...(free.data?.slots ?? []).map((s) => ({ at: s.starts_at, v: undefined }))]
    .sort((a, b) => a.at.localeCompare(b.at));
  const days = Array.from({ length: 7 }, (_, i) => addDays(localDay(), i));

  return (
    <Screen title="Bookings" action={<button type="button" onClick={() => setSlot('')} className="flex min-h-9 items-center gap-1 rounded-full bg-ink px-3 text-[13px] font-medium text-white"><Plus className="size-4" aria-hidden />Book</button>}>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {days.map((d) => {
          const dt = new Date(`${d}T12:00`);
          return (
            <button key={d} type="button" aria-pressed={d === day} onClick={() => setDay(d)}
              className={`flex min-w-13 flex-col items-center rounded-[12px] border px-2 py-1.5 ${d === day ? 'border-ink bg-ink text-white' : 'border-line bg-surface'}`}>
              <span className="text-[11px]">{dt.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
              <span className="num text-[17px] font-semibold">{dt.getDate()}</span>
            </button>
          );
        })}
      </div>
      {docs.doctors.length > 1 && <Tabs value={doctor?.id ?? ''} onChange={setDoc} options={docs.doctors.map((d) => [d.id, d.name.replace(/^Dr\.?\s*/, 'Dr ')])} />}
      <Card>
        {rows.map(({ at, v }) => v ? (
          <div key={v.id} className="flex items-center gap-3 border-t border-[#EEEBE6] py-2.5 first:border-t-0 first:pt-0 last:pb-0">
            <span className="num w-14 text-[13px] text-ink-soft">{time(at)}</span>
            <a href={`#/m/patient/${v.contact}`} className="min-w-0 flex-1 truncate text-[14.5px] font-medium">{v.contact_name}</a>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${byAI(v.source) ? 'bg-coral-soft text-coral' : 'bg-[#EFEDEA] text-ink-soft'}`}>{byAI(v.source) ? 'Booked by AI' : 'Reception'}</span>
          </div>
        ) : (
          <button key={at} type="button" onClick={() => setSlot(at)} className="flex w-full items-center gap-3 border-t border-[#EEEBE6] py-2.5 text-left first:border-t-0 first:pt-0 last:pb-0">
            <span className="num w-14 text-[13px] text-ink-soft">{time(at)}</span>
            <span className="flex-1 rounded-[8px] border border-dashed border-line px-2.5 py-1 text-[13px] text-ink-soft">Free · tap to book</span>
          </button>
        ))}
        {!rows.length && <p className="text-[13px] text-ink-soft">{visits.loading || free.loading ? 'Loading…' : 'No timings this day.'}</p>}
      </Card>
      {slot !== null && <BookDialog doctors={docs.doctors} doctorId={doctor?.id} day={day} slot={slot || undefined}
        onClose={() => setSlot(null)} onBooked={() => { setSlot(null); visits.reload(); free.reload(); }} />}
    </Screen>
  );
}
