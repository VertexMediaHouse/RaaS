/** The front desk's day: coming, waiting, with the doctor, done. Walk-ins, bills, receipts on WhatsApp. */
import { Plus, UserPlus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { api, currentTenant, useList } from '../../api';
import { inr, time } from '../../format';
import { ErrorNote, Loading, PageHeader, btn } from '../../ui';
import { type Bill, type Visit, LIVE, MESSAGES, addDays, localDay, queue, tokens } from './clinic';
import { BillDialog, BookDialog, Problem, VisitPill, WaButton, useDoctors } from './parts';

export default function Today() {
  const day = localDay();
  const visits = useList<Visit>(`/booking/bookings?from=${day}&to=${day}&limit=500`, 20000);
  const docs = useDoctors();
  const [doctor, setDoctor] = useState('all');
  const [dialog, setDialog] = useState<{ kind: 'walk-in' | 'book' } | { kind: 'bill' | 'next'; visit: Visit; bill?: Bill } | null>(null);
  const [problem, setProblem] = useState<string>();

  const all = visits.data ?? [];
  const shown = all.filter((v) => doctor === 'all' || v.resource === doctor);
  const q = queue(shown);
  const token = tokens(all);
  const doneIds = all.filter((v) => v.status === 'completed').map((v) => v.id);
  const bills = useList<Bill>(doneIds.length ? `/sales/orders?ref_type=booking.attendee&ref_id=${doneIds.join(',')}&limit=500` : null, 20000);
  const billOf = (v: Visit) => bills.data?.find((b) => b.ref_id === v.id && b.status !== 'cancelled');
  const collected = (bills.data ?? []).reduce((s, b) => s + b.paid_paise, 0);
  const clinic = currentTenant()?.name ?? 'the clinic';

  const move = async (v: Visit, action: string) => {
    try {
      const after = await api<Visit>(`/booking/bookings/${v.id}/${action}`, { method: 'POST' });
      setProblem(undefined);
      await visits.reload();
      if (action === 'complete') setDialog({ kind: 'bill', visit: after });
    } catch (e) {
      setProblem((e as Error).message);
    }
  };
  const closed = () => { setDialog(null); visits.reload(); bills.reload(); };

  const card = (v: Visit, actions: ReactNode) => (
    <article key={v.id} className="flex flex-col gap-2 rounded-[12px] border border-line bg-surface p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-medium">
            <span className="num mr-1.5 rounded-[6px] bg-paper px-1.5 py-0.5 text-[11.5px] text-ink-soft">#{token[v.id]}</span>{v.contact_name}
          </p>
          <p className="text-[12.5px] text-ink-soft">{time(v.starts_at)} · {docs.byId(v.resource)?.name ?? 'Doctor'}</p>
        </div>
        <VisitPill status={v.status} />
      </div>
      <div className="flex flex-wrap gap-1.5">{actions}</div>
    </article>
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Today" sub="The waiting room. Mark patients in as they arrive; bill them when the doctor is done.">
        <button type="button" className={btn.ghost} onClick={() => setDialog({ kind: 'book' })}><Plus className="size-4" aria-hidden />Book visit</button>
        <button type="button" className={btn.primary} onClick={() => setDialog({ kind: 'walk-in' })}><UserPlus className="size-4" aria-hidden />Walk-in</button>
      </PageHeader>
      {(visits.error || docs.error) && <ErrorNote message={(visits.error || docs.error)!} />}
      <div className="px-6 lg:px-8"><Problem text={problem} /></div>

      <div className="flex flex-wrap items-center gap-2 px-6 py-3 lg:px-8">
        <label className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px]">
          <span className="text-ink-soft">Doctor</span>
          <select value={doctor} onChange={(e) => setDoctor(e.target.value)} className="bg-transparent font-medium">
            <option value="all">All doctors</option>
            {docs.doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <span className="num text-[13px] text-ink-soft">
          {shown.filter((v) => LIVE.includes(v.status)).length} patients · {q.waiting.length} waiting · {q.done.length} done · {inr(collected)} collected
        </span>
      </div>

      {visits.loading ? <Loading /> : (
        <div className="grid items-start gap-4 px-6 md:grid-cols-2 lg:px-8 xl:grid-cols-4">
          <Column title="Coming" count={q.coming.length} empty="No one else booked today.">
            {q.coming.map((v) => card(v, <>
              <button type="button" className={btn.dark} onClick={() => move(v, 'check-in')}>Arrived</button>
              <button type="button" className={btn.ghost} onClick={() => move(v, 'no-show')}>No-show</button>
              <button type="button" className={btn.ghost} onClick={() => move(v, 'cancel')}>Cancel</button>
            </>))}
          </Column>
          <Column title="Waiting" count={q.waiting.length} empty="The waiting room is empty.">
            {q.waiting.map((v) => card(v, <button type="button" className={btn.dark} onClick={() => move(v, 'start')}>Send in</button>))}
          </Column>
          <Column title="With doctor" count={q.withDoctor.length} empty="No one is with a doctor.">
            {q.withDoctor.map((v) => card(v, <button type="button" className={btn.dark} onClick={() => move(v, 'complete')}>Done, bill</button>))}
          </Column>
          <Column title="Done" count={q.done.length} empty="No visits finished yet.">
            {q.done.map((v) => {
              const b = billOf(v);
              return card(v, <>
                {!b && <button type="button" className={btn.primary} onClick={() => setDialog({ kind: 'bill', visit: v })}>Bill</button>}
                {b && b.payment_status !== 'paid' && (
                  <button type="button" className={btn.dark} onClick={() => setDialog({ kind: 'bill', visit: v, bill: b })}>Collect {inr(b.total_paise - b.paid_paise)}</button>
                )}
                {b?.payment_status === 'paid' && <span className="num self-center text-[12.5px] font-medium text-success">Paid {inr(b.paid_paise)}</span>}
                {b && b.paid_paise > 0 && v.contact_phone && <WaButton phone={v.contact_phone} text={MESSAGES.receipt(clinic, v.contact_name, b, '')} label="Receipt" />}
                <button type="button" className={btn.ghost} onClick={() => setDialog({ kind: 'next', visit: v })}>Next visit</button>
              </>);
            })}
            {q.missed.length > 0 && <p className="pt-1 text-[12.5px] text-ink-soft">No-show: {q.missed.map((v) => v.contact_name).join(', ')}</p>}
          </Column>
        </div>
      )}

      {dialog?.kind === 'walk-in' && <BookDialog walkIn doctors={docs.doctors} doctorId={doctor === 'all' ? undefined : doctor} onClose={() => setDialog(null)} onBooked={closed} />}
      {dialog?.kind === 'book' && <BookDialog doctors={docs.doctors} doctorId={doctor === 'all' ? undefined : doctor} onClose={() => setDialog(null)} onBooked={closed} />}
      {dialog?.kind === 'next' && (
        <BookDialog doctors={docs.doctors} doctorId={dialog.visit.resource} day={addDays(day, 7)}
          patient={{ id: dialog.visit.contact, name: dialog.visit.contact_name, phone: dialog.visit.contact_phone }} onClose={() => setDialog(null)} onBooked={closed} />
      )}
      {dialog?.kind === 'bill' && (
        <BillDialog visit={dialog.visit} bill={dialog.bill} doctor={docs.byId(dialog.visit.resource)} onClose={() => setDialog(null)} onDone={closed} />
      )}
    </div>
  );
}

function Column({ title, count, empty, children }: { title: string; count: number; empty: string; children: ReactNode }) {
  return (
    <section className="panel flex min-w-0 flex-col gap-2 p-4">
      <h2 className="flex justify-between text-[15px] font-semibold">{title}<span className="num text-[12.5px] font-normal text-ink-soft">{count}</span></h2>
      {children}
      {!count && <p className="py-2 text-[12.5px] text-ink-soft">{empty}</p>}
    </section>
  );
}
