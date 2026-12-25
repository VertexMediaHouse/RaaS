// Desktop ads: the same API as the mobile wizard (pages/m/Grow.tsx), on one screen. Google ads run on the owner's own Ads
// account once one is picked on the Google page (server: marketing/google_ads.py); Instagram is demo.
import { useState } from 'react';
import { api, useApi, useList } from '../../api';
import { date, inr } from '../../format';
import { CHANNEL_LABEL, DemoStrip, ErrorNote, Field, Modal, PageHeader, btn, inputCls } from '../../ui';
import { BUDGETS, FEE_BP, MIN_BUDGET, forecast } from '../m/m';
import AdControls, { Trend } from './AdControls';

type Verdict = { approval: string; strength: string; problems: string[] };
type Spec = { headlines?: string[]; descriptions?: string[]; keywords?: string[]; caption?: string; google_review?: Verdict; google?: Record<string, string> };
type Change = { at: string; where: 'raas' | 'google'; by: string; change: string; detail: string };
type Ad = { id: string; name: string; status: string; channel: string; goal: string; radius_km: number | null; monthly_budget_paise: number;
  spec: Spec; approved_at: string | null; started_at: string | null; created_at: string; external_id: string; final_url: string; to_google: boolean };
type Stats = { spend_paise: number; leads: number; booked: number; cost_per_patient_paise: number | null; budget_paise: number; fee_paise: number };
const STATUS: Record<string, string> = { draft: 'Draft: needs you', approved: 'Approved, not started', live: 'Live', paused: 'Paused', in_review: 'In review' };
const status = (a: Ad) => `${STATUS[a.status] ?? (a.status || 'Synced')}${a.external_id && a.status === 'live' ? ' on Google' : ''}`;
const APPROVAL: Record<string, string> = { APPROVED: 'Approved by Google', APPROVED_LIMITED: 'Approved, shown less', DISAPPROVED: 'Stopped by Google',
  AREA_OF_INTEREST_ONLY: 'Shown only to people searching about your area' };
const words = (v: string) => v.toLowerCase().replaceAll('_', ' ');
const GOALS: Record<string, string> = { more_patients: 'More customers', checkups: 'Check-ups', treatment: 'A service' };
const lines = (v?: string[]) => (v ?? []).join('\n');
const split = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean);

function NewAd({ onClose, onMade }: { onClose: () => void; onMade: (ad: Ad) => void }) {
  const [f, setF] = useState({ platform: 'google_ads', goal: 'more_patients', radius_km: 5, services: '' });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const make = () => {
    setBusy(true);
    api<Ad>('/marketing/ad-campaigns', { method: 'POST', body: { ...f, services: f.services.split(',').map((s) => s.trim()).filter(Boolean) } })
      .then(onMade, (e: Error) => { setError(e.message); setBusy(false); });
  };
  return (
    <Modal title="New ad" onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        {error && <ErrorNote message={error} />}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Where">
            <select value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })} className={inputCls}>
              {Object.keys(MIN_BUDGET).map((p) => <option key={p} value={p}>{CHANNEL_LABEL[p] ?? p}</option>)}
            </select>
          </Field>
          <Field label="Goal">
            <select value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} className={inputCls}>
              {Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Reach (km around you)"><input type="number" min={1} max={50} value={f.radius_km} onChange={(e) => setF({ ...f, radius_km: Number(e.target.value) })} className={inputCls} /></Field>
          <Field label="Services to promote (commas)"><input value={f.services} onChange={(e) => setF({ ...f, services: e.target.value })} placeholder="Haircut, Facial" className={inputCls} /></Field>
        </div>
        <p className="text-[12.5px] text-ink-soft">RaaS writes the ad from your business details. You check it before anything is spent.</p>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
          <button type="button" className={btn.dark} disabled={busy} onClick={make}>{busy ? 'Writing…' : 'Write my ad'}</button>
        </div>
      </div>
    </Modal>
  );
}

/** Who changed the ad: people and autopilot in RaaS, then changes made on Google outside RaaS (last 29 days). */
function History({ id }: { id: string }) {
  const h = useApi<{ changes: Change[]; error: string }>(`/marketing/ad-campaigns/${id}/history`).data;
  if (!h?.changes?.length) return null;
  return (
    <details className="text-[12.5px]">
      <summary className="cursor-pointer font-medium">Changes ({h.changes.length})</summary>
      <ul className="mt-2 flex flex-col gap-1">
        {h.changes.map((c, i) => (
          <li key={i} className="flex justify-between gap-2">
            <span>{c.change}{c.detail && ` · ${c.detail}`}</span>
            <span className="text-ink-soft">{c.by}{c.where === 'google' && ' on Google'} · {date(c.at)}</span>
          </li>
        ))}
      </ul>
      {h.error && <ErrorNote message={h.error} />}
    </details>
  );
}

