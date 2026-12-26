import { Bell, ChevronsUpDown, LogOut, Search, X } from 'lucide-react';
import { type FormEvent, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { type MarketingSummary, type Me, type Tenant, allTenants, api, logout, restore, switchTenant, useApi, useList } from './api';
import { when } from './format';
import Auth from './pages/Auth';
import { isMobileHash } from './pages/m/m';
import { type Badge, ROUTES, isClinic, navFor } from './routes';
import { Avatar, ErrorNote, Loading, RaasMark, btn } from './ui';

const readHash = () => {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  return { page: Object.hasOwn(ROUTES, path) ? path : 'dashboard', q: new URLSearchParams(query).get('q') ?? '' };
};

const MobileApp = lazy(() => import('./pages/m/MobileApp'));

export default function App() {
  const [me, setMe] = useState<Me | null>(); // null = signed out
  const [tenant, setTenant] = useState<Tenant>();
  const [error, setError] = useState<string>();
  const [route, setRoute] = useState(readHash);

  const load = useCallback(async () => {
    try {
      const now = await restore();
      if (!now.me && !now.tenant && !/^#\/(login|signup)/.test(location.hash)) location.replace('#/login');
      setMe(now.me);
      setTenant(now.tenant);
      return Boolean(now.me || now.tenant);
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onHash = () => setRoute(readHash());
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  if (error)
    return (
      <div className="pt-6">
        <ErrorNote message={error} />
        <div className="flex gap-2.5 px-6 lg:px-8">
          <button type="button" onClick={() => location.reload()} className={btn.dark}>Try again</button>
          <button type="button" onClick={logout} className={btn.ghost}>Log out</button>
        </div>
      </div>
    );
  if (!tenant && me === undefined) return <Loading />;
  if (!tenant) return <Auth me={me ?? null} signup={location.hash === '#/signup'} onSignedIn={load} onOpen={setTenant} />;
  if (isMobileHash(location.hash)) return <Suspense fallback={<Loading />}><MobileApp /></Suspense>; // the clinic app on the phone
  return <Shell tenant={tenant} me={me ?? null} page={route.page} q={route.q} />;
}

type Note = { id: string; kind: string; title: string; body: string; read_at: string | null; created_at: string };
// Where a notification is handled (GET /api/notifications). Others are only marked read.
const NOTE_PAGE: Record<string, string> = {
  'crm.lead': 'pipeline', 'crm.deal_assigned': 'pipeline', 'marketing.urgent': 'inbox', 'marketing.handover': 'inbox',
  'accounting.overdue': 'invoices', 'inventory.reorder': 'inventory', task_assigned: 'tasks', task_comment: 'tasks',
  review_low: 'google', ad_disapproved: 'ads', ads_capped: 'ads', post_failed: 'social',
};
type Said = { id: string; role: string; content: string };

function Shell({ tenant, me, page: asked, q }: { tenant: Tenant; me: Me | null; page: string; q: string }) {
  const clinic = isClinic(tenant.industry);
  const page = clinic && asked === 'dashboard' ? 'clinic' : asked; // a clinic's home is the doctor's day
  const NAV = navFor(tenant.industry);
  const tenants = allTenants();
  const pinned = NAV.filter((g) => g.items.length === 1); // one-screen modules: always a link, not hidden in the switcher
  const groups = NAV.filter((g) => g.items.length > 1); // the switcher holds the rest; a clinic has none
  const mod = groups.find((g) => g.items.some((i) => i.to === page || i.also?.includes(page))) ?? groups[0];
  const [askOpen, setAskOpen] = useState(false);
  const [askPrompt, setAskPrompt] = useState('');
  const [thread, setThread] = useState<string>();
  const [said, setSaid] = useState<Said[]>([]);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string>();
  const askRef = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (askOpen) askRef.current?.showModal?.(); }, [askOpen]);
  const searchRef = useRef<HTMLInputElement>(null);
  const notes = useList<Note>('/notifications?limit=20', 60_000);
  const unread = notes.data?.filter((n) => !n.read_at).length ?? 0;
  const openNote = (n: Note) => {
    if (!n.read_at) api(`/notifications/${n.id}/read`, { method: 'POST' }).then(notes.reload, () => {});
    const to = n.kind === 'booking.booked' ? (clinic ? 'clinic/bookings' : 'meetings') : NOTE_PAGE[n.kind];
    if (to) location.hash = `#/${to}`;
    document.getElementById('notes')?.hidePopover?.();
  };

  const ask = async (e: FormEvent) => {
    e.preventDefault();
    const body = askPrompt.trim();
    if (!body || asking) return;
    setAsking(true);
    setAskError(undefined);
    setSaid((s) => [...s, { id: `mine-${s.length}`, role: 'user', content: body }]);
    setAskPrompt('');
    try {
      const id = thread ?? (await api<{ id: string }>('/assistant/threads', { method: 'POST', body: {} })).id;
      setThread(id);
      const out = await api<{ messages: Said[] }>(`/assistant/threads/${id}/messages`, { method: 'POST', body: { body } });
      setSaid(out.messages);
    } catch (err) {
      const m = (err as Error).message;
      setAskError(m.includes('(503)') ? 'Ask RaaS is not set up on this server yet (no Claude API key).' : m.includes('(502)') ? 'Ask RaaS could not answer. Try again.' : m);
      setSaid((s) => s.slice(0, -1));
      setAskPrompt(body);
    } finally {
      setAsking(false);
    }
  };
  // ponytail: the whole summary every minute for three counts. A small counts endpoint if this gets slow.
  // People without marketing.summary.view get a 403 and simply see no counts.
  const sum = useApi<MarketingSummary>('/marketing/summary', 60_000).data;
  const w = sum?.waiting_approval;
  const counts: Record<Badge, number> = {
    approvals: w ? w.campaigns + w.posts + w.reviews + (w.ads ?? 0) : 0, needs_you: sum?.needs_you ?? 0, reviews: w?.reviews ?? 0,
  };
  const count = (b?: Badge) => (b && counts[b] ? String(counts[b]) : '');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const search = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = new FormData(e.currentTarget).get('q');
    location.hash = `#/${clinic ? 'clinic/patients' : 'contacts'}?q=${encodeURIComponent(String(v ?? ''))}`;
  };

  const navLinkClass = (active: boolean) =>
    `flex items-center justify-between rounded-[8px] px-3 py-1.5 text-[13px] transition-colors ${
      active ? 'bg-white/[0.12] font-medium text-white' : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
    }`;
  const Page = ROUTES[page];

  return (
    <div className="flex h-full flex-col md:flex-row">
      {/* Dark RaaS Sidebar */}
      <nav aria-label="Main" className="flex shrink-0 flex-col bg-[#121212] text-white/70 md:w-[244px]">
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
          <RaasMark size={20} />
          <div>
            <p className="text-[16px] leading-none font-semibold tracking-tight text-white">RaaS</p>
            <p className="mt-0.5 text-[11px] text-white/45">by Vertex Tech House</p>
          </div>
        </div>

        {pinned.length > 0 && (
          <div className="flex gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-0.5">
            {pinned.map((g) => {
              const i = g.items[0];
              const on = i.to === page || Boolean(i.also?.includes(page));
              const Icon = g.icon;
              return (
                <a key={i.to} href={`#/${i.to}`} aria-current={on ? 'page' : undefined} className={navLinkClass(on)}>
                  <span className="flex items-center gap-2.5"><Icon className="size-4 shrink-0" aria-hidden />{g.label}</span>
                  {count(i.badge) && <span className="num rounded-full bg-coral px-1.5 text-[11px] font-semibold text-white">{count(i.badge)}</span>}
                </a>
              );
            })}
          </div>
        )}

        {mod && <div className="relative mx-3 mb-4 flex items-center gap-2.5 rounded-[10px] bg-white/[0.06] px-3 py-2.5">
          <mod.icon className="size-4 shrink-0 text-coral" aria-hidden />
          <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-white">{mod.label}</p>
          <ChevronsUpDown className="size-3.5 shrink-0 text-white/40" aria-hidden />
          <select
            aria-label="Module"
            value={mod.label}
            onChange={(e) => { location.hash = `#/${groups.find((g) => g.label === e.target.value)!.items[0].to}`; }}
            className="absolute inset-0 cursor-pointer text-black opacity-0"
          >
            {groups.map((g) => <option key={g.label} value={g.label}>{g.label}{count(g.badge) ? ` (${count(g.badge)})` : ''}</option>)}
          </select>
        </div>}

        <div className="flex flex-1 gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-0.5 md:overflow-y-auto">
          {mod?.items.map((i) => {
            const on = i.to === page || Boolean(i.also?.includes(page));
            return (
              <a key={i.to} href={`#/${i.to}`} aria-current={on ? 'page' : undefined} className={navLinkClass(on)}>
                <span>{i.label}</span>
                {count(i.badge) && <span className="num rounded-full bg-coral px-1.5 text-[11px] font-semibold text-white">{count(i.badge)}</span>}
              </a>
            );
          })}
        </div>

      </nav>

      {/* Main Content Area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex items-center gap-3 border-b border-line bg-surface/90 px-6 py-2.5 backdrop-blur lg:px-8">
          <form onSubmit={search} role="search" className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
            <input
              ref={searchRef}
              key={q}
              name="q"
              defaultValue={q}
              type="search"
              placeholder={clinic ? 'Search patients by name or phone' : 'Search leads, contacts, invoices, items'}
              aria-label={clinic ? 'Search patients by name or phone' : 'Search leads, contacts, invoices, items'}
              className="w-full rounded-[10px] border border-line bg-paper py-1.5 pr-8 pl-9 text-[13px] placeholder:text-ink-faint focus:bg-surface"
            />
            <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink-faint">
              /
            </kbd>
          </form>

          <div className="ml-auto flex items-center gap-2.5">
            {clinic && <a href="#/m" className="hidden text-xs font-medium text-ink-soft hover:text-ink sm:inline">Phone app</a>}
            <button
              type="button"
              onClick={() => setAskOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-xs font-medium text-white hover:bg-ink/90"
            >
              <span className="grid size-4 place-items-center rounded-full bg-white/15">
                <RaasMark size={10} />
              </span>
              Ask RaaS
            </button>
            <button
              type="button"
              popoverTarget="notes"
              aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
              className="relative grid size-8 place-items-center rounded-full border border-line bg-surface text-ink-soft hover:bg-paper"
            >
              <Bell className="size-4" aria-hidden />
              {unread > 0 && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-coral" />}
            </button>
            <div id="notes" popover="auto" style={{ inset: 'auto', top: 56, right: 24, margin: 0 }}
              className="w-[min(360px,calc(100vw-32px))] rounded-[14px] border border-line bg-surface p-0 text-ink shadow-2xl">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <p className="text-sm font-semibold">Notifications</p>
                {unread > 0 && (
                  <button type="button" onClick={() => api('/notifications/read-all', { method: 'POST' }).then(notes.reload, () => {})} className="text-xs font-medium text-coral hover:underline">
                    Mark all read
                  </button>
                )}
              </div>
              <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
                {notes.data?.map((n) => (
                  <li key={n.id}>
                    <button type="button" onClick={() => openNote(n)} className="flex w-full gap-2.5 px-4 py-3 text-left hover:bg-paper">
                      <span className={`mt-1.5 size-1.5 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-coral'}`} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[13px] ${n.read_at ? 'text-ink-soft' : 'font-medium text-ink'}`}>{n.title}</span>
                        {n.body && <span className="block truncate text-xs text-ink-soft">{n.body}</span>}
                      </span>
                      <span className="num shrink-0 text-[11px] text-ink-faint">{when(n.created_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {notes.data && !notes.data.length && <p className="px-4 py-6 text-center text-[13px] text-ink-soft">No notifications yet. New leads, chats handed to you and overdue invoices show here.</p>}
              {notes.error && <p className="px-4 py-6 text-center text-[13px] text-ink-soft">Notifications could not load.</p>}
            </div>
            <div className="relative hidden items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink md:flex">
              <span className="max-w-44 truncate">{tenant.name}</span>
              {tenants.length > 1 && (
                <>
                  <ChevronsUpDown className="size-3.5 text-ink-faint" aria-hidden />
                  <select
                    aria-label="Switch business"
                    value={tenant.id}
                    onChange={(e) => switchTenant(e.target.value)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  >
                    {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </>
              )}
            </div>
            <div className="hidden items-center gap-2.5 pl-1 sm:flex">
              <Avatar name={tenant.display_name || me?.name || tenant.name} size={30} />
              <div className="leading-tight">
                <p className="max-w-40 truncate text-xs font-semibold text-ink">{tenant.display_name || me?.name || 'You'}</p>
                <p className="text-[11px] text-ink-soft capitalize">{tenant.role}</p>
              </div>
            </div>
            <button type="button" onClick={logout} aria-label="Log out" title="Log out" className="grid size-8 place-items-center rounded-full border border-line bg-surface text-ink-soft hover:bg-paper">
              <LogOut className="size-4" aria-hidden />
            </button>
          </div>
        </header>

        <main className="flex min-h-0 flex-1 flex-col">
          <Suspense fallback={<Loading />}>
            <Page q={q} />
          </Suspense>
        </main>
      </div>

      {/* Ask RaaS: a native dialog, so Esc, focus and the backdrop come from the browser */}
      {askOpen && (
        <dialog
          ref={askRef}
          aria-label="Ask RaaS"
          onClose={() => setAskOpen(false)}
          onClick={(e) => e.target === askRef.current && setAskOpen(false)}
          className="m-0 ml-auto h-full max-h-none w-full max-w-md bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/30"
        >
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-ink text-white"><RaasMark size={13} /></span>
                <div>
                  <p className="text-sm font-semibold text-ink">Ask RaaS</p>
                  <p className="text-[11px] text-ink-soft">Answers from your business's own data</p>
                </div>
              </div>
              <button type="button" onClick={() => setAskOpen(false)} className="rounded-lg p-1.5 text-ink-soft hover:bg-paper" aria-label="Close">
                <X className="size-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5 text-[13px]" aria-live="polite">
              {!said.length && (
                <div className="rounded-[12px] bg-paper p-3.5 text-ink-soft">
                  Ask about today’s leads, overdue invoices, bookings, stock or WhatsApp chats. It reads what you can see and changes nothing.
                </div>
              )}
              {said.map((m) => (
                <div key={m.id} className={m.role === 'user' ? 'ml-8 rounded-[12px] bg-ink p-3.5 whitespace-pre-wrap text-white' : 'mr-4 rounded-[12px] border border-line bg-surface p-3.5 whitespace-pre-wrap text-ink'}>
                  {m.content}
                </div>
              ))}
              {asking && <p className="animate-pulse text-ink-soft">Reading your data…</p>}
              {askError && <p role="alert" className="rounded-[10px] border border-danger/25 bg-danger-soft p-3 text-xs text-danger">{askError}</p>}
            </div>
            <form onSubmit={ask} className="flex gap-2 border-t border-line p-4">
              <input
                value={askPrompt}
                onChange={(e) => setAskPrompt(e.target.value)}
                aria-label="Question"
                maxLength={4000}
                autoFocus
                placeholder={`Ask anything about ${tenant.name}...`}
                className="flex-1 rounded-[10px] border border-line bg-paper px-3 py-2 text-[13px]"
              />
              <button type="submit" disabled={asking || !askPrompt.trim()} className="rounded-[10px] bg-coral px-4 py-2 text-xs font-medium text-white hover:bg-coral/90 disabled:opacity-50">
                Ask
              </button>
            </form>
          </div>
        </dialog>
      )}
    </div>
  );
}
