import { BadgeCheck, Plus, Store } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api, useApi, useList } from '../api';
import { ago, inr, shortDate } from '../format';
import { Chip, FilterSelect, FormError, Panel, plural, useRun } from '../kit';
import { Empty, ErrorNote, Field, Loading, Modal, PageHeader, SegmentedTabs, btn, inputCls } from '../ui';

export type Profile = { display_name: string; city: string; industries: string[]; description: string; gstin_verified: boolean };
export type Requirement = {
  id: string; title: string; description: string; category: string; city: string; quantity: string; closes_on: string | null;
  budget_min_paise: number | null; budget_max_paise: number | null; status: 'open' | 'closed' | 'fulfilled'; created_at: string;
  buyer: string; buyer_verified: boolean; mine: boolean;
};
export type Quote = {
  id: string; requirement: string; message: string; price_paise: number | null; status: 'sent' | 'shortlisted' | 'accepted' | 'declined';
  seller: string; requirement_title: string | null; mine: boolean; created_at: string;
};
type Message = { id: string; body: string; sender: string; mine: boolean; created_at: string };

const TABS = ['For you', 'All', 'My posts'] as const;
const TONE = { sent: 'plain', shortlisted: 'warn', accepted: 'good', declined: 'bad' } as const;
const STATUS = { sent: 'Sent', shortlisted: 'Shortlisted', accepted: 'Accepted', declined: 'Declined' };
const rupees = (v: string) => (v.trim() ? Math.round(Number(v) * 100) : null);
const options = (values: string[]): [string, string][] => [['all', 'All'], ...[...new Set(values.filter(Boolean))].sort().map((v): [string, string] => [v, v])];

