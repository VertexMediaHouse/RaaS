import { BookCheck, Download, Plus, UserRound, Wallet } from 'lucide-react';
import { useState } from 'react';
import { type Contact, api, useApi, useList } from '../../api';
import { date, inr, inrCompact, shortDate } from '../../format';
import { Card, Cards, Chip, DataTable, Delta, PERIODS, type PeriodName, Panel, downloadCsv, periodRange, plural, rangeQuery, td, tdNum, useRun } from '../../kit';
import { Empty, ErrorNote, Loading, PageHeader, SegmentedTabs, btn } from '../../ui';
import { type AccountsSummary, type BooksSettings, type Doc, RecordPayment, isSale, late } from './shared';

const SIDES = ['To receive', 'To pay'] as const;
const month = (m: string) => new Date(`${m}-01T00:00`).toLocaleString('en-IN', { month: 'short' });

export default function Overview() {
  const [period, setPeriod] = useState<PeriodName>('This month');
  const range = periodRange(period);
  const s = useApi<AccountsSummary>(`/accounting/summary?${rangeQuery(range)}`);
  const open = useList<Doc>('/accounting/documents?open=1&limit=500');
  const settings = useApi<BooksSettings>('/accounting/settings');
  const ca = useApi<Contact>(settings.data?.ca_contact ? `/contacts/${settings.data.ca_contact}` : null);
  const [side, setSide] = useState<(typeof SIDES)[number]>('To receive');
  const [paying, setPaying] = useState<string>(); // a document id, '' = pick one
  const csv = useRun();
  const d = s.data;

  const owed = (open.data ?? []).filter((x) => x.kind === 'sales_invoice' || x.kind === 'purchase_bill' || x.kind === 'expense');
  const rows = owed.filter((x) => isSale(x) === (side === 'To receive')).sort((a, b) => (a.due_on ?? a.issued_on).localeCompare(b.due_on ?? b.issued_on));
  const top = Math.max(1, ...(d?.by_month ?? []).flatMap((m) => [m.in_paise, m.out_paise]));
  const before = d && `${shortDate(d.previous.from)}–${shortDate(d.previous.to)}`;
  const reload = () => Promise.all([s.reload(), open.reload()]);
  const journal = () => csv.run(async () => downloadCsv('journal', await api<string>(`/accounting/reports/journal.csv?${rangeQuery(range)}`)));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Accounts" breadcrumb="Accounts" sub="Money in, money out and who owes you, from your invoices, bills and payments.">
        <SegmentedTabs options={PERIODS} value={period} onChange={setPeriod} />
        <button type="button" className={btn.primary} onClick={() => setPaying('')} disabled={!owed.length}><Plus className="size-4" />Record payment</button>
      </PageHeader>
      {s.error && <ErrorNote message={s.error} />}
      {!d ? !s.error && <Loading /> : (
        <div className="space-y-5 px-6 lg:px-8">
          <Cards>
            <Card label={period === 'This month' ? 'Received this month' : `Received, ${period.toLowerCase()}`} value={inrCompact(d.moved.in)}>
              <Delta now={d.moved.in} before={d.moved_before.in} unit="%" better="up" vs={before} none={`nothing received ${before}`} />
            </Card>
            <Card label="To receive" value={inrCompact(d.receivable.due_paise)}>
              {d.receivable.overdue > 0 && <Chip tone="bad">{d.receivable.overdue} overdue</Chip>}
              <span>{plural(d.receivable.documents, 'invoice')}</span>
            </Card>
            <Card label="To pay" value={inrCompact(d.payable.due_paise)}>
              {d.payable.overdue > 0 && <Chip tone="bad">{d.payable.overdue} overdue</Chip>}
              <span>{plural(d.payable.documents, 'supplier bill')}, paid out {inrCompact(d.moved.out)} {period === 'This month' ? 'this month' : 'in the period'}</span>
            </Card>
            <Card label="Cash and bank" value={inrCompact(d.cash_paise)}><span>balance in your books today</span></Card>
          </Cards>

          <Panel title={<SegmentedTabs options={SIDES} value={side} onChange={setSide} />} right={<a className="font-medium text-ink underline" href="#/invoices">All invoices</a>} flush>
            {rows.length ? (
              <DataTable head={[side === 'To receive' ? 'Client' : 'Supplier', side === 'To receive' ? 'Invoice' : 'Bill', '>Still due', 'Due', 'Late by', '']} minWidth={720}>
                {rows.map((x) => (
                  <tr key={x.id}>
                    <th scope="row" className={`${td} font-medium`}>{x.contact_name}</th>
                    <td className={td}>{x.number}<p className="text-xs text-ink-soft">{inr(x.total_paise)} total</p></td>
                    <td className={tdNum}>{inr(x.due_paise)}</td>
                    <td className={td}>{date(x.due_on ?? x.issued_on)}</td>
                    <td className={td}>{late(x) ? <Chip tone="bad">{plural(late(x), 'day')}</Chip> : <Chip>on time</Chip>}</td>
                    <td className={`${td} text-right`}><button type="button" className={btn.ghost} onClick={() => setPaying(x.id)}>Mark paid</button></td>
                  </tr>
                ))}
              </DataTable>
            ) : <Empty icon={<Wallet className="size-5" />} title={side === 'To receive' ? 'Nobody owes you money' : 'No bills to pay'}>Posted {side === 'To receive' ? 'invoices' : 'supplier bills'} with money still due show here.</Empty>}
          </Panel>

          <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
            <Panel title="Money in and out" right={<span>Last 6 months</span>}>
              <div className="mt-5 flex h-44 items-end gap-2">
                {d.by_month.map((m, n) => (
                  <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                    <div className="flex h-full items-end gap-1">
                      <div title={`In ${inr(m.in_paise)}`} className="w-4 rounded-t bg-ink" style={{ height: `${(m.in_paise / top) * 100}%` }} />
                      <div title={`Out ${inr(m.out_paise)}`} className="w-4 rounded-t bg-coral" style={{ height: `${(m.out_paise / top) * 100}%` }} />
                    </div>
                    <span className="text-xs text-ink-soft">{month(m.month)}{n === d.by_month.length - 1 ? '*' : ''}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 flex flex-wrap gap-4 text-xs text-ink-soft">
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-ink" />In</span>
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-coral" />Out</span>
                <span>* this month so far. Payments by the date they were made.</span>
              </p>
            </Panel>

            <Panel title="Books">
              <ul className="mt-2 divide-y divide-line text-[13px]">
                <li className="flex items-center gap-3 py-3">
                  <BookCheck className="size-5 text-ink-soft" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{d.to_review ? `${plural(d.to_review, 'entry', 'entries')} to review` : 'Every entry reviewed'}</p>
                    <p className="text-xs text-ink-soft">Posted by your team or automatically, waiting for your check</p>
                  </div>
                  {d.to_review > 0 && <a className="font-medium underline" href="#/ca-review">Review</a>}
                </li>
                <li className="flex items-center gap-3 py-3">
                  <UserRound className="size-5 text-ink-soft" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{ca.data ? `CA: ${ca.data.name}` : 'No CA added'}</p>
                    <p className="text-xs text-ink-soft">
                      {settings.data?.books_locked_until ? `Books closed up to ${date(settings.data.books_locked_until)}` : 'No period closed yet'}
                    </p>
                  </div>
                  <a className="font-medium underline" href="#/ca-review">{ca.data ? 'Details' : 'Add'}</a>
                </li>
                <li className="flex items-center gap-3 py-3">
                  <Download className="size-5 text-ink-soft" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">Journal for your CA</p>
                    <p className="text-xs text-ink-soft">Every posted entry {shortDate(range.from)}–{shortDate(range.to)}, as CSV</p>
                    {csv.error && <p role="alert" className="text-xs text-danger">{csv.error}</p>}
                  </div>
                  <button type="button" className={btn.ghost} disabled={csv.busy} onClick={journal}>Download</button>
                </li>
              </ul>
            </Panel>
          </div>
        </div>
      )}
      {paying !== undefined && (
        <RecordPayment docs={paying ? owed.filter((x) => x.id === paying) : owed} onClose={() => setPaying(undefined)} onDone={() => { setPaying(undefined); reload(); }} />
      )}
    </div>
  );
}
