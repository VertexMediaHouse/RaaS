import { Bell, ChevronDown, ChevronRight, ChevronsUpDown, Search, X } from 'lucide-react';
import { type FormEvent, Suspense, useEffect, useRef, useState } from 'react';
import { type Tenant, devLogin } from './api';
import { NAV, ROUTES } from './routes';
import { Avatar, ErrorNote, Loading, RaasMark } from './ui';

const readHash = () => {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  return { page: Object.hasOwn(ROUTES, path) ? path : 'dashboard', q: new URLSearchParams(query).get('q') ?? '' };
};

export default function App() {
  const [tenant, setTenant] = useState<Tenant>();
  const [error, setError] = useState<string>();
  const [route, setRoute] = useState(readHash);

  useEffect(() => {
    devLogin().then(setTenant, (e: Error) => setError(e.message));
  }, []);
  useEffect(() => {
    const onHash = () => setRoute(readHash());
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  if (error) return <ErrorNote message={error} />;
  if (!tenant) return <Loading />;
  return <Shell tenant={tenant} page={route.page} q={route.q} />;
}

function Shell({ tenant, page, q }: { tenant: Tenant; page: string; q: string }) {
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [askOpen, setAskOpen] = useState(false);
  const [askPrompt, setAskPrompt] = useState('');
  const [askAnswer, setAskAnswer] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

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
    location.hash = `#/contacts?q=${encodeURIComponent(String(v ?? ''))}`;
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

        <div className="mx-3 mb-4 hidden items-center justify-between rounded-[10px] bg-white/[0.06] px-3 py-2.5 md:flex">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-white">{tenant.name}</p>
            <p className="truncate text-[11px] text-white/50">Ahmedabad · Growth plan</p>
          </div>
          <ChevronsUpDown className="size-3.5 shrink-0 text-white/40" aria-hidden />
        </div>

        <div className="flex flex-1 gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-1 md:overflow-y-auto">
          {NAV.map((g) => {
            const isActive = g.items.some((i) => i.to === page || i.also?.includes(page));
            const Icon = g.icon;
            const head = `flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-[13px] font-medium transition-colors ${
              isActive ? 'text-white' : 'text-white/65 hover:bg-white/[0.06] hover:text-white'
            }`;
            const icon = <Icon className={`size-4 ${isActive ? 'text-coral' : 'text-white/50'}`} aria-hidden />;
            const badge = g.badge && <span className="num ml-auto rounded-full bg-coral px-1.5 text-[11px] font-semibold text-white">{g.badge}</span>;
            if (g.items.length === 1)
              return (
                <a key={g.label} href={`#/${g.items[0].to}`} aria-current={isActive ? 'page' : undefined} className={`${head} ${isActive ? 'bg-white/[0.12]' : ''}`}>
                  {icon}<span>{g.label}</span>{badge}
                </a>
              );
            const open = toggled[g.label] ?? isActive;
            return (
              <div key={g.label}>
                <button type="button" aria-expanded={open} onClick={() => setToggled((t) => ({ ...t, [g.label]: !open }))} className={head}>
                  {icon}<span>{g.label}</span>{badge}
                  {open ? <ChevronDown className={`${badge ? '' : 'ml-auto '}size-3.5 text-white/40`} /> : <ChevronRight className={`${badge ? '' : 'ml-auto '}size-3.5 text-white/40`} />}
                </button>
                {open && (
                  <div className="mt-0.5 space-y-0.5 pl-6">
                    {g.items.map((i) => {
                      const on = i.to === page || Boolean(i.also?.includes(page));
                      return (
                        <a key={i.to} href={`#/${i.to}`} aria-current={on ? 'page' : undefined} className={navLinkClass(on)}>
                          <span>{i.label}</span>
                          {i.badge && <span className="num rounded-full bg-coral px-1.5 text-[11px] font-semibold text-white">{i.badge}</span>}
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* AI replies quota card */}
        <div className="m-3 hidden rounded-[12px] bg-white/[0.06] p-3.5 md:block">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-white">AI replies</span>
            <span className="text-white/50">Renews 1 Jan</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[71%] rounded-full bg-coral" />
          </div>
          <p className="num mt-2 text-[11px] text-white/60">2,140 of 3,000 used this month</p>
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
              placeholder="Search leads, contacts, invoices, items"
              aria-label="Search leads, contacts, invoices, items"
              className="w-full rounded-[10px] border border-line bg-paper py-1.5 pr-8 pl-9 text-[13px] placeholder:text-ink-faint focus:bg-surface"
            />
            <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink-faint">
              /
            </kbd>
          </form>

          <div className="ml-auto flex items-center gap-2.5">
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
              aria-label="Notifications"
              className="relative grid size-8 place-items-center rounded-full border border-line bg-surface text-ink-soft hover:bg-paper"
            >
              <Bell className="size-4" aria-hidden />
              <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-coral" />
            </button>
            <div className="hidden items-center gap-2.5 pl-1 sm:flex">
              <Avatar name="Rakesh Patel" size={30} />
              <div className="leading-tight">
                <p className="text-xs font-semibold text-ink">Rakesh Patel</p>
                <p className="text-[11px] text-ink-soft">Owner</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex min-h-0 flex-1 flex-col">
          <Suspense fallback={<Loading />}>
            <Page q={q} />
          </Suspense>
        </main>
      </div>

      {/* Ask RaaS Drawer */}
      {askOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-ink/30 backdrop-blur-[1px]" role="dialog" aria-label="Ask RaaS">
          <div className="flex h-full w-full max-w-md flex-col bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-ink text-white"><RaasMark size={13} /></span>
                <div>
                  <p className="text-sm font-semibold text-ink">Ask RaaS</p>
                  <p className="text-[11px] text-ink-soft">AI assistant across your business</p>
                </div>
              </div>
              <button type="button" onClick={() => setAskOpen(false)} className="rounded-lg p-1.5 text-ink-soft hover:bg-paper" aria-label="Close">
                <X className="size-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5 text-[13px]">
              <div className="rounded-[12px] bg-paper p-3.5 text-ink-soft">
                Ask about today’s leads, overdue invoices, Google reviews, or WhatsApp campaigns.
              </div>
              {askAnswer && (
                <div className="rounded-[12px] border border-line bg-surface p-3.5 text-ink">
                  {askAnswer}
                </div>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!askPrompt.trim()) return;
                setAskAnswer(`You have 286 new leads this month (46s median reply), 1 Google review waiting for approval, and ₹9.6 L in open payments (3 overdue).`);
                setAskPrompt('');
              }}
              className="flex gap-2 border-t border-line p-4"
            >
              <input
                value={askPrompt}
                onChange={(e) => setAskPrompt(e.target.value)}
                placeholder="Ask anything about Nova Enterprises..."
                className="flex-1 rounded-[10px] border border-line bg-paper px-3 py-2 text-[13px]"
              />
              <button type="submit" className="rounded-[10px] bg-coral px-4 py-2 text-xs font-medium text-white hover:bg-coral/90">
                Ask
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
