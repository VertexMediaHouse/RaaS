/** Setup: doctors, their fee, visit length and timings. A doctor = booking resource + consultation service + item (the fee). */
import { Plus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api } from '../../api';
import { inr } from '../../format';
import { Empty, ErrorNote, Field, Loading, Modal, PageHeader, btn, inputCls } from '../../ui';
import { type Doctor, WEEKDAYS, hoursLabel } from './clinic';
import { Problem, useDoctors } from './parts';

export default function Doctors() {
  const docs = useDoctors();
  const [editing, setEditing] = useState<Doctor | 'new' | null>(null);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Doctors and timings" sub="Who sees patients, their fee, how long a visit takes and when they sit. Bookings use these times.">
        <a href="#/team" className={btn.ghost}>Staff and roles</a>
        <button type="button" className={btn.primary} onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden />Add doctor</button>
      </PageHeader>
      {docs.error && <ErrorNote message={docs.error} />}
      {docs.loading ? <Loading /> : (
        <section className="panel mx-6 flex flex-col p-5 lg:mx-8">
          {docs.doctors.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center gap-3 border-t border-[#EEEBE6] py-3 first-of-type:border-0">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14px] font-medium">{d.name}</span>
                <span className="text-[12.5px] text-ink-soft">
                  {d.item ? inr(d.item.sale_price_paise) : 'No fee'} · {d.service ? `${d.service.duration_min} min visits` : 'No consultation'} · {hoursLabel(d.hours)}
                </span>
              </div>
              <button type="button" className={btn.ghost} onClick={() => setEditing(d)}>Edit</button>
            </div>
          ))}
          {!docs.doctors.length && <Empty title="No doctors yet">Add each doctor with their fee and timings.</Empty>}
        </section>
      )}
      {editing && <DoctorDialog doctor={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); docs.reload(); }} />}
    </div>
  );
}

const hhmm = (t?: string) => t?.slice(0, 5) ?? '';

function DoctorDialog({ doctor, onClose, onSaved }: { doctor: Doctor | null; onClose: () => void; onSaved: () => void }) {
  const spans = [...(doctor?.hours ?? [])].sort((a, b) => a.start_time.localeCompare(b.start_time));
  const first = spans.find((h) => h.start_time < '14:00');
  const second = spans.find((h) => h.start_time >= '14:00');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const days0 = doctor ? new Set(doctor.hours.map((h) => h.weekday)) : new Set([0, 1, 2, 3, 4, 5]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get('name')).trim();
    const fee = Math.round(Number(f.get('fee')) * 100);
    const minutes = Number(f.get('minutes'));
    const days = WEEKDAYS.map((_, i) => i).filter((i) => f.get(`day${i}`));
    const windows = [['m1', 'm2'], ['e1', 'e2']].map(([a, b]) => [String(f.get(a) || ''), String(f.get(b) || '')]).filter(([a, b]) => a && b);
    if (!name) return setProblem('Give the doctor’s name.');
    if (!Number.isFinite(fee) || fee < 0) return setProblem('Give the fee in rupees.');
    if (windows.some(([a, b]) => a >= b)) return setProblem('Each sitting must end after it starts.');
    setBusy(true);
    try {
      let id = doctor?.id;
      let item = doctor?.item;
      const service = doctor?.service;
      if (item) await api(`/items/${item.id}`, { method: 'PATCH', body: { name: `Consultation, ${name}`, sale_price_paise: fee } });
      else item = await api<NonNullable<Doctor['item']>>('/items', { method: 'POST', body: { name: `Consultation, ${name}`, kind: 'service', sale_price_paise: fee, category: 'Consultation' } });
      if (id) await api(`/booking/resources/${id}`, { method: 'PATCH', body: { name } });
      else id = (await api<{ id: string }>('/booking/resources', { method: 'POST', body: { name, kind: 'staff' } })).id;
      if (service) await api(`/booking/services/${service.id}`, { method: 'PATCH', body: { duration_min: minutes } });
      else await api('/booking/services', { method: 'POST', body: { item: item.id, duration_min: minutes, resource_ids: [id] } });
      // Timings: replace the rows. ponytail: delete then add, not one transaction; a failure part way leaves fewer hours, shown on the list.
      for (const h of doctor?.hours ?? []) await api(`/booking/availability/${h.id}`, { method: 'DELETE' });
      for (const weekday of days) for (const [start_time, end_time] of windows)
        await api('/booking/availability', { method: 'POST', body: { resource: id, weekday, start_time, end_time } });
      onSaved();
    } catch (err) {
      setProblem((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={doctor ? `Edit ${doctor.name}` : 'Add doctor'} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <Problem text={problem} />
        <div className="grid gap-3.5 sm:grid-cols-3">
          <Field label="Name"><input name="name" required maxLength={100} defaultValue={doctor?.name ?? 'Dr. '} className={inputCls} autoFocus /></Field>
          <Field label="Fee (₹)"><input name="fee" inputMode="decimal" required defaultValue={doctor?.item ? doctor.item.sale_price_paise / 100 : 500} className={`${inputCls} num`} /></Field>
          <Field label="Visit length">
            <select name="minutes" defaultValue={doctor?.service?.duration_min ?? 15} className={inputCls}>
              {[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </Field>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium">Days</legend>
          <div className="flex flex-wrap gap-3">
            {WEEKDAYS.map((d, i) => (
              <label key={d} className="flex items-center gap-1.5 text-[13px]">
                <input type="checkbox" name={`day${i}`} defaultChecked={days0.has(i)} className="size-4 accent-ink" />{d}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Morning sitting">
            <span className="flex items-center gap-2">
              <input name="m1" type="time" aria-label="Morning from" defaultValue={doctor ? hhmm(first?.start_time) : '10:00'} className={inputCls} />–
              <input name="m2" type="time" aria-label="Morning to" defaultValue={doctor ? hhmm(first?.end_time) : '13:00'} className={inputCls} />
            </span>
          </Field>
          <Field label="Evening sitting">
            <span className="flex items-center gap-2">
              <input name="e1" type="time" aria-label="Evening from" defaultValue={doctor ? hhmm(second?.start_time) : '17:00'} className={inputCls} />–
              <input name="e2" type="time" aria-label="Evening to" defaultValue={doctor ? hhmm(second?.end_time) : '20:00'} className={inputCls} />
            </span>
          </Field>
        </div>
        <p className="text-[12.5px] text-ink-soft">Leave a sitting empty if the doctor does not sit then. Holidays and leave: not here yet.</p>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
          <button type="submit" className={btn.dark} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}
