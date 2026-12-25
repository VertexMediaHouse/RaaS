// Google controls for an ad RaaS made on Google: the trend, the searches that showed it, search words, blocked
// searches, bidding, days and hours. Each change goes to Google at once (server: marketing/google_ads.py).
import { useState } from 'react';
import { api, useApi, useList } from '../../api';
import { AreaChart } from '../../chart';
import { inr } from '../../format';
import { ErrorNote, SegmentedTabs, btn, inputCls } from '../../ui';

type Keyword = { resource: string; text: string; match: string; status: string };
type Bidding = { strategy: string; target_cpa_paise: number; max_cpc_paise: number };
type Controls = {
  keywords: Keyword[]; blocked: { resource: string; text: string; match: string }[];
  schedule: { resource: string; day: string; from: number; to: number }[]; bidding: Bidding;
  searches: { text: string; status: string; clicks: number; spend_paise: number; conversions: number }[];
};
type Metric = { day: string; clicks: number; spend_paise: number; conversions: number };

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const MATCH: Record<string, string> = { PHRASE: 'Phrase', EXACT: 'Exact', BROAD: 'Broad' };
const BIDS: Record<string, string> = {
  maximize_conversions: 'Get the most enquiries for the budget',
  target_cpa: 'Get enquiries at a cost I set',
  manual_cpc: 'Pay per click, at most what I set',
};
const PERIODS = ['7 days', '30 days', '90 days'] as const;
const MEASURES = ['Spent', 'Clicks', 'Enquiries'] as const;
const hour = (h: number) => `${String(h).padStart(2, '0')}:00`;
const rupees = (paise: number) => (paise ? String(paise / 100) : '');

/** Daily numbers from the hourly Google sync. Days with no row are 0. */
export function Trend({ id }: { id: string }) {
  const rows = useList<Metric>(`/marketing/ad-metrics?ad_campaign=${id}&limit=90`).data;
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('30 days');
  const [measure, setMeasure] = useState<(typeof MEASURES)[number]>('Spent');
  if (!rows?.length) return null; // nothing synced yet
  const by = new Map(rows.map((r) => [r.day, r]));
  const n = parseInt(period);
  const points = Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    const day = d.toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
    const r = by.get(day);
    return { day, value: !r ? 0 : measure === 'Spent' ? r.spend_paise : measure === 'Clicks' ? r.clicks : r.conversions };
  });
  return (
    <section aria-label="Trend" className="flex flex-col gap-2">
      <div className="flex flex-wrap justify-between gap-2">
        <SegmentedTabs options={MEASURES} value={measure} onChange={setMeasure} />
        <SegmentedTabs options={PERIODS} value={period} onChange={setPeriod} />
      </div>
      <div className="rounded-[12px] bg-ink px-4 pt-7 pb-3">
        <AreaChart points={points} label={`${measure} a day, last ${period}`} height={100} format={measure === 'Spent' ? inr : String} />
      </div>
    </section>
  );
}

function BiddingForm({ b, save }: { b: Bidding; save: (body: object) => void }) {
  const [f, setF] = useState({ strategy: b.strategy || 'maximize_conversions', target: rupees(b.target_cpa_paise), cpc: rupees(b.max_cpc_paise) });
  const paise = (v: string) => Math.round(Number(v) * 100);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-[13px] font-medium">How Google bids</legend>
      <select aria-label="Bidding" value={f.strategy} onChange={(e) => setF({ ...f, strategy: e.target.value })} className={inputCls}>
        {Object.entries(BIDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {f.strategy === 'target_cpa' && (
        <input aria-label="Cost per enquiry (₹)" type="number" min={1} value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} placeholder="Cost per enquiry, ₹" className={inputCls} />
      )}
      {f.strategy === 'manual_cpc' && (
        <input aria-label="Most for one click (₹)" type="number" min={1} value={f.cpc} onChange={(e) => setF({ ...f, cpc: e.target.value })} placeholder="Most for one click, ₹" className={inputCls} />
      )}
      <button type="button" className={`${btn.ghost} self-start`}
        onClick={() => save({ bidding: f.strategy, target_cpa_paise: paise(f.target), max_cpc_paise: paise(f.cpc) })}>Save bidding</button>
    </fieldset>
  );
}

