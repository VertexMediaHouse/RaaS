import { Mic, Phone, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type Agent, type Audience, type MarketingSummary, type Segment, useApi, useList } from '../../api';
import { when } from '../../format';
import { DemoStrip, ErrorNote, Field, Modal, PageHeader, Stat, btn, inputCls } from '../../ui';

type Call = {
  id: string; contact_name: string; contact_phone: string; direction: 'in' | 'out'; status: string; duration_s: number;
  outcome: string; summary: string; transcript: string; started_at: string | null; created_at: string;
};
const OUTCOME: Record<string, string> = { meeting_booked: 'Meeting booked', call_back: 'Call back', new_lead: 'New lead created', no_answer: 'No answer' };
const OUTCOME_TONE: Record<string, string> = { meeting_booked: 'bg-coral-soft text-coral', call_back: 'bg-indigo-soft text-indigo', new_lead: 'bg-success-soft text-success' };
const LANG: Record<string, string> = { hi: 'Hindi', en: 'English', gu: 'Gujarati' };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const Outcome = ({ c }: { c: Call }) => (
  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${OUTCOME_TONE[c.outcome] ?? 'bg-paper text-ink-soft'}`}>
    {OUTCOME[c.outcome] ?? (c.outcome || c.status)}
  </span>
);

/** Pick who to ring and see how many agreed to calls. Dialing waits for the voice provider (to verify). */
function CallList({ onClose }: { onClose: () => void }) {
  const segments = useList<Segment>('/marketing/segments?limit=200').data ?? [];
  const [segment, setSegment] = useState('');
  const reach = useApi<Audience>(`/marketing/segments/audience?channel=voice${segment ? `&segment=${segment}` : ''}`).data;
  const [queued, setQueued] = useState(false);
  return (
    <Modal title="Call a list" onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        <Field label="Who to call">
          <select value={segment} onChange={(e) => { setSegment(e.target.value); setQueued(false); }} className={inputCls}>
            <option value="">Everyone who agreed to calls</option>
            {segments.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Field>
        <p className="text-[13px]">{reach ? `${reach.agreed} of ${reach.contacts} agreed to calls${reach.opted_out ? `, ${reach.opted_out} said no` : ''}.` : 'Counting…'}</p>
        <p className="text-[12.5px] text-ink-soft">Only people who agreed get a call. <a href="#/audience" className="underline">Make a list</a></p>
        {queued && <p role="status" className="text-[13px]">Demo: no calls were placed. Calling turns on once the voice provider is verified.</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Close</button>
          <button type="button" className={btn.dark} disabled={!reach?.agreed} onClick={() => setQueued(true)}>Call {reach?.agreed ?? ''} people</button>
        </div>
      </div>
    </Modal>
  );
}

export default function AiCalls() {
  const summary = useApi<MarketingSummary>('/marketing/summary').data?.calls;
  const [outcome, setOutcome] = useState('');
  const [typed, setTyped] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(typed.trim()), 300); return () => clearTimeout(t); }, [typed]); // search once typing stops
  const calls = useList<Call>(`/marketing/calls?limit=50${outcome ? `&outcome=${outcome}` : ''}${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const agent = useList<Agent>('/marketing/agents?kind=voice').data?.[0];
  const [picked, setPicked] = useState<string>();
  const [listing, setListing] = useState(false);
  const c0 = calls.data?.find((c) => c.id === picked) ?? calls.data?.[0];
  const n = (v?: number) => (v == null ? '—' : v.toLocaleString('en-IN'));
  const total = summary ? summary.made + summary.received : 0;
  const pct = (v: number) => (summary && total ? `${Math.round((100 * v) / total)}%` : '—');

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing" title="AI calls" sub="Your calling agent rings new leads within 5 minutes, follows up old ones and reminds clients about payments.">
        <button type="button" onClick={() => setListing(true)} className={btn.ghost}><Phone className="size-4" aria-hidden /> Call a list</button>
        <a href="#/ai-training?tab=voice" className={btn.dark}><Mic className="size-4" aria-hidden /> Train agent</a>
      </PageHeader>
      <DemoStrip>No calls are placed yet. Calling turns on once the voice provider is verified. Recordings need file storage, which is not set up yet.</DemoStrip>
      <div className="space-y-5 px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Calls made" value={n(summary?.made)} sub="this month" />
          <Stat label="Connected" value={summary ? pct(summary.connected) : '—'} sub={`${n(summary?.connected)} calls answered`} />
          <Stat label="Meetings booked" value={n(summary?.meetings)} sub={summary ? `${pct(summary.meetings)} of calls` : undefined} />
          <Stat label="Minutes used" value={n(summary?.minutes)} sub="billed to your voice account" />
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section aria-labelledby="calls-log" className="panel min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4.5 pb-3.5">
              <h2 id="calls-log" className="text-[15px] font-semibold text-ink">Call log</h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-faint" aria-hidden />
                  <input
                    type="search" value={typed} onChange={(e) => { setTyped(e.target.value); setPicked(undefined); }} placeholder="Name, phone or summary"
                    aria-label="Search calls" className="h-9 w-52 rounded-full border border-line bg-surface pr-3 pl-8 text-[13px] placeholder:text-ink-faint"
                  />
                </div>
                <label className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px]">
                  <span className="text-ink-soft">Outcome</span>
                  <select value={outcome} onChange={(e) => { setOutcome(e.target.value); setPicked(undefined); }} className="bg-transparent">
                    <option value="">All</option>
                    {Object.entries(OUTCOME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
              </div>
            </div>
            {calls.error && <div className="px-5 pb-4"><ErrorNote message={calls.error} /></div>}
            {calls.data?.length === 0 && <p className="px-5 pb-4.5 text-[13px] text-ink-soft">{q || outcome ? 'No calls match.' : 'No calls yet.'}</p>}
            {!!calls.data?.length && (
              <div className="overflow-x-auto">
                <table className="t min-w-[680px]">
                  <thead>
                    <tr>
                      <th scope="col">Lead</th><th scope="col">Call</th><th scope="col" className="text-right">Duration</th>
                      <th scope="col">Outcome</th><th scope="col">Language</th><th scope="col">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calls.data.map((c) => (
                      <tr key={c.id} aria-selected={c.id === c0?.id} className={c.id === c0?.id ? 'bg-paper' : ''}>
                        <th scope="row" className="font-medium">
                          <button type="button" onClick={() => setPicked(c.id)} className="text-left hover:underline">{c.contact_name || c.contact_phone}</button>
                          <span className="num block text-xs font-normal text-ink-soft">{c.contact_phone}</span>
                        </th>
                        <td>{c.direction === 'in' ? 'Inbound' : 'Outbound'}</td>
                        <td className="num text-right">{mmss(c.duration_s)}</td>
                        <td><Outcome c={c} /></td>
                        <td>{c.status === 'completed' ? (LANG[agent?.language ?? ''] ?? '—') : '—'}</td>
                        <td>{when(c.started_at ?? c.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <div className="space-y-4">
            {c0 && (
              <section aria-labelledby="calls-one" className="panel space-y-3.5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id="calls-one" className="text-[15px] font-semibold text-ink">{c0.contact_name || c0.contact_phone} · {mmss(c0.duration_s)}</h2>
                  <Outcome c={c0} />
                </div>
                {c0.transcript && <p className="text-[13px] leading-relaxed whitespace-pre-line">{c0.transcript}</p>}
                <div className="space-y-1 rounded-[10px] border border-line px-3.5 py-3">
                  <p className="text-xs font-semibold text-ink">Summary</p>
                  <p className="text-[13px] leading-relaxed text-ink">{c0.summary || 'No summary for this call.'}</p>
                </div>
              </section>
            )}
            <section aria-labelledby="calls-agent" className="panel space-y-3.5 p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 id="calls-agent" className="text-[15px] font-semibold text-ink">{agent ? `Agent: ${agent.name}` : 'No calling agent yet'}</h2>
                <a href="#/ai-training?tab=voice" className="text-xs font-medium text-ink underline">{agent ? 'Edit' : 'Set it up'}</a>
              </div>
              {agent && (
                <dl className="grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-2.5 text-[13px]">
                  <dt className="text-ink-soft">Tone</dt><dd>{agent.tone || '—'}</dd>
                  <dt className="text-ink-soft">Language</dt><dd>{LANG[agent.language] ?? agent.language}</dd>
                  <dt className="text-ink-soft">Status</dt><dd>{agent.enabled ? 'On' : 'Off: calls start once the voice provider is verified'}</dd>
                  <dt className="text-ink-soft">Script</dt><dd>{agent.instructions || '—'}</dd>
                </dl>
              )}
            </section>
          </div>
        </div>
      </div>
      {listing && <CallList onClose={() => setListing(false)} />}
    </div>
  );
}
