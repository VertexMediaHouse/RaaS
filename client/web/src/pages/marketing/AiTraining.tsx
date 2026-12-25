import { useState } from 'react';
import { type Agent, type ChannelAccount, saveAgent, useList } from '../../api';
import { ErrorNote, Field, Loading, PageHeader, SegmentedTabs, ToggleSwitch, btn, inputCls } from '../../ui';

const LANGS: Record<string, string> = { en: 'English', hi: 'Hindi', gu: 'Gujarati' };
// ponytail: copy of URGENT_WORDS / STAFF_WORDS in server/modules/marketing/services.py. The server uses its own list
// when the agent has none, so a drift here only changes what the form shows first.
const URGENT = ['swelling', 'bleeding', 'severe pain', 'breathing', 'accident', 'faint', 'unconscious', 'chest pain'];
const STAFF = ['price', 'cost', 'how much', 'fee', 'painful', 'medicine', 'tablet', 'complaint', 'refund'];
const TABS = ['WhatsApp chat', 'Voice calls'] as const;
type Tab = (typeof TABS)[number];
type Kind = 'chat' | 'voice';
const COPY: Record<Kind, { name: string; language: string; instructions: string; knowledge: string }> = {
  chat: { name: 'WhatsApp agent', language: 'en', instructions: 'Instructions: how to greet, what to ask, when to book', knowledge: 'Facts it can use: services, timings, address' },
  voice: { name: 'Calling agent', language: 'hi', instructions: 'Script: what the agent says and asks', knowledge: 'Facts it can use: prices, timings, address' },
};

const words = (v: unknown, fallback: string[]) => (Array.isArray(v) && v.length ? v : fallback).join(', ');
const list = (s: string) => s.split(',').map((w) => w.trim()).filter(Boolean);

/** One agent's form. Chat agents also get handover words. Draft state only holds changes; the saved agent shows through. */
function AgentForm({ kind, agent, account, onSaved }: { kind: Kind; agent?: Agent; account?: ChannelAccount; onSaved: () => Promise<unknown> }) {
  const copy = COPY[kind];
  const rules = agent?.handover_rules ?? {};
  const saved = {
    name: agent?.name ?? copy.name, tone: agent?.tone ?? 'Warm and short', language: agent?.language ?? copy.language,
    instructions: agent?.instructions ?? '', knowledge: agent?.knowledge ?? '',
    urgent: words(rules.urgent_words, URGENT), staff: words(rules.staff_words, STAFF), handover: rules.handover !== false,
  };
  const [draft, setDraft] = useState<typeof saved | null>(null);
  const [error, setError] = useState<string>();
  const [note, setNote] = useState('');
  const f = draft ?? saved;
  const set = (k: keyof typeof saved) => (e: { target: { value: string } }) => setDraft({ ...f, [k]: e.target.value });

  const save = async () => {
    setError(undefined);
    const { name, tone, language, instructions, knowledge } = f;
    const patch: Partial<Agent> = { name, tone, language, instructions, knowledge };
    if (kind === 'chat') {
      const urgent = list(f.urgent);
      if (!urgent.length) { setError('Keep at least one urgent word.'); return; }
      patch.handover_rules = { ...rules, urgent_words: urgent, staff_words: list(f.staff), handover: f.handover };
    }
    try {
      await saveAgent(agent, patch, kind === 'chat' ? { kind, channel_account: account?.id ?? null } : { kind });
      await onSaved();
      setDraft(null);
      setNote(kind === 'chat' ? 'Saved. New messages use these rules.' : 'Saved.');
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <div className="flex flex-col gap-4">
      {error && <ErrorNote message={error} />}
      <section aria-label="How it talks" className="flex flex-col gap-3.5 rounded-[14px] border border-line bg-surface p-5">
        <h2 className="text-[15px] font-semibold text-ink">How it talks</h2>
        <div className="grid gap-3.5 sm:grid-cols-3">
          <Field label="Name"><input value={f.name} onChange={set('name')} maxLength={100} className={inputCls} /></Field>
          <Field label="Tone"><input value={f.tone} onChange={set('tone')} maxLength={60} className={inputCls} /></Field>
          <Field label="Language">
            <select value={f.language} onChange={set('language')} className={inputCls}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Field>
        </div>
        <Field label={copy.instructions}><textarea value={f.instructions} onChange={set('instructions')} rows={4} className={inputCls} /></Field>
        <Field label={copy.knowledge}><textarea value={f.knowledge} onChange={set('knowledge')} rows={5} className={inputCls} /></Field>
      </section>
      {kind === 'chat' && (
        <section aria-label="When it hands over" className="flex flex-col gap-3.5 rounded-[14px] border border-line bg-surface p-5">
          <h2 className="text-[15px] font-semibold text-ink">When it hands over</h2>
          <Field label="Urgent words: the AI stops and you get an alert">
            <textarea value={f.urgent} onChange={set('urgent')} rows={2} className={inputCls} />
          </Field>
          <p className="-mt-2 text-[12px] text-ink-soft">Separate with commas. Urgent words always stop the AI.</p>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13.5px] text-ink">Hand over to your team on the words below</span>
            <ToggleSwitch checked={f.handover} onChange={(v) => setDraft({ ...f, handover: v })} label="Hand over on staff words" />
          </div>
          <Field label="Staff words: price questions, complaints">
            <textarea value={f.staff} onChange={set('staff')} rows={2} disabled={!f.handover} className={inputCls} />
          </Field>
        </section>
      )}
      <div className="flex items-center justify-end gap-3">
        {note && !draft && <p role="status" className="text-[13px] text-ink-soft">{note}</p>}
        {draft && <button type="button" className={btn.ghost} onClick={() => setDraft(null)}>Undo changes</button>}
        <button type="button" className={btn.dark} onClick={save} disabled={!draft}>Save</button>
      </div>
    </div>
  );
}