/** Right panel: edit and approve a draft, pick a budget and start, or watch a live ad. */
function AdPanel({ ad, onChange }: { ad: Ad; onChange: () => void }) {
  const stats = useApi<Stats>(ad.status === 'live' || ad.status === 'paused' ? `/marketing/ad-campaigns/${ad.id}/stats` : null).data;
  const [spec, setSpec] = useState({ headlines: lines(ad.spec.headlines), descriptions: lines(ad.spec.descriptions), keywords: lines(ad.spec.keywords) });
  const [budget, setBudget] = useState(ad.monthly_budget_paise || BUDGETS[ad.channel]?.[1] || 10_000_00);
  const [error, setError] = useState<string>();
  const [url, setUrl] = useState(ad.final_url);
  const post = (what: string, body: object) => api(`/marketing/ad-campaigns/${ad.id}/${what}`, { method: 'POST', body })
    .then(() => { setError(undefined); onChange(); }, (e: Error) => setError(e.message));
  // Real money: say so before Google starts spending.
  const spend = (what: string, body: object) =>
    (!ad.to_google || confirm(`Google will spend up to ${inr(budget)} a month on this ad, from the card on your Google Ads account. Go ahead?`)) && post(what, body);
  const min = MIN_BUDGET[ad.channel] ?? 0;
  const f = forecast(budget);
  return (
    <section aria-label={ad.name} className="flex flex-col gap-3.5 rounded-[14px] border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-[17px] font-semibold">{ad.name}</h2>
        <span className="rounded-full bg-paper px-2.5 py-1 text-[11.5px] font-semibold">{status(ad)}</span>
      </div>
      {error && <ErrorNote message={error} />}
      {ad.spec.google_review && (
        <p role="status" className={`rounded-[10px] px-3 py-2 text-[12.5px] ${ad.spec.google_review.approval === 'DISAPPROVED' ? 'bg-danger-soft text-danger' : 'bg-paper'}`}>
          <strong>{APPROVAL[ad.spec.google_review.approval] ?? words(ad.spec.google_review.approval)}</strong>
          {ad.spec.google_review.strength && ` · Ad strength: ${words(ad.spec.google_review.strength)}`}
          {ad.spec.google_review.problems.length > 0 && ` · Google's reasons: ${ad.spec.google_review.problems.map(words).join(', ')}`}
        </p>
      )}
      {ad.status === 'draft' && (
        <>
          <Field label="Headlines (one a line, 30 letters each)"><textarea rows={4} value={spec.headlines} onChange={(e) => setSpec({ ...spec, headlines: e.target.value })} className={inputCls} /></Field>
          <Field label="Descriptions (one a line)"><textarea rows={3} value={spec.descriptions} onChange={(e) => setSpec({ ...spec, descriptions: e.target.value })} className={inputCls} /></Field>
          <Field label="Search words (one a line)"><textarea rows={4} value={spec.keywords} onChange={(e) => setSpec({ ...spec, keywords: e.target.value })} className={inputCls} /></Field>
          <button type="button" className={btn.dark} onClick={() => post('approve', { headlines: split(spec.headlines), descriptions: split(spec.descriptions), keywords: split(spec.keywords) })}>Approve this ad</button>
        </>
      )}
      {(ad.status === 'approved' || ad.status === 'paused') && (
        <>
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-medium">Budget a month</legend>
            <div className="flex flex-wrap gap-2">
              {(BUDGETS[ad.channel] ?? []).map((b) => (
                <button key={b} type="button" aria-pressed={budget === b} onClick={() => setBudget(b)} className={budget === b ? btn.dark : btn.ghost}>{inr(b).replace('.00', '')}</button>
              ))}
            </div>
          </fieldset>
          <dl className="grid grid-cols-[1fr_auto] gap-1 text-[13px]">
            <dt className="text-ink-soft">Ad budget</dt><dd className="num">{inr(budget)}</dd>
            <dt className="text-ink-soft">RaaS fee ({FEE_BP / 100}%)</dt><dd className="num">{inr((budget * FEE_BP) / 10000)}</dd>
            <dt className="font-semibold">You pay a month</dt><dd className="num font-semibold">{inr(budget + (budget * FEE_BP) / 10000)}</dd>
          </dl>
          <p className="text-[12.5px] text-ink-soft">About {f.low} to {f.high} enquiries a month. A guess from past clinics, not a promise.</p>
          {ad.to_google && !ad.external_id && (
            <Field label="Page the ad opens"><input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://your-website.in" className={inputCls} /></Field>
          )}
          {budget < min && <p role="alert" className="text-[12.5px] text-danger">At least {inr(min)} a month here.</p>}
          <button type="button" className={btn.dark} disabled={budget < min || (ad.to_google && !url)} onClick={() => spend('start', { monthly_budget_paise: budget, ...(url ? { final_url: url } : {}) })}>
            {ad.status === 'paused' ? 'Start again' : ad.to_google ? 'Start on Google' : 'Start the ad'}
          </button>
        </>
      )}
      {stats && (
        <dl className="grid grid-cols-2 gap-3 text-[13px]">
          <div><dt className="text-ink-soft">Spent</dt><dd className="num text-[18px] font-semibold">{inr(stats.spend_paise)}</dd></div>
          <div><dt className="text-ink-soft">Enquiries</dt><dd className="num text-[18px] font-semibold">{stats.leads}</dd></div>
          <div><dt className="text-ink-soft">Booked</dt><dd className="num text-[18px] font-semibold">{stats.booked}</dd></div>
          <div><dt className="text-ink-soft">Cost per booking</dt><dd className="num text-[18px] font-semibold">{stats.cost_per_patient_paise == null ? '—' : inr(stats.cost_per_patient_paise)}</dd></div>
        </dl>
      )}
      {ad.status === 'live' && (
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="New budget a month" value={budget} onChange={(e) => setBudget(Number(e.target.value))} className={`${inputCls} w-auto`}>
            {[...new Set([ad.monthly_budget_paise, ...(BUDGETS[ad.channel] ?? [])])].map((b) => <option key={b} value={b}>{inr(b).replace('.00', '')} a month</option>)}
          </select>
          <button type="button" className={btn.ghost} disabled={budget === ad.monthly_budget_paise} onClick={() => spend('budget', { monthly_budget_paise: budget })}>Change budget</button>
          <button type="button" className={btn.ghost} onClick={() => post('pause', {})}>Pause</button>
        </div>
      )}
      {ad.status !== 'draft' && <Trend id={ad.id} />}
      {ad.spec.google && ad.to_google && <AdControls id={ad.id} />}
      {ad.status !== 'draft' && <History id={ad.id} />}
      {ad.external_id && ad.final_url && <p className="text-[12px] text-ink-soft">On your Google Ads account · opens <a href={ad.final_url} target="_blank" rel="noreferrer" className="underline">{ad.final_url}</a></p>}
    </section>
  );
}

