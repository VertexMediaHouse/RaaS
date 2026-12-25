/** Clinic building blocks: doctors, consent, the patient picker, booking and billing dialogs. */
import { MessageCircle, Search } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api, currentTenant, useApi, useList } from '../../api';
import { inr, time } from '../../format';
import { Field, Modal, btn, inputCls } from '../../ui';
import { type Bill, type Consent, type Doctor, type Hours, type Patient, type Visit, type VisitStatus, MESSAGES, STATUS_LABEL, latestConsent, localDay, waLink } from './clinic';

/** Doctors are booking resources (kind staff). Each has one consultation service, priced by its item. */
export function useDoctors() {
  const res = useList<{ id: string; name: string; user_id: string | null }>('/booking/resources?kind=staff&archived_at=null&limit=200');
  const svc = useList<NonNullable<Doctor['service']> & { capacity: number }>('/booking/services?limit=500');
  const items = useList<NonNullable<Doctor['item']>>('/items?kind=service&limit=500');
  const hours = useList<Hours>('/booking/availability?limit=500');
  const doctors: Doctor[] = (res.data ?? []).map((r) => {
    const service = svc.data?.find((s) => s.capacity === 1 && s.resource_ids.includes(r.id));
    return { ...r, service, item: items.data?.find((i) => i.id === service?.item), hours: hours.data?.filter((h) => h.resource === r.id) ?? [] };
  });
  return {
    doctors,
    byId: (id: string) => doctors.find((d) => d.id === id),
    loading: res.loading || svc.loading,
    error: res.error || svc.error || items.error || hours.error,
    reload: () => Promise.all([res.reload(), svc.reload(), items.reload(), hours.reload()]),
  };
}

/** Who agreed to WhatsApp messages. Opting out is a new row: the ledger is append-only. */
export function useConsent() {
  // ponytail: latest 500 rows; a clinic past that needs a "current consent" endpoint. Missing rows read as "not agreed": no message goes out.
  const rows = useList<Consent>('/marketing/consents?channel=whatsapp&limit=500');
  const map = latestConsent(rows.data ?? []);
  return {
    agreed: (contact: string) => map[contact] === 'opted_in',
    answer: (contact: string) => map[contact],
    set: async (contact: string, yes: boolean) => {
      await api('/marketing/consents', { method: 'POST', body: { contact, channel: 'whatsapp', status: yes ? 'opted_in' : 'opted_out', source: 'clinic:front_desk' } });
      await rows.reload();
    },
  };
}

