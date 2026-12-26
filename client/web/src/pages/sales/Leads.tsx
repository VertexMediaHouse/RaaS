import { Download, KanbanSquare, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { type Deal, api, sourceChannel, useList } from '../../api';
import { ago, inr, shortDate } from '../../format';
import { Card, Chip, DataTable, FilterSelect, FormError, downloadCsv, iso, plural, td, tdNum, today, useMembers, useRun } from '../../kit';
import { CHANNEL_LABEL, Empty, ErrorNote, Loading, PageHeader, StagePill, btn, inputAutoCls, inputCls } from '../../ui';
import type { Task } from '../Tasks';
import NewLead from './NewLead';

type Row = Deal & { stage_kind?: string };
const SCORE_TONE = { hot: 'bad', warm: 'warn', cold: 'plain' } as const;
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };

export default function Leads() {
  // ponytail: the newest 500 deals, filtered here; server-side filters when a business has more.
  const deals = useList<Row>('/crm/deals?limit=500');
  const tasks = useList<Task & { contact: string | null }>('/tasks/tasks?open=1&limit=500');
  const { members, name } = useMembers();
  const [f, setF] = useState({ q: '', stage: 'open', source: '', owner: '', score: '', created: '' });
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [assignTo, setAssignTo] = useState('');
  const [adding, setAdding] = useState(false);
  const { run, busy, error } = useRun(deals.reload);
  const set = (k: keyof typeof f) => (v: string) => { setF({ ...f, [k]: v }); setPicked(new Set()); };

  const all = deals.data ?? [];
  const open = all.filter((d) => d.stage_kind !== 'won' && d.stage_kind !== 'lost');
  /** The earliest open task per contact: the next follow-up. */
  const followUp = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of tasks.data ?? []) if (t.contact && t.due_at && (!m.has(t.contact) || t.due_at < m.get(t.contact)!)) m.set(t.contact, t.due_at);
    return m;
  }, [tasks.data]);
  const dueToday = (d: Deal) => { const at = followUp.get(d.contact); return !!at && iso(new Date(at)) <= today(); };

  const rows = all.filter((d) => {
    const q = f.q.trim().toLowerCase();
    return (!q || `${d.contact_name} ${d.contact_phone} ${d.title}`.toLowerCase().includes(q))
      && (!f.stage || (f.stage === 'open' || f.stage === 'due' ? open.includes(d) : d.stage_kind === f.stage))
      && (!f.source || sourceChannel(d.source) === f.source)
      && (!f.owner || (f.owner === 'none' ? !d.owner_user_id : d.owner_user_id === f.owner))
      && (!f.score || (f.score === 'none' ? !d.score : d.score === f.score))
      && (!f.created || iso(new Date(d.created_at ?? d.updated_at)) >= daysAgo(Number(f.created)))
      && (f.stage !== 'due' || dueToday(d));
  });
  const sources = [...new Set(all.map((d) => sourceChannel(d.source)))];

  const assign = () => run(() => Promise.all([...picked].map((id) =>
    api(`/crm/deals/${id}`, { method: 'PATCH', body: { owner_user_id: assignTo || null } })))).then((ok) => ok && setPicked(new Set()));
  const csv = () => downloadCsv('leads', [
    ['Name', 'Phone', 'Interested in', 'Source', 'Stage', 'Score', 'Owner', 'Value (₹)', 'Created', 'Next follow-up'],
    ...rows.map((d) => [d.contact_name, d.contact_phone, d.title, CHANNEL_LABEL[sourceChannel(d.source)] ?? d.source, d.stage, d.score,
      name(d.owner_user_id), d.value_paise / 100, d.created_at?.slice(0, 10), followUp.get(d.contact)?.slice(0, 10)]),
  ]);
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; });

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Leads" breadcrumb="Sales" sub="Every enquiry, who owns it and what happens next.">
        <a href="#/pipeline" className={btn.ghost}><KanbanSquare className="size-4" />Board</a>
        <button type="button" className={btn.ghost} onClick={csv} disabled={!rows.length}><Download className="size-4" />Export</button>
        <button type="button" className={btn.primary} onClick={() => setAdding(true)}><Plus className="size-4" />Add lead</button>
      </PageHeader>
      {deals.error && <ErrorNote message={deals.error} />}
      {!deals.data ? !deals.error && <Loading /> : (
        <div className="space-y-5 px-6 lg:px-8">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Card label="Open leads" value={open.length}><span>{plural(all.length, 'lead')} in all</span></Card>
            <Card label="New today" value={all.filter((d) => d.created_at?.slice(0, 10) === today()).length} />
            <Card label="Hot" value={open.filter((d) => d.score === 'hot').length}><span>scored hot, still open</span></Card>
            <Card label="Unassigned" value={open.filter((d) => !d.owner_user_id).length}><span>open, no owner yet</span></Card>
            <Card label="Follow-ups due" value={open.filter(dueToday).length}><span>today or overdue, from Tasks</span></Card>
          </div>

          <section className="panel overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
              <input type="search" aria-label="Search leads" placeholder="Name, phone or need" value={f.q} onChange={(e) => set('q')(e.target.value)}
                className={`${inputCls} max-w-56`} />
              <FilterSelect label="Stage" value={f.stage} onChange={set('stage')}
                options={[['open', 'Open'], ['', 'All'], ['won', 'Won'], ['lost', 'Lost'], ['due', 'Follow-up due']]} />
              <FilterSelect label="Source" value={f.source} onChange={set('source')}
                options={[['', 'All'], ...sources.map((s): [string, string] => [s, CHANNEL_LABEL[s] ?? s])]} />
              <FilterSelect label="Owner" value={f.owner} onChange={set('owner')}
                options={[['', 'All'], ['none', 'Unassigned'], ...members.map((m): [string, string] => [m.user_id, name(m.user_id)])]} />
              <FilterSelect label="Score" value={f.score} onChange={set('score')}
                options={[['', 'All'], ['hot', 'Hot'], ['warm', 'Warm'], ['cold', 'Cold'], ['none', 'Not scored']]} />
              <FilterSelect label="Created" value={f.created} onChange={set('created')}
                options={[['', 'Any time'], ['0', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days']]} />
              {picked.size > 0 && (
                <span className="ml-auto inline-flex items-center gap-2 text-xs">
                  <span className="font-medium">{picked.size} selected</span>
                  <select aria-label="Assign to" value={assignTo} onChange={(e) => setAssignTo(e.target.value)} className={inputAutoCls}>
                    <option value="">Nobody</option>
                    {members.map((m) => <option key={m.user_id} value={m.user_id}>{name(m.user_id)}</option>)}
                  </select>
                  <button type="button" className={btn.dark} disabled={busy} onClick={assign}>Assign selected</button>
                </span>
              )}
            </div>
            {error && <div className="px-5 pt-3"><FormError message={error} /></div>}
            {rows.length ? (
              <DataTable head={['', 'Lead', 'Interested in', 'Source', 'Stage', 'Score', 'Owner', '>Value', 'Last activity', 'Follow-up']} minWidth={1000}>
                {rows.map((d) => {
                  const fu = followUp.get(d.contact);
                  return (
                    <tr key={d.id} className={picked.has(d.id) ? 'bg-paper' : ''}>
                      <td className={`${td} w-8`}><input type="checkbox" aria-label={`Select ${d.contact_name}`} checked={picked.has(d.id)} onChange={() => toggle(d.id)} /></td>
                      <td className={td}><p className="font-medium text-ink">{d.contact_name}</p><p className="num text-xs text-ink-soft">{d.contact_phone}</p></td>
                      <td className={`${td} max-w-56 truncate`}>{d.title}</td>
                      <td className={td}>{CHANNEL_LABEL[sourceChannel(d.source)] ?? d.source}</td>
                      <td className={td}><StagePill stage={d.stage} /></td>
                      <td className={td}>{d.score ? <Chip tone={SCORE_TONE[d.score]}>{d.score}</Chip> : <span className="text-ink-soft">–</span>}</td>
                      <td className={td}>{name(d.owner_user_id)}</td>
                      <td className={tdNum}>{d.value_paise ? inr(d.value_paise) : '–'}</td>
                      <td className={`${td} text-ink-soft`}>{ago(d.updated_at)} ago</td>
                      <td className={td}>{fu ? <Chip tone={iso(new Date(fu)) <= today() ? 'warn' : 'plain'}>{shortDate(fu)}</Chip> : <span className="text-ink-soft">–</span>}</td>
                    </tr>
                  );
                })}
              </DataTable>
            ) : <Empty title="No leads match">Change the filters, or add a lead by hand.</Empty>}
          </section>
        </div>
      )}
      {adding && <NewLead onClose={() => setAdding(false)} onDone={() => { setAdding(false); deals.reload(); }} />}
    </div>
  );
}
