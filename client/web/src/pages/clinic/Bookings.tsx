/** Each doctor's day: booked visits and free times. Book, confirm, move or cancel. */
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { api, useApi, useList } from '../../api';
import { time } from '../../format';
import { Empty, ErrorNote, Loading, PageHeader, btn, inputCls } from '../../ui';
import { type Doctor, type Visit, addDays, localDay } from './clinic';
import { BookDialog, Problem, VisitPill, useDoctors } from './parts';

type Open = { doctorId?: string; slot?: string; replaces?: Visit };

export default function Bookings() {
  const [day, setDay] = useState(localDay());
  const visits = useList<Visit>(`/booking/bookings?from=${day}&to=${day}&limit=500`);
  const docs = useDoctors();
  const [open, setOpen] = useState<Open | null>(null);
  const [problem, setProblem] = useState<string>();
  const [stamp, setStamp] = useState(0); // refetches free times after a change

  const move = async (v: Visit, action: 'confirm' | 'cancel') => {
    try {
      await api(`/booking/bookings/${v.id}/${action}`, { method: 'POST' });
      setProblem(undefined);
      await visits.reload();
      setStamp((s) => s + 1);
    } catch (e) {
      setProblem((e as Error).message);
    }
  };
  const booked = () => { setOpen(null); visits.reload(); setStamp((s) => s + 1); };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Bookings" sub="Doctor-wise visits and free times. Patients booked from WhatsApp or the website appear here too.">
        <button type="button" className={btn.primary} onClick={() => setOpen({})}><Plus className="size-4" aria-hidden />Book visit</button>
      </PageHeader>
      {(visits.error || docs.error) && <ErrorNote message={(visits.error || docs.error)!} />}
      <div className="px-6 lg:px-8"><Problem text={problem} /></div>

      <div className="flex items-center gap-2 px-6 py-3 lg:px-8">
        <button type="button" aria-label="Day before" className={btn.ghost} onClick={() => setDay(addDays(day, -1))}><ChevronLeft className="size-4" /></button>
        <input type="date" aria-label="Day" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className={`${inputCls} w-auto`} />
        <button type="button" aria-label="Next day" className={btn.ghost} onClick={() => setDay(addDays(day, 1))}><ChevronRight className="size-4" /></button>
        {day !== localDay() && <button type="button" className={btn.ghost} onClick={() => setDay(localDay())}>Today</button>}
      </div>

      {docs.loading || visits.loading ? <Loading /> : !docs.doctors.length ? (
        <Empty title="No doctors yet">Add your doctors and their timings in Settings, Doctors and timings.</Empty>
      ) : (
        <div className="grid items-start gap-4 px-6 md:grid-cols-2 lg:px-8 xl:grid-cols-3">
          {docs.doctors.map((d) => (
            <DoctorDay key={`${d.id}-${day}-${stamp}`} doctor={d} day={day} visits={(visits.data ?? []).filter((v) => v.resource === d.id && v.status !== 'cancelled')}
              onBook={(slot) => setOpen({ doctorId: d.id, slot })} onMove={(v) => setOpen({ replaces: v })} onAction={move} />
          ))}
        </div>
      )}

      {open && (
        <BookDialog doctors={docs.doctors} doctorId={open.doctorId} day={day} slot={open.slot} replaces={open.replaces}
          onClose={() => setOpen(null)} onBooked={booked} />
      )}
    </div>
  );
}

function DoctorDay({ doctor, day, visits, onBook, onMove, onAction }: {
  doctor: Doctor; day: string; visits: Visit[]; onBook: (slot: string) => void; onMove: (v: Visit) => void; onAction: (v: Visit, a: 'confirm' | 'cancel') => void;
}) {
  const s = doctor.service;
  const free = useApi<{ slots: { starts_at: string }[] }>(s ? `/booking/slots?service=${s.id}&date=${day}&resource=${doctor.id}&step=${s.duration_min}` : null);
  return (
    <section className="panel flex min-w-0 flex-col gap-2 p-4">
      <h2 className="flex justify-between text-[15px] font-semibold">
        {doctor.name}<span className="num text-[12.5px] font-normal text-ink-soft">{visits.length} booked</span>
      </h2>
      {visits.map((v) => (
        <div key={v.id} className="flex flex-wrap items-center gap-2 border-t border-[#EEEBE6] py-2">
          <span className="num w-16 text-[13px] text-ink-soft">{time(v.starts_at)}</span>
          <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{v.contact_name}</span>
          <VisitPill status={v.status} />
          {(v.status === 'booked' || v.status === 'confirmed') && (
            <div className="flex w-full justify-end gap-1.5">
              {v.status === 'booked' && <button type="button" className={btn.ghost} onClick={() => onAction(v, 'confirm')}>Confirm</button>}
              <button type="button" className={btn.ghost} onClick={() => onMove(v)}>Move</button>
              <button type="button" className={btn.ghost} onClick={() => onAction(v, 'cancel')}>Cancel</button>
            </div>
          )}
        </div>
      ))}
      {!visits.length && <p className="py-1 text-[12.5px] text-ink-soft">No visits booked.</p>}
      <div className="border-t border-[#EEEBE6] pt-2">
        <p className="mb-1.5 text-[12.5px] font-medium text-ink-soft">Free times</p>
        {!s ? <p className="text-[12.5px] text-ink-soft">No consultation set up for this doctor.</p>
          : free.error ? <p className="text-[12.5px] text-danger">{free.error}</p>
          : !free.data ? <p className="text-[12.5px] text-ink-soft">Loading…</p>
          : !free.data.slots.length ? <p className="text-[12.5px] text-ink-soft">None left this day.</p>
          : (
            <div className="flex flex-wrap gap-1.5">
              {free.data.slots.map((x) => (
                <button key={x.starts_at} type="button" onClick={() => onBook(x.starts_at)} aria-label={`Book ${doctor.name} at ${time(x.starts_at)}`}
                  className="num rounded-[8px] border border-line bg-surface px-2.5 py-1 text-[12.5px] hover:bg-paper">{time(x.starts_at)}</button>
              ))}
            </div>
          )}
      </div>
    </section>
  );
}