export default function Requirements() {
  const profile = useApi<Profile | null>('/marketplace/profile');
  const reqs = useList<Requirement>('/marketplace/requirements?limit=500');
  const quotes = useList<Quote>('/marketplace/responses?limit=500');
  const [tab, setTab] = useState<(typeof TABS)[number]>('For you');
  const [filter, setFilter] = useState({ city: 'all', category: 'all' });
  const [open, setOpen] = useState<Requirement>();
  const [editProfile, setEditProfile] = useState(false);
  const reload = () => Promise.all([reqs.reload(), quotes.reload()]);

  const me = profile.data;
  const mine = (reqs.data ?? []).filter((r) => r.mine);
  const others = (reqs.data ?? []).filter((r) => !r.mine && r.status === 'open');
  const industries = (me?.industries ?? []).map((i) => i.toLowerCase());
  const matches = (r: Requirement) => industries.includes(r.category.toLowerCase());
  const pool = tab === 'My posts' ? mine : tab === 'For you' && industries.length ? others.filter(matches) : others;
  const rows = pool.filter((r) => (filter.city === 'all' || r.city === filter.city) && (filter.category === 'all' || r.category === filter.category));
  const myQuote = (r: Requirement) => quotes.data?.find((q) => q.mine && q.requirement === r.id);
  const received = (r: Requirement) => (quotes.data ?? []).filter((q) => q.requirement === r.id && !q.mine);
  const err = profile.error || reqs.error || quotes.error;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Requirement board" breadcrumb="Requirements"
        sub="Businesses on RaaS post what they need; others send quotes. Every quote you send becomes a lead in Sales.">
        <button type="button" className={btn.ghost} onClick={() => setEditProfile(true)}><Store className="size-4" />{me ? 'Your profile' : 'Set up your profile'}</button>
      </PageHeader>
      {err && <ErrorNote message={err} />}
      {!reqs.data || !quotes.data || profile.data === undefined ? !err && <Loading /> : (
        <div className="space-y-4 px-6 lg:px-8">
          {!me && (
            <p role="note" className="flex flex-wrap items-center gap-3 rounded-[10px] border border-line bg-paper px-4 py-2.5 text-[13px]">
              Other businesses see your name before they deal with you. Fill in your profile to post or quote.
              <button type="button" className={btn.dark} onClick={() => setEditProfile(true)}>Set up profile</button>
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedTabs options={[...TABS]} value={tab} onChange={(t) => { setTab(t); setFilter({ city: 'all', category: 'all' }); }} />
            <FilterSelect label="City" value={filter.city} onChange={(city) => setFilter({ ...filter, city })} options={options(pool.map((r) => r.city))} />
            <FilterSelect label="Category" value={filter.category} onChange={(category) => setFilter({ ...filter, category })} options={options(pool.map((r) => r.category))} />
            <span className="ml-auto text-xs text-ink-soft">
              {tab === 'My posts' ? plural(rows.length, 'post') : industries.length ? `${plural(others.filter(matches).length, 'requirement')} match your products` : plural(rows.length, 'open requirement')}
            </span>
          </div>
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            {rows.length ? (
              <div className="grid items-start gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(280px,100%),1fr))]">
                {rows.map((r) => {
                  const q = myQuote(r);
                  const got = received(r);
                  return (
                    <article key={r.id} className="flex flex-col gap-3 rounded-[14px] border border-line bg-surface p-4">
                      <div className="flex items-center justify-between gap-2 text-xs text-ink-soft">
                        {r.mine ? <Chip tone={r.status === 'open' ? 'dark' : 'plain'}>{r.status === 'open' ? 'Open' : r.status === 'fulfilled' ? 'Fulfilled' : 'Closed'}</Chip>
                          : matches(r) ? <Chip tone="good">Matches your products</Chip> : <span>{r.category}</span>}
                        <span>{ago(r.created_at)}</span>
                      </div>
                      <h2 className="text-[15px] leading-snug font-semibold">{r.title}</h2>
                      <dl className="grid grid-cols-[88px_1fr] gap-x-2 gap-y-1 text-[13px]">
                        <dt className="text-ink-soft">Quantity</dt><dd>{r.quantity || '–'}</dd>
                        <dt className="text-ink-soft">Deliver to</dt><dd>{r.city || '–'}</dd>
                        <dt className="text-ink-soft">Needed by</dt><dd>{r.closes_on ? shortDate(r.closes_on) : '–'}</dd>
                      </dl>
                      <div className="flex items-end justify-between gap-2 border-t border-line pt-2.5">
                        <span className="min-w-0 text-xs">
                          <span className="block truncate font-medium">{r.mine ? 'You' : r.buyer}</span>
                          {r.buyer_verified && <span className="inline-flex items-center gap-1 text-ink-soft"><BadgeCheck className="size-3.5" />GST checked</span>}
                        </span>
                        {r.mine ? <span className="flex items-center gap-2 text-xs text-ink-soft">{plural(got.length, 'quote')}
                          <button type="button" className={btn.ghost} onClick={() => setOpen(r)} aria-label={`Compare quotes for ${r.title}`}>Compare</button></span>
                          : q ? <span className="flex items-center gap-2"><Chip tone={TONE[q.status]}>{`You quoted · ${STATUS[q.status]}`}</Chip>
                            <button type="button" className={btn.ghost} onClick={() => setOpen(r)} aria-label={`View ${r.title}`}>View</button></span>
                            : <button type="button" className={btn.dark} onClick={() => (me ? setOpen(r) : setEditProfile(true))} aria-label={`Send quote for ${r.title}`}>Send quote</button>}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : <Empty title={tab === 'My posts' ? 'Nothing posted yet' : 'No requirements here'}>{tab === 'My posts' ? 'Post what you need and businesses send quotes.' : 'Try All, or another city or category.'}</Empty>}
            <div className="space-y-4">
              <PostForm ready={!!me} onPosted={reload} onNeedProfile={() => setEditProfile(true)} />
              <Panel title="My posts">
                {mine.filter((r) => r.status === 'open').length ? (
                  <ul className="divide-y divide-line">
                    {mine.filter((r) => r.status === 'open').map((r) => {
                      const got = received(r);
                      const low = Math.min(...got.map((q) => q.price_paise ?? Infinity));
                      return (
                        <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3">
                          <span className="min-w-0 text-[13px]"><span className="block truncate font-medium">{r.title}</span>
                            <span className="text-xs text-ink-soft">{plural(got.length, 'quote')}{Number.isFinite(low) ? ` · lowest ${inr(low)}` : ''}</span></span>
                          {got.length > 0 && <button type="button" className={btn.ghost} onClick={() => setOpen(r)}>Compare</button>}
                        </li>
                      );
                    })}
                  </ul>
                ) : <p className="p-5 text-[13px] text-ink-soft">No open posts.</p>}
              </Panel>
            </div>
          </div>
        </div>
      )}
      {editProfile && <ProfileForm profile={me ?? null} onClose={() => setEditProfile(false)} onSaved={profile.reload} />}
      {open && (open.mine ? <Compare req={open} quotes={received(open)} onClose={() => setOpen(undefined)} onDone={reload} />
        : <QuoteForm req={open} quote={myQuote(open)} onClose={() => setOpen(undefined)} onDone={reload} />)}
    </div>
  );
}

function PostForm({ ready, onPosted, onNeedProfile }: { ready: boolean; onPosted: () => unknown; onNeedProfile: () => void }) {
  const blank = { title: '', quantity: '', closes_on: '', city: '', category: '', description: '' };
  const [f, setF] = useState(blank);
  const { run, busy, error } = useRun(onPosted);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return onNeedProfile();
    if (await run(() => api('/marketplace/requirements', { method: 'POST', body: { ...f, closes_on: f.closes_on || null } }))) setF(blank);
  };
  return (
    <Panel title="Post a requirement">
      <form onSubmit={submit} className="space-y-3 p-5">
        <Field label="What do you need?"><input className={inputCls} required value={f.title} onChange={set('title')} placeholder="e.g. 2,000 cartons, 5-ply" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity"><input className={inputCls} value={f.quantity} onChange={set('quantity')} placeholder="2,000" /></Field>
          <Field label="Needed by"><input className={inputCls} type="date" value={f.closes_on} onChange={set('closes_on')} /></Field>
          <Field label="Deliver to"><input className={inputCls} value={f.city} onChange={set('city')} placeholder="City" /></Field>
          <Field label="Category"><input className={inputCls} value={f.category} onChange={set('category')} placeholder="Packaging" /></Field>
        </div>
        <Field label="Details"><textarea className={inputCls} rows={2} value={f.description} onChange={set('description')} /></Field>
        <FormError message={error} />
        <button type="submit" className={`${btn.primary} w-full`} disabled={busy}><Plus className="size-4" />Post requirement</button>
      </form>
    </Panel>
  );
}

function Facts({ req: r }: { req: Requirement }) {
  const budget = [r.budget_min_paise, r.budget_max_paise].filter((v) => v != null).map((v) => inr(v!)).join(' – ');
  return (
    <>
      <p className="text-xs text-ink-soft">{[r.mine ? 'You' : r.buyer, r.city, r.quantity, r.closes_on && `by ${shortDate(r.closes_on)}`, budget && `budget ${budget}`].filter(Boolean).join(' · ')}</p>
      {r.description && <p className="mt-2 text-[13px] whitespace-pre-line">{r.description}</p>}
    </>
  );
}

function QuoteForm({ req, quote, onClose, onDone }: { req: Requirement; quote?: Quote; onClose: () => void; onDone: () => unknown }) {
  const [f, setF] = useState({ message: quote?.message ?? '', price: quote?.price_paise != null ? String(quote.price_paise / 100) : '' });
  const { run, busy, error } = useRun(onDone);
  const editable = !quote || quote.status === 'sent';
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { message: f.message, price_paise: rupees(f.price) };
    if (await run(() => (quote ? api(`/marketplace/responses/${quote.id}`, { method: 'PATCH', body }) : api('/marketplace/responses', { method: 'POST', body: { ...body, requirement: req.id } })))) onClose();
  };
  return (
    <Modal title={req.title} onClose={onClose}>
      <Facts req={req} />
      {quote && <p className="mt-3"><Chip tone={TONE[quote.status]}>{`Your quote · ${STATUS[quote.status]}`}</Chip></p>}
      <form onSubmit={submit} className="mt-4 space-y-3">
        <Field label="Your quote"><textarea className={inputCls} rows={3} required disabled={!editable} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="Rate, delivery time, terms" /></Field>
        <Field label="Total price (₹)"><input className={inputCls} type="number" min="0" step="0.01" disabled={!editable} value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
        <FormError message={error} />
        {editable && (
          <div className="flex justify-end gap-2">
            {quote && <button type="button" className={btn.danger} disabled={busy} onClick={async () => { if (await run(() => api(`/marketplace/responses/${quote.id}`, { method: 'DELETE' }))) onClose(); }}>Withdraw</button>}
            <button type="submit" className={btn.primary} disabled={busy}>{quote ? 'Save quote' : 'Send quote'}</button>
          </div>
        )}
      </form>
      {quote && <Thread response={quote.id} />}
    </Modal>
  );
}

function Compare({ req, quotes, onClose, onDone }: { req: Requirement; quotes: Quote[]; onClose: () => void; onDone: () => unknown }) {
  const [chat, setChat] = useState<string>();
  const { run, busy, error } = useRun(onDone);
  const sorted = [...quotes].sort((a, b) => (a.price_paise ?? Infinity) - (b.price_paise ?? Infinity));
  const decide = (q: Quote, verb: 'shortlist' | 'accept' | 'decline') => run(() => api(`/marketplace/responses/${q.id}/${verb}`, { method: 'POST' }));
  const close = (status: 'fulfilled' | 'closed') => run(() => api(`/marketplace/requirements/${req.id}`, { method: 'PATCH', body: { status } })).then((ok) => ok && onClose());
  return (
    <Modal title={req.title} onClose={onClose}>
      <Facts req={req} />
      <FormError message={error} />
      {sorted.length ? (
        <ul className="mt-4 divide-y divide-line rounded-[12px] border border-line">
          {sorted.map((q) => (
            <li key={q.id} className="space-y-2 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium">{q.seller}</span>
                <span className="flex items-center gap-2"><span className="num text-[13px] font-semibold">{q.price_paise != null ? inr(q.price_paise) : 'No price'}</span><Chip tone={TONE[q.status]}>{STATUS[q.status]}</Chip></span>
              </div>
              <p className="text-[13px] text-ink-soft">{q.message}</p>
              <div className="flex flex-wrap gap-2">
                {q.status === 'sent' && <button type="button" className={btn.ghost} disabled={busy} onClick={() => decide(q, 'shortlist')} aria-label={`Shortlist ${q.seller}`}>Shortlist</button>}
                {['sent', 'shortlisted'].includes(q.status) && <>
                  <button type="button" className={btn.dark} disabled={busy} onClick={() => decide(q, 'accept')} aria-label={`Accept ${q.seller}`}>Accept</button>
                  <button type="button" className={btn.ghost} disabled={busy} onClick={() => decide(q, 'decline')} aria-label={`Decline ${q.seller}`}>Decline</button></>}
                <button type="button" className={btn.ghost} onClick={() => setChat(chat === q.id ? undefined : q.id)} aria-label={`Chat with ${q.seller}`}>{chat === q.id ? 'Hide chat' : 'Chat'}</button>
              </div>
              {chat === q.id && <Thread response={q.id} />}
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 text-[13px] text-ink-soft">No quotes yet. Businesses that match see it on their board.</p>}
      {req.status === 'open' && (
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {!quotes.length && <button type="button" className={btn.danger} disabled={busy} onClick={() => run(() => api(`/marketplace/requirements/${req.id}`, { method: 'DELETE' })).then((ok) => ok && onClose())}>Delete</button>}
          <button type="button" className={btn.ghost} disabled={busy} onClick={() => close('closed')}>Close without buying</button>
          <button type="button" className={btn.primary} disabled={busy} onClick={() => close('fulfilled')}>Mark fulfilled</button>
        </div>
      )}
    </Modal>
  );
}

function Thread({ response }: { response: string }) {
  const msgs = useList<Message>(`/marketplace/messages?response=${response}&limit=500`);
  const [body, setBody] = useState('');
  const { run, busy, error } = useRun(msgs.reload);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => api('/marketplace/messages', { method: 'POST', body: { response, body } }))) setBody('');
  };
  return (
    <div className="mt-3 space-y-2 rounded-[10px] bg-paper p-3">
      {(msgs.data ?? []).map((m) => (
        <p key={m.id} className={`max-w-[85%] rounded-[10px] px-3 py-2 text-[13px] ${m.mine ? 'ml-auto bg-ink text-white' : 'bg-surface'}`}>
          {!m.mine && <span className="block text-[11px] font-medium text-ink-soft">{m.sender}</span>}{m.body}
        </p>
      ))}
      <form onSubmit={send} className="flex gap-2">
        <input className={inputCls} aria-label="Message" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a message" required />
        <button type="submit" className={btn.dark} disabled={busy}>Send</button>
      </form>
      <FormError message={error} />
    </div>
  );
}

function ProfileForm({ profile, onClose, onSaved }: { profile: Profile | null; onClose: () => void; onSaved: () => unknown }) {
  const [f, setF] = useState({ display_name: profile?.display_name ?? '', city: profile?.city ?? '', industries: (profile?.industries ?? []).join(', '), description: profile?.description ?? '' });
  const { run, busy, error } = useRun(onSaved);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { ...f, industries: f.industries.split(',').map((s) => s.trim()).filter(Boolean) };
    if (await run(() => api('/marketplace/profile', { method: 'PUT', body }))) onClose();
  };
  return (
    <Modal title="Your marketplace profile" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Business name"><input className={inputCls} required value={f.display_name} onChange={set('display_name')} /></Field>
        <Field label="City"><input className={inputCls} value={f.city} onChange={set('city')} /></Field>
        <Field label="What you sell (comma separated)"><input className={inputCls} value={f.industries} onChange={set('industries')} placeholder="Building material, Hardware" /></Field>
        <Field label="About"><textarea className={inputCls} rows={2} value={f.description} onChange={set('description')} /></Field>
        <p className="text-xs text-ink-soft">Requirements in these categories show under For you. {profile?.gstin_verified ? 'GST checked.' : 'The GST check is done by RaaS.'}</p>
        <FormError message={error} />
        <div className="flex justify-end"><button type="submit" className={btn.primary} disabled={busy}>Save profile</button></div>
      </form>
    </Modal>
  );
}
