/** People who asked (WhatsApp, Google, website) and have not visited yet: new, booked, lost. CRM deals in the clinic's words. */
import { MessagesSquare } from 'lucide-react';
import { useState } from 'react';
import { type Deal, api, useList } from '../../api';
import { ago } from '../../format';
import { ErrorNote, Loading, PageHeader, btn } from '../../ui';
import { BookDialog, Problem, useDoctors } from './parts';

// Stage keys -> clinic columns. Booking a visit moves a lead to qualified ("Booked").
const COLUMNS = [['New', ['new', 'contacted']], ['Booked', ['qualified', 'won']], ['Lost', ['lost']]] as const;
const SOURCE: Record<string, string> = { whatsapp: 'WhatsApp', 'marketing:google_ads': 'Google Ads', website: 'Website', google: 'Google' };
const sourceLabel = (s: string) => SOURCE[s] ?? SOURCE[s.split(':')[0]] ?? (s || 'Other');

export default function Leads() {
  const deals = useList<Deal>('/crm/deals?limit=500');
  const docs = useDoctors();
  const [booking, setBooking] = useState<Deal | null>(null);
  const [problem, setProblem] = useState<string>();

  const stage = async (d: Deal, to: string) => {
    try {
      await api(`/crm/deals/${d.id}`, { method: 'PATCH', body: { stage: to } });
      setProblem(undefined);
      await deals.reload();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Leads" sub="New enquiries from WhatsApp, Google and your website. Book them a visit, or mark them lost.">
        <a href="#/inbox" className={btn.ghost}><MessagesSquare className="size-4" aria-hidden />WhatsApp inbox</a>
      </PageHeader>
      {deals.error && <ErrorNote message={deals.error} />}
      <div className="px-6 lg:px-8"><Problem text={problem} /></div>
      {deals.loading ? <Loading /> : (
        <div className="grid items-start gap-4 px-6 md:grid-cols-3 lg:px-8">
          {COLUMNS.map(([label, keys]) => {
            const col = (deals.data ?? []).filter((d) => (keys as readonly string[]).includes(d.stage));
            return (
              <section key={label} className="panel flex min-w-0 flex-col gap-2 p-4">
                <h2 className="flex justify-between text-[15px] font-semibold">{label}<span className="num text-[12.5px] font-normal text-ink-soft">{col.length}</span></h2>
                {col.map((d) => (
                  <article key={d.id} className="flex flex-col gap-2 rounded-[12px] border border-line bg-surface p-3">
                    <div>
                      <p className="truncate text-[14px] font-medium">{d.contact_name}</p>
                      <p className="text-[12.5px] text-ink-soft">{d.contact_phone || 'No phone'} · {sourceLabel(d.source)} · {ago(d.updated_at)} ago</p>
                    </div>
                    {label === 'New' && (
                      <div className="flex gap-1.5">
                        <button type="button" className={btn.dark} onClick={() => setBooking(d)}>Book visit</button>
                        <button type="button" className={btn.ghost} onClick={() => stage(d, 'lost')}>Lost</button>
                      </div>
                    )}
                    {label === 'Lost' && <button type="button" className={`${btn.ghost} self-start`} onClick={() => stage(d, 'new')}>Reopen</button>}
                  </article>
                ))}
                {!col.length && <p className="py-2 text-[12.5px] text-ink-soft">None.</p>}
              </section>
            );
          })}
        </div>
      )}
      {booking && (
        <BookDialog doctors={docs.doctors} patient={{ id: booking.contact, name: booking.contact_name, phone: booking.contact_phone }}
          onClose={() => setBooking(null)} onBooked={() => { const d = booking; setBooking(null); stage(d, 'qualified'); }} />
      )}
    </div>
  );
}
