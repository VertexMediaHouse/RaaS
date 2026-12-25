import { Mail, Plus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { type ChannelAccount, type MarketingSummary, api, useApi, useList } from '../../api';
import { DemoStrip, ErrorNote, Field, Modal, PageHeader, Stat, btn, inputCls } from '../../ui';

type Step = { id: string; position: number; delay_minutes: number; subject: string; body: string; stop_on_reply: boolean };
type Sequence = { id: string; name: string; trigger: string; is_active: boolean; enrolled: number; active: number; stopped: number; steps: Step[] };
const TRIGGER: Record<string, string> = { 'crm.lead_created': 'Starts when a lead comes in', 'crm.quote_sent': 'Starts when a quote is sent' };
const dayOf = (st?: Step) => (st ? Math.floor(st.delay_minutes / 1440) : 0);

const Pill = ({ on, children }: { on: boolean; children: ReactNode }) => (
  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${on ? 'bg-success-soft text-success' : 'bg-paper text-ink-soft'}`}>{children}</span>
);

function NewSequence({ onClose, onSaved }: { onClose: () => void; onSaved: (id: string) => void }) {
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('crm.lead_created');
  const [error, setError] = useState<string>();
  const save = () => api<Sequence>('/marketing/sequences', { method: 'POST', body: { name, trigger, is_active: false } })
    .then((q) => onSaved(q.id), (e: Error) => setError(e.message));
  return (
    <Modal title="New sequence" onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        {error && <ErrorNote message={error} />}
        <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className={inputCls} autoFocus /></Field>
        <Field label="Starts">
          <select value={trigger} onChange={(e) => setTrigger(e.target.value)} className={inputCls}>
            {Object.entries(TRIGGER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            <option value="">Started by hand</option>
          </select>
        </Field>
        <p className="text-[12.5px] text-ink-soft">It starts paused. Add the emails, then turn it on.</p>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
          <button type="button" className={btn.dark} disabled={!name.trim()} onClick={save}>Create</button>
        </div>
      </div>
    </Modal>
  );
}

/** Day, subject and words of one email. Adds a step at the end, or edits `step`. */
function StepForm({ step, start, onSave, onCancel }: {
  step?: Step; start: number; onSave: (f: { delay_minutes: number; subject: string; body: string }) => Promise<unknown>; onCancel?: () => void;
}) {
  const [day, setDay] = useState(step ? dayOf(step) : start);
  const [subject, setSubject] = useState(step?.subject ?? '');
  const [body, setBody] = useState(step?.body ?? '');
  const save = () => onSave({ delay_minutes: day * 1440, subject, body });
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-[80px_1fr] gap-2">
        <Field label="Day"><input type="number" min={0} value={day} onChange={(e) => setDay(Math.max(0, Number(e.target.value)))} className={inputCls} /></Field>
        <Field label="Subject"><input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={300} className={inputCls} /></Field>
      </div>
      <Field label="Email"><textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} className={inputCls} /></Field>
      <div className="flex justify-end gap-2">
        {onCancel && <button type="button" className={btn.ghost} onClick={onCancel}>Cancel</button>}
        <button type="button" className={btn.ghost} disabled={!subject.trim() || !body.trim()} onClick={save}>{step ? 'Save email' : 'Add email'}</button>
      </div>
    </div>
  );
}

function Steps({ seq, mailbox, act }: { seq: Sequence; mailbox?: ChannelAccount; act: (p: Promise<unknown>) => Promise<boolean> }) {
  const [editing, setEditing] = useState<string>();
  const last = seq.steps[seq.steps.length - 1];
  const steps = (path: string, method: string, body?: object) => api(`/marketing/sequence-steps${path}`, { method, body });
  return (
    <>
      {seq.steps.length === 0 && <p className="text-[13px] text-ink-soft">No emails yet.</p>}
      <ol>
        {seq.steps.map((st, i) => (
          <li key={st.id} className="flex gap-3.5">
            <div className="flex flex-col items-center">
              <span className={`grid size-7 place-items-center rounded-full text-xs font-semibold ${i ? 'bg-paper text-ink' : 'bg-ink text-white'}`}>{st.position}</span>
              {i < seq.steps.length - 1 && <span className="min-h-7 w-px flex-1 bg-line" />}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1 pb-4">
              {editing === st.id ? (
                <StepForm step={st} start={0} onCancel={() => setEditing(undefined)}
                  onSave={(f) => act(steps(`/${st.id}`, 'PATCH', f)).then((ok) => ok && setEditing(undefined))} />
              ) : (
                <>
                  <span className="text-xs text-ink-soft">Day {dayOf(st)}</span>
                  <span className="text-[14px] font-medium text-ink">{st.subject || st.body}</span>
                  {st.stop_on_reply && <span className="text-[12.5px] text-ink-soft">Stops when they reply</span>}
                  <span className="flex gap-3">
                    <button type="button" aria-label={`Edit step ${st.position}`} onClick={() => setEditing(st.id)} className="text-[12px] text-ink-soft underline">Edit</button>
                    <button type="button" aria-label={`Remove step ${st.position}`} className="text-[12px] text-danger underline"
                      onClick={() => confirm(`Remove email ${st.position}?`) && act(steps(`/${st.id}`, 'DELETE'))}>Remove</button>
                  </span>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="border-t border-line pt-3">
        {mailbox ? (
          <StepForm key={seq.steps.length} start={last ? dayOf(last) + 2 : 0} onSave={(f) => act(steps('', 'POST', {
            sequence: seq.id, position: (last?.position ?? 0) + 1, channel_account: mailbox.id, stop_on_reply: true, ...f,
          }))} />
        ) : <p className="text-[12.5px] text-ink-soft">Connect a mailbox to add emails.</p>}
      </div>
    </>
  );
}

export default function Email() {
  const summary = useApi<MarketingSummary>('/marketing/summary');
  const mailboxes = useList<ChannelAccount>('/marketing/channel-accounts?channel=email');
  const mailbox = mailboxes.data?.[0];
  const sequences = useList<Sequence>('/marketing/sequences');
  const e = summary.data?.email;
  const pct = (v?: number | null) => (v == null ? '—' : `${v}%`);
  const [selected, setSelected] = useState<string>();
  const [creating, setCreating] = useState(() => /[?&]new=1/.test(location.hash));
  const [error, setError] = useState<string>();
  const shown = sequences.data?.find((q) => q.id === selected) ?? sequences.data?.[0];
  /** Run a change, show its error on the page, reload. True when it worked. */
  const act = (p: Promise<unknown>) => p.then(
    async () => { setError(undefined); await sequences.reload(); return true; },
    (err: Error) => { setError(err.message); return false; },
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing" title="Email" sub="Follow-up emails from your own Gmail or Outlook. Replies stop the sequence and land in the lead's timeline.">
        <button type="button" onClick={() => setCreating(true)} className={btn.primary}><Plus className="size-4" aria-hidden /> New sequence</button>
      </PageHeader>
      <DemoStrip connect={mailboxes.data?.length === 0}>No email is sent yet. Sending turns on once the Gmail and Outlook APIs are verified.</DemoStrip>
      <div className="space-y-5 px-6 lg:px-8">
        <div className="panel flex flex-wrap items-center gap-3.5 px-4.5 py-3.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-paper"><Mail className="size-4.5 text-ink" aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-medium text-ink">{mailbox?.display_name ?? 'No mailbox connected'}</p>
            <p className="text-[12.5px] text-ink-soft">Emails go from your own mailbox.</p>
          </div>
          {mailbox && <Pill on={mailbox.status === 'active'}>{mailbox.status === 'active' ? 'Connected' : 'Not connected'}</Pill>}
          <a href="#/settings" className={btn.ghost}>{mailbox ? 'Mailbox settings' : 'Connect a mailbox'}</a>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Emails sent" value={e ? e.sent.toLocaleString('en-IN') : '—'} sub="this month" />
          <Stat label="Open rate" value={pct(e?.open_rate)} />
          <Stat label="Reply rate" value={pct(e?.reply_rate)} />
          <Stat label="Sequences running" value={sequences.data ? sequences.data.filter((q) => q.is_active).length : '—'} sub={`of ${sequences.data?.length ?? '—'}`} />
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section aria-labelledby="email-seqs" className="panel min-w-0 overflow-hidden">
            <h2 id="email-seqs" className="px-5 pt-4.5 pb-3.5 text-[15px] font-semibold text-ink">Sequences</h2>
            {(error ?? sequences.error) && <div className="px-5 pb-4"><ErrorNote message={(error ?? sequences.error)!} /></div>}
            {sequences.data?.length === 0 && <p className="px-5 pb-4.5 text-[13px] text-ink-soft">No sequences yet.</p>}
            {!!sequences.data?.length && (
              <div className="overflow-x-auto">
                <table className="t min-w-[560px]">
                  <thead>
                    <tr>
                      <th scope="col">Sequence</th><th scope="col" className="text-right">Steps</th><th scope="col" className="text-right">Enrolled</th>
                      <th scope="col" className="text-right">Active</th><th scope="col" className="text-right">Stopped</th><th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sequences.data.map((q) => (
                      <tr key={q.id} aria-selected={q.id === shown?.id} className={q.id === shown?.id ? 'bg-paper' : ''}>
                        <th scope="row" className="font-medium">
                          <button type="button" onClick={() => setSelected(q.id)} className={`text-left ${q.id === shown?.id ? 'underline' : 'hover:underline'}`}>{q.name}</button>
                          <span className="block text-xs font-normal text-ink-soft">{TRIGGER[q.trigger] ?? (q.trigger ? `Starts on ${q.trigger}` : 'Started by hand')}</span>
                        </th>
                        <td className="num text-right">{q.steps.length}</td>
                        <td className="num text-right">{q.enrolled}</td>
                        <td className="num text-right">{q.active}</td>
                        <td className="num text-right">{q.stopped}</td>
                        <td><Pill on={q.is_active}>{q.is_active ? 'Running' : 'Paused'}</Pill></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          {shown && (
            <section aria-labelledby="email-steps" className="panel min-w-0 space-y-3.5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="email-steps" className="text-[15px] font-semibold text-ink">{shown.name}</h2>
                <span className="flex items-center gap-2">
                  <Pill on={shown.is_active}>{shown.is_active ? 'Running' : 'Paused'}</Pill>
                  <button type="button" className={btn.ghost} disabled={!shown.is_active && !shown.steps.length}
                    onClick={() => act(api(`/marketing/sequences/${shown.id}`, { method: 'PATCH', body: { is_active: !shown.is_active } }))}>
                    {shown.is_active ? 'Pause' : 'Turn on'}
                  </button>
                </span>
              </div>
              <Steps key={shown.id} seq={shown} mailbox={mailbox} act={act} />
            </section>
          )}
        </div>
      </div>
      {creating && <NewSequence onClose={() => setCreating(false)} onSaved={(id) => { setCreating(false); setSelected(id); sequences.reload(); }} />}
    </div>
  );
}
