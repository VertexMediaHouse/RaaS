/** The doctor's home: today's patients, new leads, money in and due, follow-ups, approvals. */
import { type ReactNode, useState } from 'react';
import { type Deal, api, currentTenant, currentUserId, useList } from '../../api';
import { ago, inr, time } from '../../format';
import { ErrorNote, PageHeader } from '../../ui';
import { type Bill, type Visit, LIVE, addDays, localDay, queue } from './clinic';
import { Problem, VisitPill, useDoctors } from './parts';

type Approval = { id: string; kind: string; title: string; status: string; created_at: string };

export default function Home() {
  const today = localDay();
  const visits = useList<Visit>(`/booking/bookings?from=${today}&to=${today}&limit=500`, 30000);
  const tomorrow = useList<Visit>(`/booking/bookings?from=${addDays(today, 1)}&to=${addDays(today, 1)}&status=booked,confirmed&limit=500`);
  const leads = useList<Deal>('/crm/deals?stage=new&limit=50');
  const dues = useList<Bill>('/sales/orders?ref_type=booking.attendee&payment_status=unpaid,partial&status=confirmed,fulfilled,completed&limit=200');
  const approvals = useList<Approval>('/approvals?status=pending&limit=20');
  const docs = useDoctors();
  const [problem, setProblem] = useState<string>();

  const doneIds = (visits.data ?? []).filter((v) => v.status === 'completed').map((v) => v.id);
  const bills = useList<Bill>(doneIds.length ? `/sales/orders?ref_type=booking.attendee&ref_id=${doneIds.join(',')}&limit=500` : null);
  const me = docs.doctors.find((d) => d.user_id && d.user_id === currentUserId()); // a doctor who signs in sees their own list
  const mine = (visits.data ?? []).filter((v) => LIVE.includes(v.status) && (!me || v.resource === me.id));
  const q = queue(mine);
  const decide = (a: Approval, status: 'approved' | 'rejected') =>
    api(`/approvals/${a.id}/decide`, { method: 'POST', body: { status } }).then(() => { setProblem(undefined); approvals.reload(); }, (e: Error) => setProblem(e.message));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}`}
        sub={`${currentTenant()?.name ?? 'Your clinic'} today${me ? `, ${me.name}` : ''}`} />
      {visits.error && <ErrorNote message={visits.error} />}
      <div className="px-6 lg:px-8"><Problem text={problem} /></div>

      <div className="grid gap-4 px-6 pb-4 sm:grid-cols-2 lg:px-8 xl:grid-cols-4">
        <Tile label={me ? 'Your patients today' : 'Patients today'} value={String(mine.length)} sub={`${q.waiting.length} waiting · ${q.done.length} seen`} href="#/clinic/today" />
        <Tile label="Collected today" value={inr((bills.data ?? []).reduce((s, b) => s + b.paid_paise, 0))} sub="From today's visits" href="#/clinic/today" />
        <Tile label="Payments due" value={inr((dues.data ?? []).reduce((s, b) => s + b.total_paise - b.paid_paise, 0))} sub={`${dues.data?.length ?? 0} bills`} href="#/clinic/messages" />
        <Tile label="New leads" value={String(leads.data?.length ?? 0)} sub="Not booked yet" href="#/clinic/leads" />
      </div>

      <div className="grid items-start gap-4 px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:px-8">
        <Section title={me ? 'Your patients' : "Today's patients"} link={['Open the waiting room', '#/clinic/today']}>
          {mine.map((v) => (
            <div key={v.id} className="flex items-center gap-3 border-t border-[#EEEBE6] py-2.5 text-[13.5px]">
              <span className="num w-16 text-ink-soft">{time(v.starts_at)}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{v.contact_name}</span>
              {!me && <span className="hidden truncate text-[12.5px] text-ink-soft sm:inline">{docs.byId(v.resource)?.name}</span>}
              <VisitPill status={v.status} />
            </div>
          ))}
          {!mine.length && <p className="py-2 text-[13px] text-ink-soft">No patients booked today.</p>}
        </Section>
        <div className="flex flex-col gap-4">
          <Section title="Follow-ups" link={['Reminders', '#/clinic/messages']}>
            <p className="py-1 text-[13px]">{tomorrow.data?.length ?? 0} visits tomorrow to remind.</p>
          </Section>
          <Section title="New leads" link={['All leads', '#/clinic/leads']}>
            {leads.data?.slice(0, 5).map((d) => (
              <div key={d.id} className="flex justify-between gap-3 border-t border-[#EEEBE6] py-2 text-[13.5px]">
                <span className="truncate font-medium">{d.contact_name}</span><span className="text-[12.5px] text-ink-soft">{ago(d.updated_at)} ago</span>
              </div>
            ))}
            {leads.data?.length === 0 && <p className="py-1 text-[13px] text-ink-soft">No new leads.</p>}
          </Section>
          <Section title="Waiting for you">
            {approvals.data?.map((a) => (
              <div key={a.id} className="flex flex-col gap-1.5 border-t border-[#EEEBE6] py-2.5 text-[13.5px]">
                <span className="font-medium">{a.title}</span>
                <span className="flex gap-1.5">
                  <button type="button" className="rounded-[8px] bg-ink px-2.5 py-1 text-[12.5px] font-medium text-white" onClick={() => decide(a, 'approved')}>Approve</button>
                  <button type="button" className="rounded-[8px] border border-line px-2.5 py-1 text-[12.5px] font-medium" onClick={() => decide(a, 'rejected')}>Reject</button>
                </span>
              </div>
            ))}
            {approvals.data?.length === 0 && <p className="py-1 text-[13px] text-ink-soft">Nothing to approve.</p>}
          </Section>
        </div>
      </div>
    </div>
  );
}

const Tile = ({ label, value, sub, href }: { label: string; value: string; sub: string; href: string }) => (
  <a href={href} className="panel flex flex-col gap-1 p-4 hover:bg-paper">
    <span className="text-[12.5px] font-medium text-ink-soft">{label}</span>
    <span className="num text-[24px] font-semibold tracking-tight">{value}</span>
    <span className="text-[12px] text-ink-soft">{sub}</span>
  </a>
);

const Section = ({ title, link, children }: { title: string; link?: [string, string]; children: ReactNode }) => (
  <section className="panel flex min-w-0 flex-col p-5">
    <div className="flex items-center justify-between pb-2">
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {link && <a href={link[1]} className="text-[12.5px] font-medium text-coral">{link[0]}</a>}
    </div>
    {children}
  </section>
);
