/** Ready messages to patients who agreed: tomorrow's reminders and payment dues. No offers (board, "Clinics: how it works"). */
import { MessagesSquare, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { currentTenant, useApi, useList } from '../../api';
import { inr, time } from '../../format';
import { ErrorNote, Loading, PageHeader, btn } from '../../ui';
import { type Bill, type Visit, MESSAGES, addDays, localDay } from './clinic';
import { WaButton, useConsent, useDoctors } from './parts';

export default function Messages() {
  const tomorrow = addDays(localDay(), 1);
  const visits = useList<Visit>(`/booking/bookings?from=${tomorrow}&to=${tomorrow}&status=booked,confirmed&limit=500`);
  const dues = useList<Bill>('/sales/orders?ref_type=booking.attendee&payment_status=unpaid,partial&status=confirmed,fulfilled,completed&limit=200');
  const consent = useConsent();
  const docs = useDoctors();
  const clinic = currentTenant()?.name ?? 'the clinic';
  const phoneOf = (contact: string | null) => visits.data?.find((v) => v.contact === contact)?.contact_phone;

  const send = (contact: string | null, phone: string | undefined, text: string) =>
    !contact || !phone ? <span className="text-[12px] text-ink-faint">No phone</span>
      : !consent.agreed(contact) ? <span className="text-[12px] text-ink-faint">Has not agreed to WhatsApp</span>
      : <WaButton phone={phone} text={text} label="Send" />;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Messages" sub="Ready messages, sent from your WhatsApp. Only patients who agreed get them.">
        <a href="#/inbox" className={btn.ghost}><MessagesSquare className="size-4" aria-hidden />WhatsApp inbox</a>
      </PageHeader>
      {(visits.error || dues.error) && <ErrorNote message={(visits.error || dues.error)!} />}
      <div className="grid items-start gap-4 px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-8">
        <div className="flex min-w-0 flex-col gap-4">
          <Section title="Reminders for tomorrow" note={String(visits.data?.length ?? '')}>
            {visits.loading ? <Loading /> : visits.data?.map((v) => (
              <Row key={v.id} title={v.contact_name} sub={`${time(v.starts_at)} · ${docs.byId(v.resource)?.name ?? 'Doctor'}`}>
                {send(v.contact, v.contact_phone, MESSAGES.reminder(clinic, v, docs.byId(v.resource)?.name ?? 'the doctor'))}
              </Row>
            ))}
            {visits.data?.length === 0 && <p className="py-2 text-[13px] text-ink-soft">No visits booked for tomorrow.</p>}
          </Section>
          <Section title="Payments due" note={dues.data ? inr(dues.data.reduce((s, b) => s + b.total_paise - b.paid_paise, 0)) : ''}>
            {dues.loading ? <Loading /> : dues.data?.map((b) => (
              <Row key={b.id} title={b.contact_name ?? 'Walk-in'} sub={`${b.number} · ${inr(b.total_paise - b.paid_paise)} due`}>
                <DueSend bill={b} clinic={clinic} phone={phoneOf(b.contact)} send={send} />
              </Row>
            ))}
            {dues.data?.length === 0 && <p className="py-2 text-[13px] text-ink-soft">Nothing due.</p>}
          </Section>
        </div>
        <div className="flex flex-col gap-4">
          <Section title="Ready messages">
            <Template name="Visit reminder" text="Namaste {name}, a reminder of your visit with {doctor} on {date} at {time}." />
            <Template name="Receipt" text="{clinic}, receipt {number}: {amount} received on {date}. Thank you." />
            <Template name="Payment due" text="Namaste {name}, {amount} is due for bill {number}." />
            <Template name="Follow-up" text="Namaste {name}, {doctor} asked us to book your follow-up visit." />
          </Section>
          <section className="panel flex flex-col gap-2 p-5 text-[13px]">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold"><ShieldCheck className="size-4 text-success" aria-hidden />Clinic rules</h2>
            <p>No offers, discounts or review requests.</p>
            <p>Only patients who agreed get messages. Saying no is recorded and kept.</p>
            <p>RaaS never gives medical advice. Medical, price and complaint questions go to your staff.</p>
            <p className="text-ink-soft">Sending to many patients at once (health tips, clinic closed notices) needs the WhatsApp Business API. It is not switched on yet.</p>
          </section>
        </div>
      </div>
    </div>
  );
}

/** A due bill's patient may have no visit tomorrow: look up their phone from their contact. */
function DueSend({ bill, clinic, phone, send }: {
  bill: Bill; clinic: string; phone?: string; send: (contact: string | null, phone: string | undefined, text: string) => ReactNode;
}) {
  const contact = useApi<{ phone: string }>(phone || !bill.contact ? null : `/contacts/${bill.contact}`);
  return <>{send(bill.contact, phone ?? contact.data?.phone, MESSAGES.due(clinic, bill.contact_name ?? '', bill))}</>;
}

const Section = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="panel flex min-w-0 flex-col p-5">
    <div className="flex items-center justify-between pb-2">
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {note && <span className="num text-[12.5px] text-ink-soft">{note}</span>}
    </div>
    {children}
  </section>
);

const Row = ({ title, sub, children }: { title: string; sub: string; children: ReactNode }) => (
  <div className="flex items-center gap-3 border-t border-[#EEEBE6] py-2.5">
    <div className="flex min-w-0 flex-1 flex-col">
      <span className="truncate text-[14px] font-medium">{title}</span>
      <span className="text-[12.5px] text-ink-soft">{sub}</span>
    </div>
    {children}
  </div>
);

const Template = ({ name, text }: { name: string; text: string }) => (
  <div className="border-t border-[#EEEBE6] py-2.5 first-of-type:border-0">
    <p className="text-[13.5px] font-medium">{name}</p>
    <p className="text-[12.5px] text-ink-soft">{text}</p>
  </div>
);