export default function AiTraining() {
  const [tab, setTab] = useState<Tab>(() => (/[?&]tab=voice/.test(location.hash) ? 'Voice calls' : 'WhatsApp chat'));
  const kind: Kind = tab === 'Voice calls' ? 'voice' : 'chat';
  const agents = useList<Agent>(`/marketing/agents?kind=${kind}`);
  const accounts = useList<ChannelAccount>('/marketing/channel-accounts?channel=whatsapp');
  const wa = accounts.data?.[0];
  // Chat: same pick as the WhatsApp page, so both screens edit one agent. Voice: the first calling agent, as on AI calls.
  const agent = kind === 'chat' ? agents.data?.find((a) => a.channel_account === wa?.id) ?? agents.data?.[0] : agents.data?.[0];
  return (
    <div className="flex flex-col gap-5 pb-10">
      <PageHeader breadcrumb="Marketing" title="AI training" sub="What your AI agents know, how they talk, and when a chat goes to your team.">
        <SegmentedTabs options={TABS} value={tab} onChange={setTab} />
      </PageHeader>
      <div className="mx-auto w-full max-w-3xl px-6 lg:px-8">
        {agents.error || accounts.error ? <ErrorNote message={agents.error ?? accounts.error ?? ''} />
          : agents.loading || accounts.loading ? <Loading />
          : <AgentForm key={kind} kind={kind} agent={agent} account={wa} onSaved={agents.reload} />}
        <p className="mt-4 text-[12.5px] text-ink-soft">
          {kind === 'chat'
            ? <>Turn replies on or off on the <a href="#/whatsapp" className="underline">WhatsApp page</a>.</>
            : <>Calls and their outcomes are on <a href="#/ai-calls" className="underline">AI calls</a>. Calling turns on once the voice provider is verified.</>}
        </p>
      </div>
    </div>
  );
}