function ScheduleForm({ now, save }: { now: Controls['schedule']; save: (body: object) => void }) {
  const [days, setDays] = useState(now.map((s) => s.day));
  const [from, setFrom] = useState(now[0]?.from ?? 9);
  const [to, setTo] = useState(now[0]?.to ?? 21);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-[13px] font-medium">Days and hours {days.length ? '' : '(now: every day, all day)'}</legend>
      <div className="flex flex-wrap gap-1.5">
        {DAYS.map((d) => (
          <button key={d} type="button" aria-pressed={days.includes(d)} className={days.includes(d) ? btn.dark : btn.ghost}
            onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}>{d.slice(0, 1) + d.slice(1, 3).toLowerCase()}</button>
        ))}
      </div>
      <div className="flex items-center gap-2 text-[13px]">
        <select aria-label="From" value={from} onChange={(e) => setFrom(Number(e.target.value))} className={`${inputCls} w-auto`}>
          {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hour(h)}</option>)}
        </select>
        to
        <select aria-label="To" value={to} onChange={(e) => setTo(Number(e.target.value))} className={`${inputCls} w-auto`}>
          {Array.from({ length: 24 }, (_, h) => h + 1).map((h) => <option key={h} value={h}>{hour(h)}</option>)}
        </select>
        <button type="button" className={btn.ghost} disabled={from >= to} onClick={() => save({ schedule: { days: DAYS.filter((d) => days.includes(d)), from, to } })}>Save days and hours</button>
      </div>
    </fieldset>
  );
}

export default function AdControls({ id }: { id: string }) {
  const url = `/marketing/ad-campaigns/${id}/google`;
  const got = useApi<Controls>(url);
  const [fresh, setFresh] = useState<Controls>();
  const [error, setError] = useState<string>();
  const [kw, setKw] = useState({ text: '', match: 'PHRASE' });
  const c = fresh ?? got.data;
  const save = (body: object) => api<Controls>(url, { method: 'POST', body }).then((d) => { setFresh(d); setError(undefined); }, (e: Error) => setError(e.message));
  if (got.error) return <ErrorNote message={got.error} />;
  if (!c) return <p className="text-[12.5px] text-ink-soft">Asking Google…</p>;
  const blocked = new Set(c.blocked.map((b) => b.text));
  return (
    <section aria-label="On Google" className="flex flex-col gap-4 border-t border-line pt-4 text-[13px]">
      <p className="text-[12.5px] text-ink-soft">Changes here go to your Google Ads account at once.</p>
      {error && <ErrorNote message={error} />}

      <div>
        <h3 className="mb-1.5 font-medium">Searches that showed your ad (30 days)</h3>
        {c.searches.length === 0 ? <p className="text-ink-soft">None yet.</p> : (
          <ul className="flex flex-col gap-1">
            {c.searches.map((s) => (
              <li key={s.text} className="flex items-center justify-between gap-2">
                <span>{s.text} <span className="num text-ink-soft">· {s.clicks} clicks · {inr(s.spend_paise)}{s.conversions ? ` · ${s.conversions} enquiries` : ''}</span></span>
                {blocked.has(s.text) || s.status.includes('EXCLUDED') ? <span className="text-ink-soft">Blocked</span>
                  : <button type="button" className={btn.ghost} onClick={() => save({ block: s.text })}>Block this search</button>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="mb-1.5 font-medium">Search words</h3>
        <ul className="flex flex-col gap-1">
          {c.keywords.map((k) => (
            <li key={k.resource} className="flex items-center justify-between gap-2">
              <span>{k.text} <span className="text-ink-soft">· {MATCH[k.match] ?? k.match}{k.status === 'PAUSED' ? ' · paused' : ''}</span></span>
              <span className="flex gap-1.5">
                <button type="button" className={btn.ghost} onClick={() => save({ keyword_status: k.status === 'PAUSED' ? 'ENABLED' : 'PAUSED', resource: k.resource })}>
                  {k.status === 'PAUSED' ? 'Turn on' : 'Pause'}
                </button>
                <button type="button" className={btn.ghost} onClick={() => confirm(`Remove "${k.text}" from this ad on Google?`) && save({ remove_keyword: k.resource })}>Remove</button>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-2">
          <input aria-label="New search word" value={kw.text} onChange={(e) => setKw({ ...kw, text: e.target.value })} placeholder="dental implant surat" className={inputCls} />
          <select aria-label="Match" value={kw.match} onChange={(e) => setKw({ ...kw, match: e.target.value })} className={`${inputCls} w-auto`}>
            {Object.entries(MATCH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button type="button" className={btn.ghost} disabled={!kw.text.trim()} onClick={() => save({ add_keyword: kw.text, match: kw.match }).then(() => setKw({ ...kw, text: '' }))}>Add</button>
        </div>
      </div>

      {c.blocked.length > 0 && (
        <div>
          <h3 className="mb-1.5 font-medium">Blocked searches</h3>
          <ul className="flex flex-wrap gap-1.5">
            {c.blocked.map((b) => (
              <li key={b.resource} className="flex items-center gap-1 rounded-full bg-paper py-0.5 pr-1 pl-2.5">
                {b.text}
                <button type="button" aria-label={`Unblock ${b.text}`} className="rounded-full px-1.5 text-ink-soft hover:text-ink" onClick={() => save({ unblock: b.resource })}>×</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <BiddingForm key={JSON.stringify(c.bidding)} b={c.bidding} save={save} />
      <ScheduleForm key={c.schedule.map((s) => s.resource).join()} now={c.schedule} save={save} />
    </section>
  );
}