export default function Ads() {
  const ads = useList<Ad>('/marketing/ad-campaigns?limit=100');
  const [picked, setPicked] = useState(() => /[?&]id=([^&]+)/.exec(location.hash)?.[1]); // #/ads?id= from the overview
  const [creating, setCreating] = useState(() => /[?&]new=1/.test(location.hash));
  const shown = ads.data?.find((a) => a.id === picked) ?? ads.data?.[0];
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing" title="Ads" sub="Google and Instagram ads written from your business details. Nothing is spent until you approve and pick a budget.">
        <a href="#/google" className={btn.ghost}>Google results</a>
        <button type="button" className={btn.primary} onClick={() => setCreating(true)}>New ad</button>
      </PageHeader>
      {ads.data?.some((a) => !a.to_google) && (
        <DemoStrip>Instagram ads, and Google ads before an Ads account is picked on the Google page, stay here: nothing is sent or spent.</DemoStrip>
      )}
      {ads.error && <ErrorNote message={ads.error} />}
      <div className="grid gap-4 px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:px-8">
        <section aria-label="Your ads" className="overflow-x-auto rounded-[14px] border border-line bg-surface">
          {ads.data?.length === 0 && <p className="p-6 text-[13px] text-ink-soft">No ads yet. Press New ad.</p>}
          {!!ads.data?.length && (
            <table className="t min-w-[560px]">
              <thead><tr><th scope="col">Ad</th><th scope="col">Where</th><th scope="col">Status</th><th scope="col" className="text-right">Budget a month</th><th scope="col">Made</th></tr></thead>
              <tbody>
                {ads.data.map((a) => (
                  <tr key={a.id} aria-selected={a.id === shown?.id} className={a.id === shown?.id ? 'bg-paper' : ''}>
                    <th scope="row"><button type="button" onClick={() => setPicked(a.id)} className="text-left font-medium hover:underline">{a.name}</button></th>
                    <td>{CHANNEL_LABEL[a.channel] ?? a.channel}</td>
                    <td>{status(a)}</td>
                    <td className="num text-right">{a.monthly_budget_paise ? inr(a.monthly_budget_paise) : '—'}</td>
                    <td>{date(a.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        {shown && <AdPanel key={`${shown.id}-${shown.status}`} ad={shown} onChange={ads.reload} />}
      </div>
      {creating && <NewAd onClose={() => setCreating(false)} onMade={(ad) => { setCreating(false); setPicked(ad.id); ads.reload(); }} />}
    </div>
  );
}
