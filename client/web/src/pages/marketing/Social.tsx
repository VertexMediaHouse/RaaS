import { Plus, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { type ChannelAccount, type MarketingSummary, api, useApi, useList } from '../../api';
import { shortDate, time } from '../../format';
import { CHANNEL_LABEL, DemoStrip, ErrorNote, Field, Modal, PageHeader, Stat, btn, inputCls } from '../../ui';

type Target = { id: string; channel_account: string; channel: string; status: string; metrics: Record<string, number | string>; error: string };
type Post = { id: string; body: string; scheduled_at: string | null; status: 'draft' | 'scheduled' | 'published' | 'failed'; ai_generated: boolean; targets: Target[] };
const SOCIAL = 'instagram,facebook,linkedin,google_business';
// datetime-local wants local "YYYY-MM-DDTHH:mm"; the API speaks ISO.
const localInput = (d: Date) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const thisMonday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
/** 10 am on `day`, or tomorrow 10 am. The calendar shows dated posts only, so a post always gets a time. */
const tenAm = (day?: Date) => { const d = day ? new Date(day) : new Date(); if (!day) d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); return d; };

/** New or edited post: body, time, where it goes. Targets are rows in /marketing/post-targets. */
function PostEditor({ post, day, accounts, onClose, onSaved }: { post?: Post; day?: Date; accounts: ChannelAccount[]; onClose: () => void; onSaved: () => void }) {
  const [body, setBody] = useState(post?.body ?? '');
  const [at, setAt] = useState(() => localInput(post?.scheduled_at ? new Date(post.scheduled_at) : tenAm(day)));
  const [picked, setPicked] = useState<Set<string>>(() => new Set(post ? post.targets.map((t) => t.channel_account) : accounts.map((a) => a.id)));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const fields = { body, scheduled_at: new Date(at).toISOString() };
      const p = post ? await api<Post>(`/marketing/posts/${post.id}`, { method: 'PATCH', body: fields }) : await api<Post>('/marketing/posts', { method: 'POST', body: { ...fields, status: 'draft' } });
      const had = new Map((post?.targets ?? []).map((t) => [t.channel_account, t.id]));
      await Promise.all([
        ...[...picked].filter((a) => !had.has(a)).map((a) => api('/marketing/post-targets', { method: 'POST', body: { post: p.id, channel_account: a } })),
        ...[...had].filter(([a]) => !picked.has(a)).map(([, id]) => api(`/marketing/post-targets/${id}`, { method: 'DELETE' })),
      ]);
      onSaved();
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  const flip = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <Modal title={post ? 'Edit post' : 'Create post'} onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        {error && <ErrorNote message={error} />}
        <Field label="Post"><textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={2200} className={inputCls} autoFocus /></Field>
        <Field label="Goes live on"><input type="datetime-local" required value={at} onChange={(e) => setAt(e.target.value)} className={inputCls} /></Field>
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium">Post to</legend>
          {accounts.length === 0 && <p className="text-[12.5px] text-ink-soft">No Instagram, Facebook, LinkedIn or Google page connected yet. <a href="#/settings" className="underline">Connect one in Integrations</a>.</p>}
          <div className="flex flex-wrap gap-3">
            {accounts.map((a) => (
              <label key={a.id} className="flex items-center gap-1.5 text-[13px]">
                <input type="checkbox" checked={picked.has(a.id)} onChange={() => flip(a.id)} className="size-4 accent-ink" />{CHANNEL_LABEL[a.channel] ?? a.channel} · {a.display_name}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="text-[12.5px] text-ink-soft">Saved as a draft. It goes live only after you approve it.</p>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
          <button type="button" className={btn.dark} disabled={busy || !body.trim() || !at} onClick={save}>{busy ? 'Saving…' : 'Save draft'}</button>
        </div>
      </div>
    </Modal>
  );
}

const STATUS: Record<Post['status'], [string, string]> = {
  draft: ['Needs approval', 'bg-coral-soft text-coral'], scheduled: ['Scheduled', 'bg-indigo-soft text-indigo'],
  published: ['Published', 'bg-success-soft text-success'], failed: ['Failed', 'bg-paper text-ink-soft'],
};
/** Likes, reach and the rest, summed over the post's platforms. */
const metrics = (p: Post) => Object.entries(p.targets.reduce<Record<string, number>>((m, t) => {
  for (const [k, v] of Object.entries(t.metrics)) if (typeof v === 'number') m[k] = (m[k] ?? 0) + v;
  return m;
}, {})).map(([k, v]) => `${v.toLocaleString('en-IN')} ${k.replace(/_/g, ' ')}`).join(' · ');

function PostCard({ p, onApprove, onEdit, onReject }: { p: Post; onApprove: () => void; onEdit: () => void; onReject: () => void }) {
  const [label, tone] = STATUS[p.status];
  const open = p.status === 'draft' || p.status === 'scheduled';
  return (
    <div className="flex flex-col gap-2 rounded-[10px] border border-line bg-surface p-2.5">
      <span className="num text-[11.5px] text-ink-soft">{time(p.scheduled_at!)}</span>
      <span className="text-[12.5px] leading-snug font-medium text-ink">{p.body}</span>
      <span className={`self-start rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${tone}`}>{label}</span>
      {p.targets.length > 0 && <span className="text-[11.5px] text-ink-soft">{p.targets.map((t) => CHANNEL_LABEL[t.channel] ?? t.channel).join(' · ')}</span>}
      {metrics(p) && <span className="text-[11.5px] text-ink-soft">{metrics(p)}</span>}
      {p.targets.filter((t) => t.error).map((t) => <span key={t.id} className="text-[11.5px] text-danger">{CHANNEL_LABEL[t.channel] ?? t.channel} said: {t.error}</span>)}
      {p.targets.filter((t) => typeof t.metrics.url === 'string' && t.metrics.url).map((t) => (
        <a key={t.id} href={String(t.metrics.url)} target="_blank" rel="noreferrer" className="text-[11.5px] text-ink underline">See on {CHANNEL_LABEL[t.channel] ?? t.channel}</a>
      ))}
      {open && (
        <span className="flex flex-wrap gap-2">
          {p.status === 'draft' && <button type="button" onClick={onApprove} className="text-[11.5px] font-semibold text-ink underline">Approve</button>}
          <button type="button" onClick={onEdit} className="text-[11.5px] text-ink-soft underline">Edit</button>
          {p.status === 'draft' && <button type="button" onClick={onReject} className="text-[11.5px] text-danger underline">Reject</button>}
        </span>
      )}
    </div>
  );
}

export default function Social() {
  const [monday, setMonday] = useState(thisMonday);
  const week = (n: number) => setMonday((m) => new Date(m.getFullYear(), m.getMonth(), m.getDate() + 7 * n));
  const accounts = useList<ChannelAccount>(`/marketing/channel-accounts?channel=${SOCIAL}`);
  const [editing, setEditing] = useState<{ post?: Post; day?: Date } | null>(() => (/[?&]new=1/.test(location.hash) ? {} : null));
  const days = Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
  const posts = useList<Post>(`/marketing/posts?from=${iso(days[0])}&to=${iso(days[6])}&limit=200`);
  const summary = useApi<MarketingSummary>('/marketing/summary').data;
  const [error, setError] = useState<string>();
  const drafts = posts.data?.filter((p) => p.status === 'draft') ?? [];
  const count = (s: string) => (summary ? summary.social.posts[s] ?? 0 : '—');
  const dmLeads = summary ? (summary.leads.by_channel.instagram ?? 0) + (summary.leads.by_channel.facebook ?? 0) : '—';
  const run = async (calls: Promise<unknown>[]) => {
    try { await Promise.all(calls); setError(undefined); } catch (e) { setError((e as Error).message); }
    posts.reload();
  };
  const approve = (ps: Post[]) => run(ps.map((p) => api(`/marketing/posts/${p.id}`, { method: 'PATCH', body: { status: 'scheduled' } })));
  const reject = (p: Post) => confirm('Reject this post? The draft is deleted.') && run([api(`/marketing/posts/${p.id}`, { method: 'DELETE' })]);
  const today = iso(new Date());
  const onThisWeek = iso(monday) === iso(thisMonday());

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing" title="Social media" sub="Instagram, Facebook, LinkedIn and Google posts. Nothing goes live without your approval.">
        <a href="#/ai-training" className={btn.ghost}><SlidersHorizontal className="size-4" aria-hidden /> Brand settings</a>
        <button type="button" onClick={() => setEditing({})} className={btn.primary}><Plus className="size-4" aria-hidden /> Create post</button>
      </PageHeader>
      <DemoStrip connect={accounts.data?.length === 0}>Approved posts for Google go on your Business Profile at their time. Instagram, Facebook and LinkedIn are not published yet: that turns on once each platform is verified.</DemoStrip>
      <div className="space-y-5 px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Published" value={count('published')} sub="this month" />
          <Stat label="Scheduled" value={count('scheduled')} sub="this month" />
          <Stat label="Needs approval" value={count('draft')} sub="nothing goes live without you" />
          <Stat label="DMs turned into leads" value={dmLeads} sub="sent to the inbox" />
        </div>
        <section aria-labelledby="social-cal" className="panel min-w-0 space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Previous week" onClick={() => week(-1)} className={btn.ghost}>‹</button>
              <button type="button" onClick={() => setMonday(thisMonday())} disabled={onThisWeek} className={btn.ghost}>Today</button>
              <button type="button" aria-label="Next week" onClick={() => week(1)} className={btn.ghost}>›</button>
              <h2 id="social-cal" className="ml-1 text-[15px] font-semibold text-ink">Content calendar · {shortDate(iso(days[0]))} to {shortDate(iso(days[6]))}</h2>
            </div>
            {drafts.length > 0 && <button type="button" onClick={() => approve(drafts)} className={btn.dark}>Approve all {drafts.length}</button>}
          </div>
          {(error ?? posts.error) && <ErrorNote message={(error ?? posts.error)!} />}
          <div className="overflow-x-auto">
            <div className="grid min-w-[1080px] grid-cols-7 gap-2.5">
              {days.map((d) => {
                const mine = posts.data?.filter((p) => p.scheduled_at && iso(new Date(p.scheduled_at)) === iso(d)) ?? [];
                const isToday = iso(d) === today;
                return (
                  <div key={iso(d)} className={`flex min-w-0 flex-col gap-2.5 rounded-[12px] p-2.5 ${isToday ? 'bg-coral-soft' : 'bg-paper'}`}>
                    <div className="flex items-baseline justify-between px-0.5">
                      <span className="text-[12.5px] text-ink-soft">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                      <span className={`num text-[18px] font-semibold ${isToday ? 'text-coral' : 'text-ink'}`}>{d.getDate()}</span>
                    </div>
                    {mine.map((p) => (
                      <PostCard key={p.id} p={p} onApprove={() => approve([p])} onEdit={() => setEditing({ post: p })} onReject={() => reject(p)} />
                    ))}
                    {iso(d) >= today && (
                      <button
                        type="button" onClick={() => setEditing({ day: d })} aria-label={`Plan a post on ${shortDate(iso(d))}`}
                        className="rounded-[10px] border border-dashed border-line px-2.5 py-3 text-center text-[12px] text-ink-soft hover:border-ink/30 hover:bg-surface hover:text-ink"
                      >
                        {mine.length ? '+ Add another' : 'No post planned · add one'}
                      </button>
                    )}
                    {iso(d) < today && mine.length === 0 && <p className="px-2.5 py-3 text-center text-[12px] text-ink-faint">No post</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
      {editing && (
        <PostEditor post={editing.post} day={editing.day} accounts={accounts.data ?? []} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); posts.reload(); }} />
      )}
    </div>
  );
}
