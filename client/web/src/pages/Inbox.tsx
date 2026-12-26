import { AlertCircle, Bot, Check, CheckCheck, ChevronLeft, Clock, FlaskConical, MessageCircle, Phone, Search, SendHorizonal } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { type Conversation, type Deal, type Member, type Message, type Template, type TimelineEvent, api, gapCount, needsHuman, useApi, useList, windowOpen } from '../api';
import { dayLabel, inr, time, when } from '../format';
import { Avatar, CHANNEL_LABEL, Empty, ErrorNote, Loading, ResultBadge, STAGE_LABEL, STAGES, stageColor } from '../ui';

const FILTERS = { all: 'All chats', unread: 'Unread', human: 'Needs you', closed: 'Closed' } as const;
type Filter = keyof typeof FILTERS;
const KEEP: Record<Filter, (c: Conversation) => boolean> = {
  all: (c) => c.status !== 'closed', unread: (c) => c.unread_count > 0, human: needsHuman, closed: (c) => c.status === 'closed',
};

/** Urgent / needs staff / AI paused, as a small pill. */
function Triage({ c }: { c: Conversation }) {
  if (c.status === 'closed') return null;
  const [text, tone] = c.urgent_at || c.handover_reason === 'urgent' ? ['Urgent', 'bg-danger-soft text-danger']
    : c.handover_reason === 'staff' ? ['Needs staff', 'bg-coral-soft text-coral']
      : c.ai_enabled === false ? ['AI paused', 'bg-paper text-ink-soft'] : [];
  return text ? <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>{text}</span> : null;
}

