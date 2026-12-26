import { BookCheck, Check, Undo2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { type Contact, api, useApi, useList } from '../../api';
import { date, inr } from '../../format';
import { FormError, Panel, downloadCsv, iso, plural, today, useMembers, useRun } from '../../kit';
import { Empty, ErrorNote, Field, Loading, PageHeader, btn, inputCls } from '../../ui';
import { type Account, type BooksSettings, type JournalEntry } from './shared';

const SOURCE: Record<string, string> = {
  'accounting.document': 'Invoice or bill', 'accounting.payment': 'Payment', 'hrms.payrollrun': 'Payroll',
};
const amount = (e: JournalEntry) => e.lines.reduce((n, l) => n + l.debit_paise, 0);

export default function CaReview() {
  const queue = useList<JournalEntry>('/accounting/journal-entries?review=1&limit=500');
  const accounts = useList<Account>('/accounting/accounts?limit=200');
  const { name } = useMembers();
  const [openId, setOpenId] = useState<string>();
  const { run, busy, error } = useRun(queue.reload);
  const rows = queue.data ?? [];
  const accountName = (id: string) => accounts.data?.find((a) => a.id === id)?.name ?? 'Account';

  const approve = (ids: string[]) => run(() => Promise.all(ids.map((id) => api(`/accounting/journal-entries/${id}/review`, { method: 'POST' }))));
  const reverse = (e: JournalEntry) => {
    if (!confirm(`Post a reversing entry for ${e.number} dated today? The original stays in the books.`)) return;
    run(async () => {
      await api(`/accounting/journal-entries/${e.id}/reverse`, { method: 'POST', body: { on: today() } });
      await api(`/accounting/journal-entries/${e.id}/review`, { method: 'POST' });
    });
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Review entries" breadcrumb="Accounts · CA review" sub="What your team and RaaS posted to the books. Check each once; reverse a mistake.">
        <button type="button" className={btn.primary} disabled={busy || !rows.length} onClick={() => approve(rows.map((e) => e.id))}>
          <Check className="size-4" />Approve all{rows.length ? ` (${rows.length})` : ''}
        </button>
      </PageHeader>
      {queue.error && <ErrorNote message={queue.error} />}
      {!queue.data ? !queue.error && <Loading /> : (
        <div className="grid items-start gap-5 px-6 lg:px-8 xl:grid-cols-[3fr_2fr]">
          <Panel title="Waiting for review" right={<span>{plural(rows.length, 'entry', 'entries')}</span>} flush>
            <div className="px-5"><FormError message={error} /></div>
            {rows.length ? (
              <ul className="divide-y divide-line">
                {rows.map((e) => (
                  <li key={e.id} className="px-5 py-3 text-[13px]">
                    <div className="flex items-center gap-3">
                      <button type="button" className="min-w-0 flex-1 text-left" aria-expanded={openId === e.id} onClick={() => setOpenId(openId === e.id ? undefined : e.id)}>
                        <p className="truncate font-medium">{e.narration || e.number}</p>
                        <p className="text-xs text-ink-soft">
                          {e.number} · {date(e.entry_date)} · {e.reverses ? 'Reversal' : SOURCE[e.ref_type] ?? 'Manual entry'} · {e.posted_by ? `by ${name(e.posted_by, 'someone')}` : 'automatic'}
                        </p>
                      </button>
                      <span className="num font-medium">{inr(amount(e))}</span>
                      <button type="button" className={btn.ghost} disabled={busy} onClick={() => reverse(e)} aria-label={`Reverse ${e.number}`} title="Reverse"><Undo2 className="size-4" /></button>
                      <button type="button" className={btn.dark} disabled={busy} onClick={() => approve([e.id])} aria-label={`Approve ${e.number}`}>Approve</button>
                    </div>
                    {openId === e.id && (
                      <table className="num mt-3 w-full text-xs">
                        <thead className="text-ink-soft"><tr><th className="py-1 text-left font-medium">Account</th><th className="text-right font-medium">Debit</th><th className="text-right font-medium">Credit</th></tr></thead>
                        <tbody>
                          {e.lines.map((l) => (
                            <tr key={l.id} className="border-t border-line">
                              <td className="py-1.5">{accountName(l.account)}{l.description && <span className="text-ink-soft"> · {l.description}</span>}</td>
                              <td className="text-right">{l.debit_paise ? inr(l.debit_paise) : ''}</td>
                              <td className="text-right">{l.credit_paise ? inr(l.credit_paise) : ''}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </li>
                ))}
              </ul>
            ) : <Empty icon={<BookCheck className="size-5" />} title="All caught up">Entries the owner posts are reviewed already. Others land here.</Empty>}
          </Panel>
          <CaPanel />
        </div>
      )}
    </div>
  );
}

/** The CA, closing the books up to a date, and the month's journal as CSV. */
function CaPanel() {
  const settings = useApi<BooksSettings>('/accounting/settings');
  const contacts = useList<Contact>('/contacts?limit=500');
  const [f, setF] = useState({ ca: '', locked: '' });
  const [monthOf, setMonthOf] = useState(today().slice(0, 7));
  const { run, busy, error } = useRun(settings.reload);
  const s = settings.data;
  useEffect(() => { if (s) setF({ ca: s.ca_contact ?? '', locked: s.books_locked_until ?? '' }); }, [s]);
  const ca = contacts.data?.find((c) => c.id === s?.ca_contact);

  const save = (e: FormEvent) => {
    e.preventDefault();
    run(() => api('/accounting/settings', { method: 'PATCH', body: { ca_contact: f.ca || null, books_locked_until: f.locked || null } }));
  };
  const journal = () => run(async () => {
    const [y, m] = monthOf.split('-').map(Number);
    const to = iso(new Date(y, m, 0));
    downloadCsv(`journal-${monthOf}`, await api<string>(`/accounting/reports/journal.csv?from=${monthOf}-01&to=${to}`));
  });

  return (
    <div className="space-y-5">
      <Panel title="Your CA">
        {!s ? <Loading /> : (
          <form onSubmit={save} className="mt-3 space-y-3">
            {ca && <p className="text-[13px]"><span className="font-medium">{ca.name}</span><span className="block text-xs text-ink-soft">{[ca.email, ca.phone].filter(Boolean).join(' · ') || 'No email or phone saved'}</span></p>}
            <Field label="CA">
              <select value={f.ca} onChange={(e) => setF({ ...f, ca: e.target.value })} className={inputCls}>
                <option value="">None</option>
                {(contacts.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name || c.phone}</option>)}
              </select>
            </Field>
            <Field label="Books closed up to">
              <input type="date" value={f.locked} onChange={(e) => setF({ ...f, locked: e.target.value })} className={inputCls} />
            </Field>
            <p className="text-xs text-ink-soft">Nothing dated on or before this day can be added, changed or deleted. Set it once your CA has filed.</p>
            <FormError message={error} />
            <button type="submit" className={btn.dark} disabled={busy}>Save</button>
          </form>
        )}
      </Panel>
      <Panel title="Journal for your CA">
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <Field label="Month"><input type="month" value={monthOf} max={today().slice(0, 7)} onChange={(e) => setMonthOf(e.target.value)} className={inputCls} /></Field>
          <button type="button" className={btn.ghost} disabled={busy || !monthOf} onClick={journal}>Download CSV</button>
        </div>
        <p className="mt-2 text-xs text-ink-soft">Every posted entry of the month, one line per account, for Tally or your CA's software.</p>
      </Panel>
    </div>
  );
}
