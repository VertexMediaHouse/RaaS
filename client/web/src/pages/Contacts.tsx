import { Search, Users } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { type Contact, api, currentTenant, useList } from '../api';
import { date } from '../format';
import { Avatar, Empty, ErrorNote, Loading, PageHeader, btn } from '../ui';

const STAGE: Record<string, { label: string; color: string }> = {
  subscriber: { label: 'Subscriber', color: 'var(--stage-new)' },
  lead: { label: 'Lead', color: 'var(--stage-contacted)' },
  qualified: { label: 'Qualified', color: 'var(--stage-qualified)' },
  customer: { label: 'Customer', color: 'var(--stage-won)' },
};

export default function Contacts({ initialQuery = '' }: { initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const query = useDeferredValue(q);
  const contacts = useList<Contact>(`/contacts${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  const [asked, setAsked] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string>();
  const reviews = currentTenant()?.industry !== 'clinic'; // clinics do not ask for reviews (docs/DECISIONS.md)
  const ask = (c: Contact) => confirm(`Send ${c.name || c.phone} your Google review link on WhatsApp?`) &&
    api('/marketing/review-requests', { method: 'POST', body: { contact: c.id } })
      .then(() => { setAsked(new Set(asked).add(c.id)); setError(undefined); }, (e: Error) => setError(e.message));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader title="Contacts" sub="Every customer, once. Marketing, sales and support all add to the same record.">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
          <input
            type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone or email"
            aria-label="Search contacts" className="w-64 rounded-[9px] border border-line bg-surface py-2 pr-3 pl-9 placeholder:text-ink-faint"
          />
        </div>
      </PageHeader>
      {contacts.error && <ErrorNote message={contacts.error} />}
      {error && <ErrorNote message={error} />}
      <div className="min-h-0 flex-1 overflow-auto px-6 pb-8 lg:px-8">
        <div className="panel overflow-hidden">
          {contacts.loading && <Loading />}
          {contacts.data?.length === 0 && (
            <Empty icon={<Users className="size-5" />} title={q ? 'No contacts match' : 'No contacts yet'}>
              {q ? 'Try a phone number or part of a name.' : 'Contacts appear when customers message you.'}
            </Empty>
          )}
          {!!contacts.data?.length && (
            <table className="w-full min-w-[640px] border-collapse text-left">
              <caption className="sr-only">Contacts</caption>
              <thead className="sticky top-0 bg-surface text-xs text-ink-soft">
                <tr className="border-b border-line">
                  <th className="px-5 py-3 font-medium">Customer <span className="num text-ink-faint">({contacts.data.length})</span></th>
                  <th className="px-5 py-3 font-medium">Phone</th>
                  <th className="px-5 py-3 font-medium">Email</th>
                  <th className="px-5 py-3 font-medium">Stage</th>
                  <th className="px-5 py-3 text-right font-medium">Added</th>
                  {reviews && <th className="px-5 py-3"><span className="sr-only">Google review</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {contacts.data.map((c) => {
                  const st = STAGE[c.lifecycle_stage] ?? { label: c.lifecycle_stage, color: 'var(--ink-faint)' };
                  return (
                    <tr key={c.id} className="hover:bg-paper/70">
                      <td className="px-5 py-3"><span className="flex items-center gap-3"><Avatar name={c.name} size={32} /><span className="font-medium">{c.name}</span></span></td>
                      <td className="num px-5 py-3 text-ink-soft">{c.phone}</td>
                      <td className="px-5 py-3 text-ink-soft">{c.email || <span className="text-ink-faint">Not given</span>}</td>
                      <td className="px-5 py-3">
                        <span className="inline-flex items-center gap-1.5 text-[13px]"><span className="size-2 rounded-full" style={{ background: st.color }} />{st.label}</span>
                      </td>
                      <td className="num px-5 py-3 text-right text-ink-soft">{date(c.created_at)}</td>
                      {reviews && (
                        <td className="px-5 py-3 text-right">
                          {asked.has(c.id)
                            ? <span role="status" className="text-[12.5px] text-success">Review link queued on WhatsApp</span>
                            : <button type="button" className={btn.ghost} onClick={() => ask(c)}>Ask for a review</button>}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
