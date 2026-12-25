import { ArrowLeft, Check, Clock, MessageSquare, Send, ShieldCheck, User, Zap } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import {
  type Agent, type Audience, type Campaign, type ChannelAccount, type Conversation, type MarketingSummary, type Member, type Segment,
  type Template, api, currentTenant, needsHuman, saveAgent, sourceChannel, useApi, useList,
} from '../api';
import { shortDate, when } from '../format';
import { CHANNEL_LABEL, CustomerLang, DemoStrip, ErrorNote, PageHeader, RaasMark, ToggleSwitch } from '../ui';

const BULK = ['whatsapp', 'sms'];
const STATUS: Record<Campaign['status'], [string, string]> = {
  draft: ['To approve', 'bg-coral-soft text-coral'], scheduled: ['Scheduled', 'bg-paper text-ink'],
  sending: ['Sending', 'bg-paper text-ink'], done: ['Sent (demo)', 'bg-success-soft text-success'], cancelled: ['Discarded', 'bg-paper text-ink-soft'],
};
const ghost = 'rounded-[8px] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper';
const dark = 'inline-flex items-center gap-1 rounded-[8px] bg-ink px-3 py-1.5 text-xs font-medium text-white hover:bg-ink/90';
const coral = 'inline-flex items-center gap-1.5 rounded-[10px] bg-coral px-3.5 py-2 text-xs font-medium text-white hover:bg-coral/90';

export default function WhatsAppPage({ mode = 'overview' }: { mode?: 'overview' | 'new' }) {
  return mode === 'new' ? <NewBulkMessage /> : <WhatsAppHome />;
}

// Autopilot switch -> where it is kept on the chat agent. "reply" is the agent's own on/off.
const AUTOPILOT: { key: string; title: string; sub: string; icon: ReactNode }[] = [
  { key: 'reply', title: 'Reply to every new chat', sub: 'Answers from your products, prices and FAQs (AI training).', icon: <MessageSquare className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden /> },
  { key: 'first_message', title: 'Message new leads first', sub: 'When someone calls or fills a form on Google or your website, a WhatsApp within a minute.', icon: <Zap className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden /> },
  { key: 'handover', title: 'Hand over to your team', sub: 'When the buyer asks for a person, a price or sounds unhappy. Urgent words always stop the AI.', icon: <User className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden /> },
  { key: 'follow_up', title: 'Follow up once', sub: 'If a lead goes quiet for a day. Never more than once.', icon: <Clock className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden /> },
];