export default function Inbox() {
  const convs = useApi<Conversation[]>('/marketing/conversations', 5000);
  const members = useList<Member>('/members?status=active&limit=500');
  const [selectedId, setSelectedId] = useState<string>();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [channel, setChannel] = useState('');
  const channels = [...new Set(convs.data?.map((c) => c.channel))];
  const selected = convs.data?.find((c) => c.id === selectedId);
  const count = (f: Filter) => convs.data?.filter(KEEP[f]).length ?? 0;

  const open = async (c: Conversation) => {
    setSelectedId(c.id);
    if (c.unread_count) { await api(`/marketing/conversations/${c.id}/read`, { method: 'POST' }); convs.reload(); }
  };
  const shown = convs.data
    ?.filter(KEEP[filter])
    .filter((c) => !channel || c.channel === channel)
    .filter((c) => `${c.contact_name} ${c.contact_phone} ${c.last_preview}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[340px_1fr] xl:grid-cols-[340px_1fr_320px]">
      <section aria-label="Conversations" className={`min-h-0 flex-col border-r border-line bg-surface ${selected ? 'hidden md:flex' : 'flex'}`}>
        <div className="space-y-3 px-4 pt-5 pb-3">
          <div className="flex items-center justify-between">
            <h1 className="text-[20px] font-semibold tracking-tight">Inbox</h1>
            <SimulateInbound onDone={convs.reload} />
          </div>
          <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
            <input
              type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats"
              aria-label="Search conversations" className="w-full rounded-[9px] border border-line bg-paper py-2 pr-3 pl-9 placeholder:text-ink-faint"
            />
          </div>
          {channels.length > 1 && (
            <select value={channel} onChange={(e) => setChannel(e.target.value)} aria-label="Channel" className="rounded-[9px] border border-line bg-paper px-2 text-[13px]">
              <option value="">All channels</option>
              {channels.map((ch) => <option key={ch} value={ch}>{CHANNEL_LABEL[ch] ?? ch}</option>)}
            </select>
          )}
          </div>
          <div role="tablist" aria-label="Filter" className="flex gap-1 rounded-[9px] bg-paper p-1">
            {(Object.keys(FILTERS) as Filter[]).map((f) => (
              <button
                key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                className="flex-auto rounded-[7px] px-1.5 py-1.5 text-[12.5px] whitespace-nowrap text-ink-soft aria-selected:bg-surface aria-selected:font-medium aria-selected:text-ink aria-selected:shadow-sm"
              >
                {FILTERS[f]}{(f === 'unread' || f === 'human') && count(f) ? ` (${count(f)})` : ''}
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          {convs.error && <ErrorNote message={convs.error} />}
          {convs.loading && <Loading />}
          {shown?.length === 0 && (
            <Empty icon={<MessageCircle className="size-5" />} title={q || channel || filter !== 'all' ? 'Nothing here' : 'No conversations yet'}>
              {q || channel || filter !== 'all' ? 'No chats match this view.' : 'New WhatsApp messages from customers land here and become leads.'}
            </Empty>
          )}
          <ul className="space-y-0.5">
            {shown?.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => open(c)} aria-current={c.id === selectedId}
                  className="flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2.5 text-left hover:bg-paper aria-[current=true]:bg-indigo-soft"
                >
                  <span className="relative">
                    <Avatar name={c.contact_name} size={42} />
                    {c.unread_count > 0 && <span className="absolute top-0 right-0 size-3 rounded-full border-2 border-surface bg-marigold" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={`truncate ${c.unread_count ? 'font-semibold' : 'font-medium'}`}>{c.contact_name}</span>
                      <span className={`num ml-auto shrink-0 text-xs ${c.unread_count ? 'font-medium text-ink' : 'text-ink-faint'}`}>{when(c.last_message_at)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={`truncate text-[13px] ${c.unread_count ? 'text-ink' : 'text-ink-soft'}`}>{c.last_preview}</span>
                      <Triage c={c} />
                      {c.unread_count > 0 && <span className="num ml-auto min-w-5 rounded-full bg-indigo px-1.5 text-center text-xs font-semibold text-white">{c.unread_count}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
      {selected ? (
        <>
          <Thread key={selected.id} conv={selected} members={members.data ?? []} onBack={() => setSelectedId(undefined)} onSent={convs.reload} />
          <ContactPanel conv={selected} />
        </>
      ) : (
        <div className="chat-canvas hidden items-center justify-center md:flex xl:col-span-2">
          <Empty icon={<MessageCircle className="size-5" />} title="Pick a conversation">Replies, the lead and the customer's history show here.</Empty>
        </div>
      )}
    </div>
  );
}

function Thread({ conv, members, onBack, onSent }: { conv: Conversation; members: Member[]; onBack: () => void; onSent: () => void }) {
  const msgs = useApi<Message[]>(`/marketing/conversations/${conv.id}/messages`, 5000);
  const templates = useList<Template>(conv.channel_account ? `/marketing/templates?channel_account=${conv.channel_account}&limit=100` : null).data ?? [];
  const [draft, setDraft] = useState('');
  const [tpl, setTpl] = useState<Template>();
  const [params, setParams] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.data?.length]);
  const change = async (body: Partial<Conversation>) => {
    try { await api(`/marketing/conversations/${conv.id}`, { method: 'PATCH', body }); setError(undefined); onSent(); }
    catch (err) { setError((err as Error).message); }
  };
  const closed = conv.status === 'closed';
  const chip = 'inline-flex items-center gap-1.5 rounded-[9px] border border-line px-3 py-1.5 text-[13px] hover:bg-paper';

  const wa = conv.channel === 'whatsapp';
  const gaps = tpl ? gapCount(tpl.body) : 0;
  const ready = tpl ? params.slice(0, gaps).filter((p) => p.trim()).length === gaps : !!draft.trim();
  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!ready || sending) return;
    setSending(true);
    try {
      // A template goes by name with its values: the only way to write on WhatsApp after 24 hours.
      await api(`/marketing/conversations/${conv.id}/messages`, { method: 'POST', body: tpl ? { template: tpl.id, params: params.slice(0, gaps) } : { body: draft } });
      setDraft(''); setTpl(undefined); setParams([]); setError(undefined); msgs.reload(); onSent();
    } catch (err) { setError((err as Error).message); } finally { setSending(false); }
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };

  return (
    <section aria-label={`Conversation with ${conv.contact_name}`} className="flex min-h-0 flex-col">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-5 py-3">
        <button onClick={onBack} className="-ml-2 rounded p-1 text-ink-soft md:hidden" aria-label="Back to conversations"><ChevronLeft className="size-5" /></button>
        <Avatar name={conv.contact_name} size={38} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{conv.contact_name}</p>
          <p className="num flex items-center gap-1.5 text-xs text-ink-soft">
            <MessageCircle className="size-3.5 text-success" aria-hidden /> {CHANNEL_LABEL[conv.channel] ?? conv.channel}, {conv.contact_phone}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <Triage c={conv} />
          <label className="sr-only" htmlFor="assignee">Assigned to</label>
          <select
            id="assignee" value={conv.assignee_user_id ?? ''} onChange={(e) => change({ assignee_user_id: e.target.value || null })}
            className="rounded-[9px] border border-line bg-surface px-2 py-1.5 text-[13px]"
          >
            <option value="">Not assigned</option>
            {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name || m.email}</option>)}
          </select>
          <button type="button" className={chip} onClick={() => change({ ai_enabled: conv.ai_enabled === false })}>
            <Bot className="size-3.5" aria-hidden /> {conv.ai_enabled === false ? 'Hand back to AI' : 'Pause AI'}
          </button>
          <button type="button" className={chip} onClick={() => change({ status: closed ? 'open' : 'closed' })}>
            {closed ? 'Reopen' : 'Close chat'}
          </button>
          <a href={`tel:${conv.contact_phone}`} className={chip}>
            <Phone className="size-3.5" aria-hidden /> Call
          </a>
        </div>
      </header>
      {needsHuman(conv) && (
        <p className="border-b border-line bg-coral-soft/60 px-5 py-2 text-[13px] text-ink">
          {conv.handover_reason === 'urgent' ? 'Urgent words in this chat. The AI stopped; please reply yourself.'
            : conv.handover_reason === 'staff' ? 'The AI handed this chat to your team (price, medicine or a complaint).'
              : 'The AI is paused on this chat. Your team replies.'}
        </p>
      )}
      <div className="chat-canvas min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-10">
        {msgs.error && <ErrorNote message={msgs.error} />}
        {msgs.data?.map((m, i) => {
          const newDay = i === 0 || dayLabel(m.created_at) !== dayLabel(msgs.data![i - 1].created_at);
          const out = m.direction === 'out';
          return (
            <div key={m.id}>
              {newDay && (
                <p className="my-4 text-center"><span className="rounded-full bg-surface px-3 py-1 text-xs text-ink-soft shadow-sm">{dayLabel(m.created_at)}</span></p>
              )}
              <div className={`mb-1.5 flex ${out ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[72%] rounded-[14px] px-3.5 py-2 shadow-sm ${out ? 'rounded-br-[4px] bg-indigo text-white' : 'rounded-bl-[4px] bg-surface'}`}>
                  <p className="leading-relaxed break-words whitespace-pre-wrap">{m.body}</p>
                  <p className={`num mt-0.5 flex items-center justify-end gap-1 text-[11px] ${out ? 'text-white/70' : 'text-ink-faint'}`}>
                    {time(m.created_at)}
                    {out && (m.status === 'queued'
                      ? <span className="inline-flex items-center gap-0.5"><Clock className="size-3" aria-hidden />Queued</span>
                      : m.status === 'failed' ? <AlertCircle className="size-3" aria-label="Not delivered" />
                        : m.status === 'sent' ? <Check className="size-3" aria-label="Sent" />
                          : <CheckCheck className={`size-3 ${m.status === 'read' ? 'text-sky-300' : ''}`} aria-label={m.status === 'read' ? 'Read' : 'Delivered'} />)}
                  </p>
                  {out && m.status === 'failed' && <p className="mt-0.5 text-[11px] text-white/80">Not delivered{m.error ? `: ${m.error}` : ''}</p>}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="border-t border-line bg-surface px-4 py-3">
        {error && <p role="alert" className="mb-2 text-danger">{error}</p>}
        {wa && !windowOpen(conv) && !tpl && (
          <p className="mb-2 rounded-[9px] bg-paper px-3 py-2 text-xs text-ink-soft">
            {conv.contact_name} last wrote more than 24 hours ago. WhatsApp lets you start again only with an approved template.
          </p>
        )}
        {tpl && (
          <div className="mb-2 rounded-[9px] bg-paper p-2.5 text-xs">
            <p className="flex items-center justify-between gap-2 font-medium text-ink">Template “{tpl.name}”
              <button type="button" className="text-ink-soft underline" onClick={() => { setTpl(undefined); setParams([]); }}>Remove</button>
            </p>
            <p className="mt-1 whitespace-pre-wrap text-ink-soft">{tpl.body.replace(/\{\{(\d+)\}\}/g, (g, n) => params[Number(n) - 1]?.trim() || g)}</p>
            {gaps > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {Array.from({ length: gaps }, (_, i) => (
                  <input key={i} aria-label={tpl.variables[i] || `Fill-in ${i + 1}`} placeholder={tpl.variables[i] || `{{${i + 1}}}`} value={params[i] ?? ''}
                    onChange={(e) => setParams(Object.assign([...params], { [i]: e.target.value }))}
                    className="w-36 rounded-[8px] border border-line bg-surface px-2 py-1 text-[13px]" />
                ))}
              </div>
            )}
          </div>
        )}
        <div className="flex items-end gap-2 rounded-[12px] border border-line bg-paper p-1.5 focus-within:border-indigo/50 focus-within:bg-surface">
          {templates.length > 0 && (
            <select
              aria-label="Use a template" value=""
              onChange={(e) => {
                const t = templates.find((x) => x.id === e.target.value);
                if (t && wa) { setTpl(t); setParams(gapCount(t.body) ? ['{name}'] : []); } else if (t) setDraft(t.body);
              }}
              className="h-9 max-w-36 rounded-[9px] border border-line bg-surface px-2 text-[13px] text-ink-soft"
            >
              <option value="">Template…</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}{t.provider_status === 'approved' ? '' : ' (not approved)'}</option>)}
            </select>
          )}
          <label htmlFor="reply" className="sr-only">Reply</label>
          <textarea
            id="reply" rows={1} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} disabled={!!tpl}
            placeholder={tpl ? 'Sending the template' : 'Write a reply'} className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 outline-none"
          />
          <button disabled={!ready || sending} aria-label="Send reply" className="grid size-9 place-items-center rounded-[9px] bg-indigo text-white disabled:opacity-35">
            <SendHorizonal className="size-4" aria-hidden />
          </button>
        </div>
        <p className="mt-1.5 px-1 text-xs text-ink-faint">Enter sends, Shift+Enter adds a line. {'{name}'} in a fill-in becomes the customer’s name. Replies stay queued until your {CHANNEL_LABEL[conv.channel] ?? conv.channel} account is connected.</p>
      </form>
    </section>
  );
}

const EVENT_TEXT: Record<string, (p: Record<string, string>) => string> = {
  inbound_message: (p) => `Messaged: “${p.preview}”`,
  outbound_message: () => 'You replied',
  lead_created: () => 'Became a lead',
  deal_stage_changed: (p) => `Moved to ${STAGE_LABEL[p.to] ?? p.to}`,
};

function ContactPanel({ conv }: { conv: Conversation }) {
  const timeline = useApi<TimelineEvent[]>(`/contacts/${conv.contact}/timeline`, 10000);
  const deals = useList<Deal>('/crm/deals?limit=500');
  const deal = deals.data?.find((d) => d.contact === conv.contact && !['won', 'lost'].includes(d.stage))
    ?? deals.data?.find((d) => d.contact === conv.contact);

  const move = async (stage: string) => {
    if (!deal) return;
    await api(`/crm/deals/${deal.id}`, { method: 'PATCH', body: { stage } });
    deals.reload(); timeline.reload();
  };
  const reached = deal ? STAGES.indexOf(deal.stage) : -1;

  return (
    <aside aria-label="Customer" className="hidden min-h-0 flex-col overflow-y-auto border-l border-line bg-surface xl:flex">
      <div className="flex flex-col items-center gap-1 px-5 pt-7 pb-5 text-center">
        <Avatar name={conv.contact_name} size={64} />
        <p className="mt-2 text-[16px] font-semibold">{conv.contact_name}</p>
        <p className="num text-ink-soft">{conv.contact_phone}</p>
      </div>
      {deal && (
        <div className="mx-4 rounded-[12px] border border-line p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-medium">Lead</p>
            {deal.value_paise > 0 && <p className="num font-semibold">{inr(deal.value_paise)}</p>}
          </div>
          {/* Stage stepper: the pipeline as clickable steps. Lost sits apart. */}
          <ol className="flex gap-1" aria-label="Lead stage">
            {STAGES.filter((s) => s !== 'lost').map((s, i) => {
              const done = deal.stage !== 'lost' && i <= reached;
              return (
                <li key={s} className="flex-1">
                  <button
                    onClick={() => move(s)} aria-current={deal.stage === s ? 'step' : undefined}
                    className="group w-full text-left" title={`Move to ${STAGE_LABEL[s]}`}
                  >
                    <span className="block h-1.5 rounded-full transition-colors" style={{ background: done ? stageColor(deal.stage) : 'var(--line)' }} />
                    <span className={`mt-1.5 block text-[11px] ${deal.stage === s ? 'font-semibold text-ink' : 'text-ink-faint group-hover:text-ink-soft'}`}>{STAGE_LABEL[s]}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="mt-3 flex items-center justify-between">
            {deal.qualified_at && deal.source.startsWith('marketing:') ? <ResultBadge label="Counted as a result" /> : <span />}
            <button onClick={() => move('lost')} className={`text-xs ${deal.stage === 'lost' ? 'font-semibold text-danger' : 'text-ink-faint hover:text-danger'}`}>
              {deal.stage === 'lost' ? 'Marked lost' : 'Mark lost'}
            </button>
          </div>
        </div>
      )}
      <div className="p-5">
        <h2 className="mb-3 font-medium">History</h2>
        <ol className="space-y-4 border-l-2 border-line pl-4">
          {timeline.data?.map((e) => (
            <li key={e.id} className="relative">
              <span
                className="absolute top-1 -left-[23px] size-3 rounded-full border-2 border-surface"
                style={{ background: e.type === 'deal_stage_changed' ? stageColor(e.payload.to) : 'var(--ink-faint)' }} aria-hidden
              />
              <p className="leading-snug">{(EVENT_TEXT[e.type] ?? (() => e.type))(e.payload)}</p>
              <p className="num text-xs text-ink-faint">{dayLabel(e.occurred_at)}, {time(e.occurred_at)}</p>
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}

/** Dev only: stand-in for the WhatsApp webhook until the real adapter is verified and built. */
function SimulateInbound({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api('/marketing/dev/inbound', { method: 'POST', body: f });
      setOpen(false); setError(undefined); onDone();
    } catch (err) { setError((err as Error).message); }
  };
  if (!import.meta.env.DEV) return null;
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="inline-flex items-center gap-1.5 rounded-[8px] px-2 py-1 text-xs text-indigo hover:bg-indigo-soft">
        <FlaskConical className="size-3.5" aria-hidden /> Test message
      </button>
      {open && (
        <form onSubmit={submit} className="panel absolute right-0 z-10 mt-1 w-72 space-y-2 p-3">
          <p className="text-xs text-ink-soft">Pretend a customer messaged your WhatsApp number.</p>
          <input name="profile_name" placeholder="Name" aria-label="Customer name" className="w-full rounded-[8px] border border-line px-2.5 py-1.5" />
          <input name="from_phone" required placeholder="Mobile, e.g. 98765 43210" aria-label="Customer mobile" className="w-full rounded-[8px] border border-line px-2.5 py-1.5" />
          <textarea name="text" required placeholder="Message" aria-label="Message" rows={2} className="w-full rounded-[8px] border border-line px-2.5 py-1.5" />
          {error && <p role="alert" className="text-xs text-danger">{error}</p>}
          <button className="w-full rounded-[8px] bg-indigo py-2 font-medium text-white">Receive message</button>
        </form>
      )}
    </div>
  );
}