export const tone: Record<VisitStatus, string> = {
  booked: 'bg-[#EFEDEA] text-[#4A4641]', confirmed: 'bg-[#E2EEF8] text-[#1F5785]', checked_in: 'bg-marigold-soft text-[#7A5200]',
  in_progress: 'bg-[#FFE3DC] text-[#A42C16]', completed: 'bg-[#E3F1E6] text-[#1E6B34]', no_show: 'bg-danger-soft text-danger', cancelled: 'bg-[#EFEDEA] text-ink-faint',
};
export const VisitPill = ({ status }: { status: VisitStatus }) => (
  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${tone[status]}`}>{STATUS_LABEL[status]}</span>
);

/** Open the chat in WhatsApp with the message filled in. Staff press send. */
export const WaButton = ({ phone, text, label = 'WhatsApp' }: { phone: string; text: string; label?: string }) => (
  <a href={waLink(phone, text)} target="_blank" rel="noreferrer" className={btn.ghost}><MessageCircle className="size-4" aria-hidden />{label}</a>
);

export const Problem = ({ text }: { text?: string }) => text ? <p role="alert" className="rounded-[10px] bg-danger-soft p-2.5 text-[12.5px] text-danger">{text}</p> : null;
const message = (e: unknown) => (e as Error).message;

/** Find a patient by name or phone, or add a new one (with their answer on WhatsApp messages). */
export function PatientPicker({ value, onChange }: { value: Patient | null; onChange: (p: Patient | null) => void }) {
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const found = useList<Patient>(q.trim().length > 1 ? `/contacts?q=${encodeURIComponent(q.trim())}&limit=6` : null);
  if (value)
    return (
      <div className="flex items-center justify-between rounded-[10px] border border-line bg-paper px-3 py-2 text-[13.5px]">
        <span><span className="font-medium">{value.name}</span> <span className="text-ink-soft">{value.phone}</span></span>
        <button type="button" className="text-[12.5px] font-medium underline" onClick={() => onChange(null)}>Change</button>
      </div>
    );
  if (adding) return <NewPatient onSaved={(p) => { setAdding(false); onChange(p); }} onCancel={() => setAdding(false)} />;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or phone" aria-label="Find patient" className={`${inputCls} pl-9`} autoFocus />
      </div>
      {found.data?.map((p) => (
        <button key={p.id} type="button" onClick={() => onChange(p)} className="rounded-[8px] px-3 py-1.5 text-left text-[13px] hover:bg-paper">
          <span className="font-medium">{p.name}</span> <span className="text-ink-soft">{p.phone}</span>
        </button>
      ))}
      {found.data?.length === 0 && <p className="px-1 text-[12.5px] text-ink-soft">No patient found.</p>}
      <button type="button" className="self-start text-[13px] font-medium text-coral" onClick={() => setAdding(true)}>+ New patient</button>
    </div>
  );
}

/** A new patient: a contact with date of birth and gender (the clinic template's fields), and their WhatsApp answer. */
export function NewPatient({ onSaved, onCancel }: { onSaved: (p: Patient) => void; onCancel: () => void }) {
  const [f, setF] = useState({ name: '', phone: '', dob: '', gender: '', agreed: false });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const set = (k: keyof typeof f) => (e: { target: HTMLInputElement | HTMLSelectElement }) =>
    setF({ ...f, [k]: e.target instanceof HTMLInputElement && e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async () => {
    if (!f.name.trim()) return setProblem('Give the patient’s name.');
    setBusy(true);
    try {
      const custom = { ...(f.dob && { dob: f.dob }), ...(f.gender && { gender: f.gender }) };
      const p = await api<Patient>('/contacts', { method: 'POST', body: { name: f.name.trim(), phone: f.phone, lifecycle_stage: 'customer', custom } });
      if (f.phone) await api('/marketing/consents', { method: 'POST', body: { contact: p.id, channel: 'whatsapp', status: f.agreed ? 'opted_in' : 'opted_out', source: 'clinic:front_desk' } });
      onSaved(p);
    } catch (e) {
      setProblem(message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-3 rounded-[12px] border border-line p-3.5">
      <Problem text={problem} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><input value={f.name} onChange={set('name')} maxLength={200} className={inputCls} autoFocus /></Field>
        <Field label="Phone"><input value={f.phone} onChange={set('phone')} type="tel" placeholder="98xxxxxxxx" className={inputCls} /></Field>
        <Field label="Date of birth"><input value={f.dob} onChange={set('dob')} type="date" max={localDay()} className={inputCls} /></Field>
        <Field label="Gender">
          <select value={f.gender} onChange={set('gender')} className={inputCls}>
            <option value="">Not given</option><option>Female</option><option>Male</option><option>Other</option>
          </select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-[13px]">
        <input type="checkbox" checked={f.agreed} onChange={set('agreed')} className="size-4 accent-ink" />
        Patient agrees to get reminders and receipts on WhatsApp
      </label>
      <div className="flex gap-2">
        <button type="button" className={btn.dark} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Add patient'}</button>
        <button type="button" className={btn.ghost} onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

/**
 * Book a visit: patient, doctor, day, free time. `walkIn` takes the doctor's next free time today and marks the patient arrived.
 * `replaces` reschedules: the new visit is booked first, then the old one cancelled, so a failure never loses the slot.
 */
export function BookDialog({ doctors, patient, doctorId, day: day0, slot, walkIn, replaces, onClose, onBooked }: {
  doctors: Doctor[]; patient?: Patient; doctorId?: string; day?: string; slot?: string; walkIn?: boolean; replaces?: Visit;
  onClose: () => void; onBooked: (v: Visit) => void;
}) {
  const [who, setWho] = useState<Patient | null>(patient ?? null);
  const [doc, setDoc] = useState(doctorId ?? replaces?.resource ?? doctors[0]?.id ?? '');
  const [day, setDay] = useState(walkIn ? localDay() : day0 ?? localDay());
  const [at, setAt] = useState(slot ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const doctor = doctors.find((d) => d.id === doc);
  const free = useApi<{ slots: { starts_at: string }[] }>(
    doctor?.service ? `/booking/slots?service=${doctor.service.id}&date=${day}&resource=${doctor.id}&step=${doctor.service.duration_min}` : null);
  const slots = free.data?.slots ?? [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!who) return setProblem('Choose the patient.');
    if (!doctor?.service) return setProblem('This doctor has no consultation set up. Add one in Settings, Doctors and timings.');
    const startsAt = walkIn ? slots[0]?.starts_at : at;
    if (!startsAt) return setProblem(walkIn ? `No free time left today with ${doctor.name}.` : 'Choose a time.');
    setBusy(true);
    try {
      let v = await api<Visit>('/booking/bookings', { method: 'POST', body: { contact: who.id, service: doctor.service.id, starts_at: startsAt, resource: doctor.id } });
      if (walkIn) v = await api<Visit>(`/booking/bookings/${v.id}/check-in`, { method: 'POST' });
      if (replaces) await api(`/booking/bookings/${replaces.id}/cancel`, { method: 'POST' });
      onBooked(v);
    } catch (err) {
      setProblem(message(err));
      free.reload();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={walkIn ? 'Walk-in patient' : replaces ? `Move ${replaces.contact_name}’s visit` : 'Book a visit'} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <Problem text={problem} />
        {!replaces && <Field label="Patient"><PatientPicker value={who} onChange={setWho} /></Field>}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Doctor">
            <select value={doc} onChange={(e) => { setDoc(e.target.value); setAt(''); }} className={inputCls}>
              {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}{d.item ? ` · ${inr(d.item.sale_price_paise)}` : ''}</option>)}
            </select>
          </Field>
          {!walkIn && <Field label="Day"><input type="date" value={day} min={localDay()} onChange={(e) => { setDay(e.target.value); setAt(''); }} className={inputCls} /></Field>}
        </div>
        {walkIn ? (
          <p className="text-[13px] text-ink-soft">
            {free.loading ? 'Finding the next free time…' : slots[0] ? `Next free time with ${doctor?.name}: ${time(slots[0].starts_at)}. The patient joins the waiting list.` : `No free time left today with ${doctor?.name}.`}
          </p>
        ) : (
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-[13px] font-medium">Time</legend>
            {free.loading ? <p className="text-[12.5px] text-ink-soft">Loading free times…</p>
              : !slots.length ? <p className="text-[12.5px] text-ink-soft">No free time that day. Try another day.</p>
              : (
                <div className="flex flex-wrap gap-1.5">
                  {slots.map((s) => (
                    <button key={s.starts_at} type="button" aria-pressed={at === s.starts_at} onClick={() => setAt(s.starts_at)}
                      className={`num rounded-[8px] border px-2.5 py-1 text-[12.5px] ${at === s.starts_at ? 'border-ink bg-ink text-white' : 'border-line bg-surface hover:bg-paper'}`}>
                      {time(s.starts_at)}
                    </button>
                  ))}
                </div>
              )}
          </fieldset>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
          <button type="submit" className={btn.dark} disabled={busy}>{busy ? 'Saving…' : walkIn ? 'Add to waiting list' : replaces ? 'Move visit' : 'Book visit'}</button>
        </div>
      </form>
    </Modal>
  );
}

const MODES = [['upi', 'UPI'], ['cash', 'Cash'], ['card', 'Card'], ['later', 'Pay later']] as const;

/**
 * Bill a visit: a sales order for the doctor's consultation, confirmed, paid, completed (accounting posts the invoice and receipt).
 * With `bill`, collects what is still due on it.
 */
export function BillDialog({ visit, doctor, bill, onClose, onDone }: {
  visit: Pick<Visit, 'id' | 'contact' | 'contact_name' | 'contact_phone'>; doctor?: Doctor; bill?: Bill; onClose: () => void; onDone: () => void;
}) {
  const due = bill ? bill.total_paise - bill.paid_paise : doctor?.item?.sale_price_paise ?? 0;
  const [rupees, setRupees] = useState(String(due / 100));
  const [mode, setMode] = useState<(typeof MODES)[number][0]>('upi');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [paid, setPaid] = useState<Bill>();
  const clinic = currentTenant()?.name ?? 'the clinic';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const amount = Math.round(Number(rupees) * 100);
    if (!Number.isFinite(amount) || amount < 0) return setProblem('Give the amount in rupees.');
    setBusy(true);
    try {
      let order = bill;
      if (!order) {
        if (!doctor?.item) throw new Error('This doctor has no consultation fee set up. Add one in Settings, Doctors and timings.');
        order = await api<Bill>('/sales/orders', { method: 'POST', body: {
          contact: visit.contact, ref_type: 'booking.attendee', ref_id: visit.id, lines: [{ item: doctor.item.id, qty: 1, rate_paise: amount }] } });
        order = await api<Bill>(`/sales/orders/${order.id}/confirm`, { method: 'POST' });
      }
      const owed = order.total_paise - order.paid_paise;
      if (mode !== 'later' && owed > 0) order = await api<Bill>(`/sales/orders/${order.id}/pay`, { method: 'POST', body: { mode, amount_paise: bill ? Math.min(amount, owed) : owed } });
      if (order.status === 'confirmed') order = await api<Bill>(`/sales/orders/${order.id}/complete`, { method: 'POST' });
      setPaid(order);
    } catch (err) {
      setProblem(message(err));
    } finally {
      setBusy(false);
    }
  };

  if (paid)
    return (
      <Modal title="Bill saved" onClose={onDone}>
        <div className="flex flex-col gap-3 text-[13.5px]">
          <p><span className="font-medium">{visit.contact_name}</span> · bill {paid.number} · {inr(paid.total_paise)}</p>
          <p className="text-ink-soft">{paid.payment_status === 'paid' ? `Paid in full${mode !== 'later' ? ` by ${mode.toUpperCase()}` : ''}.` : `${inr(paid.total_paise - paid.paid_paise)} still due.`}</p>
          <div className="flex gap-2">
            {visit.contact_phone && paid.paid_paise > 0 && <WaButton phone={visit.contact_phone} text={MESSAGES.receipt(clinic, visit.contact_name, paid, mode === 'later' ? '' : mode)} label="Send receipt on WhatsApp" />}
            <button type="button" className={btn.dark} onClick={onDone}>Done</button>
          </div>
        </div>
      </Modal>
    );
  return (
    <Modal title={bill ? `Collect from ${visit.contact_name}` : `Bill ${visit.contact_name}`} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <Problem text={problem} />
        {!bill && <p className="text-[13px] text-ink-soft">Consultation with {doctor?.name ?? 'the doctor'}</p>}
        <Field label={bill ? `Amount (₹), ${inr(due)} due` : 'Fee (₹)'}>
          <input value={rupees} onChange={(e) => setRupees(e.target.value)} inputMode="decimal" className={`${inputCls} num`} />
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium">Paid by</legend>
          <div className="flex flex-wrap gap-1.5">
            {MODES.filter(([m]) => !bill || m !== 'later').map(([m, label]) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                className={`rounded-[8px] border px-3 py-1.5 text-[13px] ${mode === m ? 'border-ink bg-ink text-white' : 'border-line bg-surface hover:bg-paper'}`}>{label}</button>
            ))}
          </div>
        </fieldset>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
          <button type="submit" className={btn.primary} disabled={busy}>{busy ? 'Saving…' : mode === 'later' ? 'Save bill' : 'Save and take payment'}</button>
        </div>
      </form>
    </Modal>
  );
}