function WhatsAppHome() {
  const summary = useApi<MarketingSummary>('/marketing/summary').data;
  const convs = useApi<Conversation[]>('/marketing/conversations', 15000);
  const numbers = useList<ChannelAccount>('/marketing/channel-accounts?channel=whatsapp').data;
  const wa = numbers?.[0];
  const campaigns = useList<Campaign>('/marketing/campaigns?limit=50');
  const agents = useList<Agent>('/marketing/agents?kind=chat');
  const members = useList<Member>('/members?status=active&limit=500').data ?? [];
  const [error, setError] = useState<string>();
  const agent = agents.data?.find((a) => a.channel_account === wa?.id) ?? agents.data?.[0];
  const chats = (convs.data ?? []).filter((c) => c.channel === 'whatsapp');
  const waiting = chats.filter(needsHuman);
  const bulk = (campaigns.data ?? []).filter((c) => BULK.includes(c.channel) && c.status !== 'cancelled');
  const drafts = bulk.filter((c) => c.status === 'draft');
  const sources = Object.entries(chats.reduce<Record<string, number>>((n, c) => {
    const k = sourceChannel(c.contact_source);
    return { ...n, [k]: (n[k] ?? 0) + 1 };
  }, {})).sort((a, b) => b[1] - a[1]);
  const top = sources[0]?.[1] ?? 1;
  const rules = agent?.handover_rules ?? {};
  const isOn = (key: string) => (key === 'reply' ? !!agent?.enabled : rules[key] !== false);

  const run = (f: () => Promise<unknown>) => f().then(() => setError(undefined), (e: Error) => setError(e.message));
  const toggle = (key: string, on: boolean) => run(async () => {
    await saveAgent(agent, key === 'reply' ? { enabled: on } : { handover_rules: { ...rules, [key]: on } },
      { kind: 'chat', name: 'WhatsApp agent', channel_account: wa?.id ?? null });
    await agents.reload();
  });
  const assign = (c: Conversation, user: string) => run(async () => {
    await api(`/marketing/conversations/${c.id}`, { method: 'PATCH', body: { assignee_user_id: user || null } });
    await convs.reload();
  });
  const send = (c: Campaign) => run(async () => { await api(`/marketing/campaigns/${c.id}/send`, { method: 'POST' }); await campaigns.reload(); });
  const n = (v?: number) => (v == null ? '—' : v.toLocaleString('en-IN'));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing" title="WhatsApp" sub="Your WhatsApp agent replies to chats and sends serious buyers to Sales. You step in when it asks." />
      <DemoStrip connect={numbers?.length === 0}>Replies and bulk messages are saved here but not sent on WhatsApp yet; that waits for the Meta number to be verified.</DemoStrip>

      <div className="space-y-5 px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <CustomerLang />
          <a href="#/inbox" className="inline-flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-paper">
            <MessageSquare className="size-3.5" aria-hidden /> Open chats
          </a>
          <a href="#/whatsapp/new" className={coral}><Send className="size-3.5" aria-hidden /> Bulk message</a>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${agent?.enabled ? 'bg-success-soft text-success' : 'bg-paper text-ink-soft'}`}>
            <span className={`size-1.5 rounded-full ${agent?.enabled ? 'bg-success' : 'bg-ink-faint'}`} /> Autopilot {agent?.enabled ? 'on' : 'off'}
          </span>
        </div>
        {(error ?? convs.error) && <ErrorNote message={(error ?? convs.error)!} />}

        <section className="rounded-[16px] bg-ink p-6 text-white md:p-7">
          <p className="inline-flex items-center gap-2 text-xs font-medium text-white/60">
            <RaasMark size={12} /> Your WhatsApp{summary ? `, ${shortDate(summary.from)} to ${shortDate(summary.to)}` : ''}
          </p>
          <div className="mt-3 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <h2 className="text-[22px] leading-snug font-semibold tracking-tight md:text-[26px]">
              <span className="text-coral">{n(summary?.leads.by_channel.whatsapp ?? 0)} new leads</span> came on WhatsApp this month,{' '}
              {n(summary?.qualified.by_channel.whatsapp ?? 0)} of them serious buyers.
            </h2>
            <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              {[[chats.length, 'chats', 'in your inbox'], [waiting.length, 'need you', 'handed to your team'], [bulk.filter((c) => c.status === 'done').length, 'bulk messages', 'sent']].map(([v, l, s]) => (
                <div key={String(l)}>
                  <p className="num text-[24px] font-semibold">{v}</p>
                  <p className="mt-1 text-[11px] text-white/60">{l}</p>
                  <p className="text-[11px] text-white/40">{s}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
          <section className="panel p-5">
            <h2 className="text-[15px] font-semibold text-ink">Needs you · <span className="text-coral">{waiting.length + drafts.length}</span></h2>
            <ul className="mt-4 space-y-3">
              {waiting.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line bg-paper/50 p-4">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-coral-soft text-coral"><User className="size-4" aria-hidden /></span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-ink">{c.contact_name} {c.handover_reason === 'urgent' ? 'needs help now' : 'wants a person'}</p>
                      <p className="mt-0.5 truncate text-xs text-ink-soft">“{c.last_preview}” · {when(c.last_message_at)}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <a href="#/inbox" className={ghost}>Open chat</a>
                    <select aria-label={`Give ${c.contact_name} to`} value={c.assignee_user_id ?? ''} onChange={(e) => assign(c, e.target.value)}
                      className="rounded-[8px] border border-line bg-surface px-2 py-1.5 text-xs">
                      <option value="">Give to…</option>
                      {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name || m.email}</option>)}
                    </select>
                  </div>
                </li>
              ))}
              {drafts.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line bg-paper/50 p-4">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-line bg-surface text-ink-soft"><Send className="size-4" aria-hidden /></span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-ink">{c.name} is ready to send</p>
                      <p className="mt-0.5 truncate text-xs text-ink-soft">{CHANNEL_LABEL[c.channel]}{c.scheduled_at ? ` · ${shortDate(c.scheduled_at)}` : ''} · {c.body}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <a href={`#/whatsapp/new?id=${c.id}`} className={ghost}>See it</a>
                    <button type="button" onClick={() => send(c)} className={dark}><Check className="size-3" /> Approve and send</button>
                  </div>
                </li>
              ))}
              {!waiting.length && !drafts.length && <li className="text-[13px] text-ink-soft">Nothing waiting. The agent tells you when a chat needs a person.</li>}
            </ul>
          </section>

          <section className="panel flex flex-col p-5">
            <h2 className="text-[15px] font-semibold text-ink">Where chats came from</h2>
            <ul className="mt-5 space-y-3.5">
              {sources.map(([k, v]) => (
                <li key={k} className="grid grid-cols-[130px_1fr_32px] items-center gap-3 text-[13px]">
                  <span className="truncate text-ink-soft">{CHANNEL_LABEL[k] ?? k}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-paper"><div className="h-full rounded-full bg-ink" style={{ width: `${(v / top) * 100}%` }} /></div>
                  <span className="num text-right font-semibold text-ink">{v}</span>
                </li>
              ))}
              {!sources.length && <li className="text-[13px] text-ink-soft">No chats yet.</li>}
            </ul>
          </section>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <section className="panel p-5">
            <h2 className="text-[15px] font-semibold text-ink">Autopilot</h2>
            <p className="mt-0.5 text-xs text-ink-soft">What your agent does on its own. Saved now; it acts once your WhatsApp number is connected.</p>
            <div className="mt-3 divide-y divide-line">
              {AUTOPILOT.map((a) => (
                <div key={a.key} className="flex items-center justify-between gap-4 py-3 last:pb-0">
                  <div className="flex items-start gap-3">{a.icon}<div><p className="text-[13px] font-medium text-ink">{a.title}</p><p className="text-xs text-ink-soft">{a.sub}</p></div></div>
                  <ToggleSwitch checked={isOn(a.key)} onChange={(v) => toggle(a.key, v)} label={a.title} />
                </div>
              ))}
            </div>
            <a href="#/ai-training" className="mt-3 inline-block text-xs font-medium text-coral">Train the agent: tone, knowledge, handover words</a>
          </section>

          <section className="panel p-5">
            <h2 className="text-[15px] font-semibold text-ink">Your WhatsApp number</h2>
            {wa ? (
              <>
                <p className="mt-2 text-[13px] font-medium text-ink">{wa.display_phone || 'Number'} · {wa.display_name}</p>
                <span className={`mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${wa.status === 'active' ? 'bg-success-soft text-success' : 'bg-paper text-ink-soft'}`}>
                  <ShieldCheck className="size-3" /> {wa.status === 'active' ? 'Connected' : wa.status}
                </span>
              </>
            ) : <p className="mt-2 text-[13px] text-ink-soft">No WhatsApp number connected yet. <a href="#/settings" className="font-medium text-coral">Connect it in Integrations</a>.</p>}
            <p className="mt-4 text-xs text-ink-soft">Message fees are charged by Meta to your own Meta account, not by RaaS.</p>
          </section>
        </div>

        <section className="panel p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Bulk messages</h2>
              <p className="mt-0.5 text-xs text-ink-soft">One message to many people who agreed to hear from you.</p>
            </div>
            <a href="#/whatsapp/new" className={coral}><Send className="size-3.5" aria-hidden /> New bulk message</a>
          </div>
          {bulk.length ? (
            <table className="mt-4 w-full text-left text-[13px]">
              <thead className="border-b border-line text-xs text-ink-soft">
                <tr><th className="py-2.5 font-medium">Message</th><th className="py-2.5 text-right font-medium">Sent to</th><th className="py-2.5 text-right font-medium">Skipped</th><th className="py-2.5" /></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {bulk.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3">
                      <a href={c.status === 'draft' ? `#/whatsapp/new?id=${c.id}` : undefined} className="font-medium text-ink">{c.name}</a>
                      <p className="text-xs text-ink-soft">{CHANNEL_LABEL[c.channel]} · {shortDate(c.scheduled_at ?? c.created_at)}</p>
                    </td>
                    <td className="num py-3 text-right text-ink">{c.counts.recipients ?? '—'}</td>
                    <td className="num py-3 text-right text-ink-soft">{c.counts.skipped_no_consent ?? '—'}</td>
                    <td className="py-3 text-right"><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[c.status][1]}`}>{STATUS[c.status][0]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="mt-4 text-[13px] text-ink-soft">No bulk messages yet.</p>}
        </section>
      </div>
    </div>
  );
}

type Draft = { name: string; channel_account: string; segment: string; template: string; body: string; scheduled_at: string };
const local = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

function NewBulkMessage() {
  const [id, setId] = useState(() => new URLSearchParams(location.hash.split('?')[1]).get('id') ?? '');
  const existing = useApi<Campaign>(id ? `/marketing/campaigns/${id}` : null).data;
  const accounts = useList<ChannelAccount>('/marketing/channel-accounts?channel=whatsapp,sms').data;
  const segments = useList<Segment>('/marketing/segments?limit=200').data ?? [];
  const templates = useList<Template>('/marketing/templates?provider_status=approved&limit=200').data ?? [];
  const [f, setF] = useState<Draft>({ name: '', channel_account: '', segment: '', template: '', body: '', scheduled_at: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<Campaign>();
  useEffect(() => {
    if (existing) setF({ name: existing.name, channel_account: existing.channel_account, segment: existing.segment ?? '', template: existing.template ?? '', body: existing.body, scheduled_at: local(existing.scheduled_at) });
  }, [existing]);
  const accountId = f.channel_account || accounts?.[0]?.id || '';
  const channel = accounts?.find((a) => a.id === accountId)?.channel ?? 'whatsapp';
  const reach = useApi<Audience>(accountId ? `/marketing/segments/audience?channel=${channel}${f.segment ? `&segment=${f.segment}` : ''}` : null).data;
  const mine = templates.filter((t) => t.channel_account === accountId);
  const later = !!f.scheduled_at && new Date(f.scheduled_at) > new Date();
  const set = (patch: Partial<Draft>) => setF((x) => ({ ...x, ...patch }));

  const save = async (status?: Campaign['status']) => {
    const body = { kind: 'broadcast', name: f.name.trim(), channel_account: accountId, segment: f.segment || null, template: f.template || null,
      body: f.body, scheduled_at: f.scheduled_at ? new Date(f.scheduled_at).toISOString() : null, ...(status && { status }) };
    const c = await api<Campaign>(id ? `/marketing/campaigns/${id}` : '/marketing/campaigns', { method: id ? 'PATCH' : 'POST', body });
    setId(c.id);
    return c;
  };
  const go = (f2: () => Promise<void>) => {
    setBusy(true);
    f2().then(() => setError(undefined), (e: Error) => setError(e.message)).finally(() => setBusy(false));
  };
  const ok = !!f.name.trim() && !!f.body.trim() && !!accountId;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing · WhatsApp" title={existing ? existing.name : 'New bulk message'} sub="One message to everyone who agreed, or to one of your segments.">
        <CustomerLang />
        <a href="#/whatsapp" className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-paper">
          <ArrowLeft className="size-3.5" aria-hidden /> Back to WhatsApp
        </a>
      </PageHeader>

      <div className="grid gap-6 px-6 lg:grid-cols-[1.5fr_320px] lg:px-8">
        <div className="space-y-4">
          {accounts && !accounts.length && <ErrorNote message="Connect a WhatsApp number or SMS sender first (Settings, Integrations)." />}
          <section className="panel space-y-3 p-5">
            <h2 className="text-[15px] font-semibold text-ink">1. Who gets it?</h2>
            <div className="flex flex-wrap gap-3">
              <label className="flex flex-col gap-1 text-xs text-ink-soft">Send on
                <select value={accountId} onChange={(e) => set({ channel_account: e.target.value, template: '' })} className="rounded-[10px] border border-line bg-paper px-3 py-2 text-[13px] text-ink">
                  {accounts?.map((a) => <option key={a.id} value={a.id}>{CHANNEL_LABEL[a.channel]} · {a.display_phone || a.display_name}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-ink-soft">Audience
                <select value={f.segment} onChange={(e) => set({ segment: e.target.value })} className="rounded-[10px] border border-line bg-paper px-3 py-2 text-[13px] text-ink">
                  <option value="">Everyone who agreed</option>
                  {segments.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <a href="#/audience" className="self-end pb-2 text-xs font-medium text-coral">Make a segment</a>
            </div>
            <p className="text-xs text-ink-soft" aria-live="polite">
              {reach ? <><b className="font-medium text-ink">{reach.agreed} people</b> agreed to {CHANNEL_LABEL[channel]} messages and get it. {reach.contacts - reach.agreed} others in this audience are skipped.</> : 'Counting…'}
            </p>
          </section>

          <section className="panel space-y-3 p-5">
            <h2 className="text-[15px] font-semibold text-ink">2. What do you want to say?</h2>
            <label className="flex flex-col gap-1 text-xs text-ink-soft">Name (only you see it)
              <input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Christmas offer" className="rounded-[10px] border border-line bg-paper px-3.5 py-2.5 text-[13px] text-ink" />
            </label>
            {mine.length > 0 && (
              <label className="flex flex-col gap-1 text-xs text-ink-soft">Approved template
                <select value={f.template} onChange={(e) => set({ template: e.target.value, body: mine.find((t) => t.id === e.target.value)?.body ?? f.body })} className="rounded-[10px] border border-line bg-paper px-3 py-2 text-[13px] text-ink">
                  <option value="">None, write my own</option>
                  {mine.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1 text-xs text-ink-soft">Message
              <textarea value={f.body} onChange={(e) => set({ body: e.target.value })} readOnly={!!f.template} rows={4} placeholder="10% off gift sets till 31 Dec. Reply YES to order."
                className="rounded-[10px] border border-line bg-paper px-3.5 py-2.5 text-[13px] text-ink read-only:text-ink-soft" />
            </label>
            <a href="#/templates" className="inline-block text-xs font-medium text-coral">Templates and DLT</a>
          </section>

          <section className="rounded-[14px] border-2 border-ink bg-surface p-5">
            <h2 className="text-[15px] font-semibold text-ink">3. Check and send</h2>
            <p className="mt-2 text-xs text-ink-soft">Message fees are charged by Meta (WhatsApp) or your SMS provider, not by RaaS. A “Stop” reply opts the person out for good.</p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
              <label className="flex flex-col gap-1 text-xs text-ink-soft">Send on (optional)
                <input type="datetime-local" value={f.scheduled_at} onChange={(e) => set({ scheduled_at: e.target.value })} className="rounded-[8px] border border-line bg-paper px-3 py-1.5 text-[13px] text-ink" />
              </label>
              <div className="flex items-center gap-2">
                <button type="button" disabled={!ok || busy} onClick={() => go(async () => { await save(); location.hash = '#/whatsapp'; })} className="rounded-[10px] border border-line px-4 py-2 text-xs font-medium text-ink hover:bg-paper disabled:opacity-40">
                  Save for later
                </button>
                <button type="button" disabled={!ok || busy} className="inline-flex items-center gap-1.5 rounded-[10px] bg-coral px-4 py-2 text-xs font-medium text-white hover:bg-coral/90 disabled:opacity-40"
                  onClick={() => go(async () => {
                    if (later) { setDone(await save('scheduled')); return; }
                    const c = await save();
                    setDone(await api<Campaign>(`/marketing/campaigns/${c.id}/send`, { method: 'POST' }));
                  })}>
                  <Check className="size-3.5" /> {later ? `Approve for ${shortDate(new Date(f.scheduled_at).toISOString())}` : 'Approve and send'}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="mt-3 text-xs text-danger">{error}</p>}
            {done && (
              <p role="status" className="mt-3 rounded-[10px] bg-paper p-3 text-xs text-ink">
                {done.status === 'scheduled' ? `Approved for ${shortDate(done.scheduled_at!)}. Scheduled sending starts with the ${CHANNEL_LABEL[channel]} connection.`
                  : `“${done.name}”: ${done.counts.recipients} queued, ${done.counts.skipped_no_consent} skipped without consent.`} Demo: nothing was sent on {CHANNEL_LABEL[channel]}.
              </p>
            )}
          </section>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-ink-soft">What people will see</p>
          <div className="overflow-hidden rounded-[24px] border-[4px] border-ink bg-[#EFEAE2] shadow-sm">
            <div className="flex items-center gap-2.5 border-b border-line bg-surface px-3.5 py-2.5">
              <span className="grid size-7 place-items-center rounded-full bg-ink text-white"><RaasMark size={12} /></span>
              <div><p className="text-xs font-semibold text-ink">{currentTenant()?.name}</p><p className="text-[10px] text-ink-soft">Business account</p></div>
            </div>
            <div className="p-3">
              <div className="rounded-[12px] bg-surface p-3 text-xs leading-relaxed whitespace-pre-wrap text-ink shadow-xs">{f.body || 'Your message shows here.'}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
