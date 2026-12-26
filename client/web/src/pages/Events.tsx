import { CalendarDays, ExternalLink, ScanLine } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api, useList } from '../api';
import { inr } from '../format';
import { Chip, FilterSelect, FormError, Panel, iso, plural, useRun } from '../kit';
import { Empty, ErrorNote, Field, Loading, Modal, PageHeader, btn, inputCls } from '../ui';

export type Listing = {
  id: string; title: string; description: string; industry: string; city: string; venue: string;
  starts_at: string; ends_at: string | null; url: string; organiser: string; fee_paise: number;
};
export type Registration = {
  id: string; listing: string; title: string; starts_at: string; status: 'interested' | 'registered' | 'attended' | 'cancelled';
  registered_at: string | null; leads_captured: number;
};
type Deal = { id: string; value_paise: number; stage_kind: string };

const going = (r?: Registration) => r?.status === 'registered' || r?.status === 'attended';
const started = (l: { starts_at: string }) => new Date(l.starts_at) <= new Date();
const over = (l: Listing) => new Date(l.ends_at ?? l.starts_at) < new Date();
const monthKey = (d: string) => d.slice(0, 7);
const monthName = (k: string) => new Date(`${k}-01T00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const when = (l: Listing) => {
  const opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' };
  const a = new Date(l.starts_at).toLocaleString('en-IN', opts);
  if (!l.ends_at) return a;
  const sameDay = l.ends_at.slice(0, 10) === l.starts_at.slice(0, 10);
  return `${a} – ${new Date(l.ends_at).toLocaleString('en-IN', sameDay ? { hour: 'numeric', minute: '2-digit' } : opts)}`;
};
const options = (values: string[], all: string): [string, string][] => [['all', all], ...[...new Set(values.filter(Boolean))].sort().map((v): [string, string] => [v, v])];

const ANY = { city: 'all', industry: 'all', month: 'all' };

export default function Events() {
  // ponytail: the last 90 days and everything ahead, 500 rows; older events drop out of "My events". Page when that bites.
  const since = iso(new Date(Date.now() - 90 * 864e5));
  const listings = useList<Listing>(`/events/listings?from=${since}&limit=500`);
  const regs = useList<Registration>('/events/registrations?limit=500');
  const [filter, setFilter] = useState(ANY);
  const [mine, setMine] = useState(false);
  const [open, setOpen] = useState<Listing>();
  const [capture, setCapture] = useState<Registration>();
  const { run, busy, error } = useRun(regs.reload);

  const all = listings.data ?? [];
  const regOf = (l: Listing) => regs.data?.find((r) => r.listing === l.id);
  const pool = mine ? all.filter((l) => going(regOf(l))) : all.filter((l) => !over(l));
  const rows = pool.filter((l) => (filter.city === 'all' || l.city === filter.city) && (filter.industry === 'all' || l.industry === filter.industry)
    && (filter.month === 'all' || monthKey(l.starts_at) === filter.month));
  const last = (regs.data ?? []).filter((r) => going(r) && started(r)).sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];

  const register = (l: Listing, status: Registration['status']) => run(() => {
    const r = regOf(l);
    return r ? api(`/events/registrations/${r.id}`, { method: 'PATCH', body: { status } })
      : api('/events/registrations', { method: 'POST', body: { listing: l.id, status } });
  });

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Events" sub="Business events near you. Register in one tap and file everyone you meet there as a lead.">
        <button type="button" className={btn.ghost} aria-pressed={mine} onClick={() => { setMine(!mine); setFilter(ANY); }}>
          <CalendarDays className="size-4" />{mine ? 'All events' : 'My events'}
        </button>
      </PageHeader>
      {(listings.error || regs.error) && <ErrorNote message={listings.error || regs.error || ''} />}
      {!listings.data || !regs.data ? !(listings.error || regs.error) && <Loading /> : (
        <div className="space-y-4 px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect label="City" value={filter.city} onChange={(city) => setFilter({ ...filter, city })} options={options(pool.map((l) => l.city), 'All')} />
            <FilterSelect label="Industry" value={filter.industry} onChange={(industry) => setFilter({ ...filter, industry })} options={options(pool.map((l) => l.industry), 'All')} />
            <FilterSelect label="Month" value={filter.month} onChange={(month) => setFilter({ ...filter, month })}
              options={[['all', 'Any'], ...[...new Set(pool.map((l) => monthKey(l.starts_at)))].sort().map((k): [string, string] => [k, monthName(k)])]} />
            <span className="ml-auto text-xs text-ink-soft">{mine ? plural(rows.length, 'event') + ' on your list' : plural(rows.length, 'event') + ' coming up'}</span>
          </div>
          <FormError message={error} />
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            {rows.length ? (
              <div className="grid items-start gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(280px,100%),1fr))]">
                {rows.map((l) => {
                  const r = regOf(l);
                  const d = new Date(l.starts_at);
                  return (
                    <article key={l.id} className="flex flex-col gap-3 rounded-[14px] border border-line bg-surface p-4">
                      <div className="flex gap-3.5">
                        <div className="flex h-14 w-[52px] flex-none flex-col items-center justify-center rounded-[10px] bg-ink text-white">
                          <span className="text-xl leading-none font-semibold">{d.getDate()}</span>
                          <span className="text-[11px] text-white/70 uppercase">{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-[15px] leading-snug font-semibold">{l.title}</h2>
                          <p className="text-xs text-ink-soft">{[l.city, l.venue || l.organiser].filter(Boolean).join(' · ')}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {l.industry && <Chip>{l.industry}</Chip>}
                        <Chip>{l.fee_paise ? inr(l.fee_paise) : 'Free'}</Chip>
                      </div>
                      <div className="flex min-h-12 items-center justify-between border-t border-line pt-2.5">
                        <button type="button" className="text-[13px] font-medium underline-offset-2 hover:underline" onClick={() => setOpen(l)} aria-label={`Details of ${l.title}`}>Details</button>
                        {going(r) ? <Chip tone="good">{r?.status === 'attended' ? 'Attended' : over(l) ? 'Went' : 'Registered'}</Chip>
                          : over(l) ? <Chip>Over</Chip>
                            : <button type="button" className={btn.dark} disabled={busy} onClick={() => register(l, 'registered')} aria-label={`Register for ${l.title}`}>Register</button>}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : <Empty title={mine ? 'No events on your list' : 'No events match'}>{mine ? 'Register for one and it shows here.' : 'Try another city, industry or month.'}</Empty>}
            <LastEvent reg={last} onCapture={setCapture} />
          </div>
        </div>
      )}
      {open && <Details listing={open} reg={regOf(open)} busy={busy} error={error} onClose={() => setOpen(undefined)}
        onRegister={async (status) => { if (await register(open, status)) setOpen(undefined); }}
        onCapture={(r) => { setOpen(undefined); setCapture(r); }} />}
      {capture && <Capture reg={capture} onClose={() => setCapture(undefined)} onDone={regs.reload} />}
    </div>
  );
}

function LastEvent({ reg, onCapture }: { reg?: Registration; onCapture: (r: Registration) => void }) {
  const deals = useList<Deal>(reg ? `/crm/deals?source=events:${reg.listing}&limit=500` : null);
  const won = (deals.data ?? []).filter((d) => d.stage_kind === 'won');
  if (!reg) return <Panel title="Your last event"><p className="p-5 text-[13px] text-ink-soft">After your first event, the people you met and what they bought show here.</p></Panel>;
  const stat = (label: string, value: string | number, sub?: string) => (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-[13px] text-ink-soft">{label}</span>
      <span className="num text-lg font-semibold">{value}{sub && <span className="ml-2 text-xs font-medium text-ink-soft">{sub}</span>}</span>
    </div>
  );
  return (
    <Panel title={`Last event: ${reg.title}, ${new Date(reg.starts_at).toLocaleDateString('en-IN', { month: 'short' })}`}>
      <div className="space-y-3 p-5">
        {stat('People filed', reg.leads_captured)}
        {stat('New leads', deals.data?.length ?? '–')}
        {stat('Won', won.length, inr(won.reduce((s, d) => s + d.value_paise, 0)))}
        <p className="text-xs text-ink-soft">At your stall, scan visiting cards with the app or add people here. Someone new becomes a lead in Sales.</p>
        <button type="button" className={`${btn.dark} w-full`} onClick={() => onCapture(reg)}><ScanLine className="size-4" />Add someone you met</button>
      </div>
    </Panel>
  );
}

function Details({ listing: l, reg, busy, error, onClose, onRegister, onCapture }: {
  listing: Listing; reg?: Registration; busy: boolean; error?: string; onClose: () => void;
  onRegister: (status: Registration['status']) => void; onCapture: (r: Registration) => void;
}) {
  return (
    <Modal title={l.title} onClose={onClose}>
      <dl className="grid grid-cols-[96px_1fr] gap-x-3 gap-y-2 text-[13px]">
        <dt className="text-ink-soft">When</dt><dd>{when(l)}</dd>
        <dt className="text-ink-soft">Where</dt><dd>{[l.venue, l.city].filter(Boolean).join(', ') || '–'}</dd>
        {l.organiser && <><dt className="text-ink-soft">Organiser</dt><dd>{l.organiser}</dd></>}
        <dt className="text-ink-soft">Entry</dt><dd>{l.fee_paise ? inr(l.fee_paise) : 'Free'}</dd>
      </dl>
      {l.description && <p className="mt-3 text-[13px] whitespace-pre-line">{l.description}</p>}
      {l.url && <a href={l.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium underline">Event website<ExternalLink className="size-3.5" /></a>}
      <FormError message={error} />
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {going(reg) && reg && started(l) && <button type="button" className={btn.ghost} onClick={() => onCapture(reg)}>Add someone you met</button>}
        {going(reg) && !over(l) && <button type="button" className={btn.danger} disabled={busy} onClick={() => onRegister('cancelled')}>Cancel registration</button>}
        {!going(reg) && !over(l) && <button type="button" className={btn.primary} disabled={busy} onClick={() => onRegister('registered')}>Register</button>}
      </div>
    </Modal>
  );
}

function Capture({ reg, onClose, onDone }: { reg: Registration; onClose: () => void; onDone: () => unknown }) {
  const [f, setF] = useState({ name: '', phone: '', email: '', note: '' });
  const [saved, setSaved] = useState<string>();
  const { run, busy, error } = useRun(onDone);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(() => api<{ created: boolean }>(`/events/registrations/${reg.id}/leads`, { method: 'POST', body: f })
      .then((r) => setSaved(`${f.name} ${r.created ? 'added as a new lead' : 'was already a contact: noted on their timeline'}.`)));
    if (ok) setF({ name: '', phone: '', email: '', note: '' });
  };
  return (
    <Modal title={`Met at ${reg.title}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name"><input className={inputCls} required value={f.name} onChange={set('name')} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Phone"><input className={inputCls} type="tel" value={f.phone} onChange={set('phone')} placeholder="98450 12345" /></Field>
          <Field label="Email"><input className={inputCls} type="email" value={f.email} onChange={set('email')} /></Field>
        </div>
        <Field label="What they need"><textarea className={inputCls} rows={2} value={f.note} onChange={set('note')} /></Field>
        <FormError message={error} />
        {saved && <p role="status" className="rounded-[10px] bg-paper p-2.5 text-xs">{saved}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btn.ghost} onClick={onClose}>Done</button>
          <button type="submit" className={btn.primary} disabled={busy || (!f.phone && !f.email)}>Save and add another</button>
        </div>
      </form>
    </Modal>
  );
}
