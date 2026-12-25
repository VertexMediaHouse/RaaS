/** One page per patient: details, WhatsApp consent, visits and bills. Medical records are not kept here (board, Phase 2). */
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { useList } from '../../api';
import { date, inr, time } from '../../format';
import { Avatar, Empty, ErrorNote, Loading, Modal, PageHeader, ToggleSwitch, btn, inputCls } from '../../ui';
import { type Bill, type Patient, type Visit, age } from './clinic';
import { BillDialog, BookDialog, NewPatient, Problem, VisitPill, useConsent, useDoctors } from './parts';

export default function Patients({ q: q0 = '' }: { q?: string }) {
  const [q, setQ] = useState(q0);
  const list = useList<Patient>(`/contacts?limit=100${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`);
  const [picked, setPicked] = useState<Patient | null>(null);
  const [adding, setAdding] = useState(false);
  const patient = picked ?? (q0 ? list.data?.[0] : undefined) ?? null;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Patients" sub="Everyone who has visited or asked. Open a patient to see their visits and bills.">
        <button type="button" className={btn.primary} onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />New patient</button>
      </PageHeader>
      {list.error && <ErrorNote message={list.error} />}
      <div className="grid items-start gap-4 px-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:px-8">
        <section className="panel flex min-w-0 flex-col gap-1 p-3">
          <div className="relative mb-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or phone" aria-label="Search patients" className={`${inputCls} pl-9`} />
          </div>
          {list.loading ? <Loading /> : list.data?.map((p) => (
            <button key={p.id} type="button" aria-current={patient?.id === p.id ? 'true' : undefined} onClick={() => setPicked(p)}
              className={`flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left ${patient?.id === p.id ? 'bg-paper' : 'hover:bg-paper'}`}>
              <Avatar name={p.name} size={30} />
              <span className="min-w-0">
                <span className="block truncate text-[13.5px] font-medium">{p.name}</span>
                <span className="block truncate text-[12px] text-ink-soft">{p.phone || 'No phone'}{age(p.custom?.dob) !== null ? ` · ${age(p.custom?.dob)} yrs` : ''}</span>
              </span>
            </button>
          ))}
          {list.data?.length === 0 && <p className="p-3 text-[13px] text-ink-soft">No patient found.</p>}
        </section>
        {patient ? <PatientPage key={patient.id} patient={patient} /> : (
          <section className="panel"><Empty title="Choose a patient">Their visits, bills and WhatsApp answer show here.</Empty></section>
        )}
      </div>
      {adding && (
        <Modal title="New patient" onClose={() => setAdding(false)}>
          <NewPatient onCancel={() => setAdding(false)} onSaved={(p) => { setAdding(false); setPicked(p); list.reload(); }} />
        </Modal>
      )}
    </div>
  );
}

function PatientPage({ patient: p }: { patient: Patient }) {
  const visits = useList<Visit>(`/booking/bookings?contact=${p.id}&limit=200`);
  const bills = useList<Bill>(`/sales/orders?contact=${p.id}&limit=200`);
  const consent = useConsent();
  const docs = useDoctors();
  const [dialog, setDialog] = useState<{ kind: 'book' } | { kind: 'collect'; bill: Bill } | null>(null);
  const [problem, setProblem] = useState<string>();
  const years = age(p.custom?.dob);
  const due = (bills.data ?? []).filter((b) => b.status !== 'cancelled').reduce((s, b) => s + b.total_paise - b.paid_paise, 0);
  const setAgreed = (yes: boolean) => consent.set(p.id, yes).then(() => setProblem(undefined), (e: Error) => setProblem(e.message));

  return (
    <section className="panel flex min-w-0 flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={p.name} size={44} />
          <div>
            <h2 className="text-[20px] font-semibold">{p.name}</h2>
            <p className="text-[13px] text-ink-soft">{[p.phone || 'No phone', years !== null && `${years} yrs`, p.custom?.gender].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <button type="button" className={btn.dark} onClick={() => setDialog({ kind: 'book' })}>Book visit</button>
      </div>
      <Problem text={problem} />
      {(visits.error || bills.error) && <p role="alert" className="text-[12.5px] text-danger">{visits.error || bills.error}</p>}

      <div className="flex items-center justify-between gap-3 rounded-[12px] bg-paper p-3.5">
        <div>
          <p className="text-[13.5px] font-medium">Reminders and receipts on WhatsApp</p>
          <p className="text-[12.5px] text-ink-soft">
            {consent.answer(p.id) === 'opted_in' ? 'Agreed.' : consent.answer(p.id) === 'opted_out' ? 'Said no. No messages go out.' : 'Not asked yet. No messages go out.'}
          </p>
        </div>
        <ToggleSwitch checked={consent.agreed(p.id)} onChange={setAgreed} label="Agreed to WhatsApp messages" />
      </div>

      <div>
        <h3 className="mb-1 text-[15px] font-semibold">Visits</h3>
        {visits.loading ? <Loading /> : [...(visits.data ?? [])].reverse().map((v) => (
          <div key={v.id} className="flex items-center gap-3 border-t border-[#EEEBE6] py-2 text-[13.5px]">
            <span className="num w-36 text-ink-soft">{date(v.starts_at)}, {time(v.starts_at)}</span>
            <span className="min-w-0 flex-1 truncate">{docs.byId(v.resource)?.name ?? 'Doctor'}</span>
            <VisitPill status={v.status} />
          </div>
        ))}
        {visits.data?.length === 0 && <p className="py-2 text-[13px] text-ink-soft">No visits yet.</p>}
      </div>

      <div>
        <h3 className="mb-1 flex justify-between text-[15px] font-semibold">Bills{due > 0 && <span className="num text-[13px] font-medium text-danger">{inr(due)} due</span>}</h3>
        {bills.data?.map((b) => (
          <div key={b.id} className="flex items-center gap-3 border-t border-[#EEEBE6] py-2 text-[13.5px]">
            <span className="num w-36 text-ink-soft">{date(b.created_at)}</span>
            <span className="min-w-0 flex-1 truncate">{b.number}</span>
            <span className="num">{inr(b.total_paise)}</span>
            {b.status === 'cancelled' ? <span className="text-[12px] text-ink-faint">Cancelled</span>
              : b.payment_status === 'paid' ? <span className="text-[12px] font-medium text-success">Paid</span>
              : <button type="button" className={btn.ghost} onClick={() => setDialog({ kind: 'collect', bill: b })}>Collect {inr(b.total_paise - b.paid_paise)}</button>}
          </div>
        ))}
        {bills.data?.length === 0 && <p className="py-2 text-[13px] text-ink-soft">No bills yet.</p>}
      </div>

      {dialog?.kind === 'book' && (
        <BookDialog doctors={docs.doctors} patient={p} onClose={() => setDialog(null)} onBooked={() => { setDialog(null); visits.reload(); }} />
      )}
      {dialog?.kind === 'collect' && (
        <BillDialog visit={{ id: dialog.bill.ref_id ?? '', contact: p.id, contact_name: p.name, contact_phone: p.phone }} bill={dialog.bill}
          onClose={() => setDialog(null)} onDone={() => { setDialog(null); bills.reload(); }} />
      )}
    </section>
  );
}
