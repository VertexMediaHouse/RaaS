/** Growth on the phone: Marketing, New ad (Google or Instagram), Ad live, Instagram setup, Follow-ups. */
import { Check, Circle, Star, X } from 'lucide-react';
import { useState } from 'react';
import { type ChannelAccount, type MarketingSummary, api, currentTenant, useApi, useList } from '../../api';
import { date, inr } from '../../format';
import { ToggleSwitch } from '../../ui';
import { type Consent, latestConsent } from '../clinic/clinic';
import { Big, BigGhost, Card, Chip, Demo, Row, Screen, Tabs, errText } from './MobileApp';
import { BUDGETS, FEE_BP, MIN_BUDGET, forecast, go } from './m';

type Spec = { headlines: string[]; descriptions: string[]; keywords: string[]; blocked: string[]; caption: string; cta: string };
type Ad = {
  id: string; name: string; status: string; channel: string; goal: string; radius_km: number | null; monthly_budget_paise: number;
  spec: Spec; approved_at: string | null; started_at: string | null; created_at: string;
};
type Stats = { spend_paise: number; leads: number; booked: number; cost_per_patient_paise: number | null; budget_paise: number; fee_paise: number };
type Review = { id: string; author_name: string; rating: number; body: string; posted_at: string; reply_body: string };
const Alert = ({ text }: { text?: string }) => text ? <p role="alert" className="rounded-[12px] bg-danger-soft p-3 text-[13px] text-danger">{text}</p> : null;
const PLATFORM: Record<string, string> = { google_ads: 'Google', instagram: 'Instagram' };
const STATUS: Record<string, string> = { draft: 'Draft', approved: 'Approved', live: 'Live', paused: 'Paused' };

// ---- Marketing
export function Marketing() {
  const summary = useApi<MarketingSummary>('/marketing/summary');
  const reviews = useList<Review>('/marketing/reviews?replied=false&limit=20');
  const ads = useList<Ad>('/marketing/ad-campaigns?limit=50');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string>();
  const clinic = currentTenant()?.name ?? 'our clinic';
  const draftFor = (r: Review) => drafts[r.id] ?? (r.rating >= 4
    ? `Thank you, ${r.author_name.split(' ')[0]}. We are glad the visit went well. See you at ${clinic}.`
    : `Thank you for telling us, ${r.author_name.split(' ')[0]}. We are sorry about this and are working on it. Please call us so we can help.`);
  const approve = (r: Review) => api(`/marketing/reviews/${r.id}`, { method: 'PATCH', body: { reply_body: draftFor(r) } })
    .then(() => { setProblem(undefined); reviews.reload(); }, (e) => setProblem(errText(e)));
  const google = (summary.data?.leads.by_channel.google_ads ?? 0) + (summary.data?.leads.by_channel.google_business ?? 0);

  return (
    <Screen title="Marketing" back="more">
      <Alert text={problem} />
      <div className="grid grid-cols-2 gap-3">
        <Card><p className="text-[12.5px] text-ink-soft">Google enquiries</p><p className="num text-[22px] font-semibold">{google}</p><p className="text-[11.5px] text-ink-soft">This month</p></Card>
        <Card><p className="text-[12.5px] text-ink-soft">Rating</p><p className="num flex items-center gap-1 text-[22px] font-semibold">{summary.data?.reviews.avg_rating ?? '–'}<Star className="size-4 fill-marigold text-marigold" aria-hidden /></p><p className="text-[11.5px] text-ink-soft">{summary.data?.reviews.count ?? 0} reviews</p></Card>
      </div>
      {reviews.data?.map((r) => (
        <Card key={r.id}>
          <p className="text-[13px] font-semibold">{r.author_name} · {'★'.repeat(r.rating)}<span className="text-ink-faint">{'★'.repeat(5 - r.rating)}</span></p>
          <p className="mt-1 text-[14px]">“{r.body}”</p>
          <label className="mt-2 flex flex-col gap-1 text-[12px] font-medium text-ink-soft">Reply (AI draft, edit if you like)
            <textarea value={draftFor(r)} onChange={(e) => setDrafts({ ...drafts, [r.id]: e.target.value })} rows={3} className="rounded-[12px] border border-line p-2.5 text-[14px] font-normal text-ink" /></label>
          <button type="button" className={`${Big} mt-2`} onClick={() => approve(r)}>Approve reply</button>
        </Card>
      ))}
      {(reviews.data?.length ?? 0) > 0 && <Demo>Approved replies are kept in RaaS. Posting to Google happens from the Google screen once your profile is connected.</Demo>}
      <Card>
        <h2 className="pb-2 text-[15px] font-semibold">Running</h2>
        {ads.data?.map((a) => (
          <Row key={a.id} to={['draft', 'approved'].includes(a.status) ? `ad/new?platform=${a.channel}&id=${a.id}` : `ad/${a.id}`}>
            <span className="flex items-center justify-between gap-2"><span className="truncate text-[14px] font-medium">{PLATFORM[a.channel] ?? a.channel} ad · {a.name}</span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${a.status === 'live' ? 'bg-[#E3F1E6] text-[#1E6B34]' : 'bg-[#EFEDEA] text-ink-soft'}`}>{STATUS[a.status] ?? a.status}</span></span>
          </Row>
        ))}
        <Row to="instagram"><span className="text-[14px] font-medium">Instagram</span></Row>
        <a href="#/google" className="flex items-center border-t border-[#EEEBE6] pt-3 text-[14px] font-medium">Google profile and posts</a>
      </Card>
      <a href="#/m/ad/new?platform=google_ads" className={Big}>New Google ad</a>
    </Screen>
  );
}

// ---- New ad: Ask -> Create -> Approve -> Budget -> Sent
const GOALS = [['more_patients', 'More patients'], ['checkups', 'Check-ups'], ['treatment', 'A treatment']] as const;
const RADII = [3, 5, 10];
const STEPS = ['Ask', 'Create', 'Approve', 'Budget', 'Sent'];

export function AdWizard({ platform }: { platform: string }) {
  const resume = new URLSearchParams(location.hash.split('?')[1]).get('id');
  const items = useList<{ id: string; name: string }>('/items?kind=service&limit=50');
  const services = (items.data ?? []).filter((i) => !i.name.startsWith('Consultation')); // treatments, not each doctor's consultation
  const [step, setStep] = useState(resume ? 2 : 0);
  const [ask, setAsk] = useState({ goal: 'more_patients', radius: 5, services: [] as string[] });
  const [ad, setAd] = useState<Ad>();
  const loaded = useApi<Ad>(resume && !ad ? `/marketing/ad-campaigns/${resume}` : null);
  const cur = ad ?? loaded.data;
  const at = step === 2 && cur?.status === 'approved' ? 3 : step; // a resumed ad that was already approved goes to the budget
  const [budget, setBudget] = useState(BUDGETS[platform]?.[1] ?? 10_000_00);
  const [view, setView] = useState<'feed' | 'story'>('feed');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const name = PLATFORM[platform] ?? platform;
  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    try { await f(); setProblem(undefined); } catch (e) { setProblem(errText(e)); } finally { setBusy(false); }
  };
  const create = () => run(async () => {
    setStep(1);
    const made = await api<Ad>('/marketing/ad-campaigns', { method: 'POST', body: { platform, goal: ask.goal, radius_km: ask.radius,
      services: ask.services } });
    await new Promise((r) => setTimeout(r, 900)); // let the "making your ad" step be seen
    setAd(made);
    setStep(2);
  }).finally(() => setStep((s) => (s === 1 ? 0 : s)));
  const edit = (k: keyof Spec, v: string[]) => cur && setAd({ ...cur, spec: { ...cur.spec, [k]: v } });
  const approve = () => run(async () => {
    if (!cur) return;
    setAd(await api<Ad>(`/marketing/ad-campaigns/${cur.id}/approve`, { method: 'POST', body: { headlines: cur.spec.headlines, descriptions: cur.spec.descriptions, keywords: cur.spec.keywords } }));
    setStep(3);
  });
  const start = () => run(async () => {
    if (!cur) return;
    setAd(await api<Ad>(`/marketing/ad-campaigns/${cur.id}/start`, { method: 'POST', body: { monthly_budget_paise: budget } }));
    setStep(4);
  });
  const tweak = (t: string) => {
    if (!cur) return;
    if (t === 'shorter') edit('headlines', cur.spec.headlines.map((h) => h.split(' ').slice(0, 4).join(' ')));
    if (t === 'evenings') edit('descriptions', [...cur.spec.descriptions.filter((d) => !d.includes('evening')), 'Open evenings too. Book on WhatsApp.']);
    if (t === 'nearme') edit('keywords', [...new Set([...cur.spec.keywords, 'clinic near me', 'doctor near me'])]);
  };

  return (
    <Screen title={`New ${name} ad`} back="marketing">
      <ol className="flex gap-1" aria-label="Steps">
        {STEPS.map((s, i) => <li key={s} aria-current={i === at ? 'step' : undefined} className="flex-1"><span className={`block h-1.5 rounded-full ${i <= at ? 'bg-coral' : 'bg-[#EFEDEA]'}`} /><span className={`mt-1 block text-[11px] ${i === at ? 'font-semibold' : 'text-ink-soft'}`}>{s}</span></li>)}
      </ol>
      <Alert text={problem} />

      {at === 0 && (
        <>
          <fieldset><legend className="mb-1.5 text-[14px] font-semibold">What do you want?</legend>
            <div className="flex flex-wrap gap-2">{GOALS.map(([g, l]) => <Chip key={g} on={ask.goal === g} onClick={() => setAsk({ ...ask, goal: g })}>{l}</Chip>)}</div></fieldset>
          <fieldset><legend className="mb-1.5 text-[14px] font-semibold">How far do patients come from?</legend>
            <div className="grid grid-cols-3 gap-2">{RADII.map((r) => <Chip key={r} on={ask.radius === r} onClick={() => setAsk({ ...ask, radius: r })}>{r} km</Chip>)}</div></fieldset>
          {services.length > 0 && (
            <fieldset><legend className="mb-1.5 text-[14px] font-semibold">Which services? <span className="font-normal text-ink-soft">(optional)</span></legend>
              <div className="flex flex-wrap gap-2">{services.map((s) => {
                const label = s.name;
                const on = ask.services.includes(label);
                return <Chip key={s.id} on={on} onClick={() => setAsk({ ...ask, services: on ? ask.services.filter((x) => x !== label) : [...ask.services, label] })}>{label}</Chip>;
              })}</div></fieldset>
          )}
          <button type="button" className={Big} disabled={busy} onClick={create}>Make my ad</button>
        </>
      )}

      {at === 1 && (
        <Card className="flex flex-col gap-2">
          {['Reading your clinic, doctors and timings', 'Writing the ad, keeping health ad rules', `Picking ${platform === 'google_ads' ? 'search words' : 'who sees it'} within ${ask.radius} km`].map((t) => (
            <p key={t} className="flex items-center gap-2 text-[14px]"><Circle className="size-4 animate-pulse text-coral" aria-hidden />{t}</p>
          ))}
        </Card>
      )}

      {at === 2 && cur && (
        <>
          {platform === 'google_ads' ? (
            <Card>
              <p className="text-[11px] font-semibold">Sponsored</p>
              <p className="text-[16px] leading-snug font-medium text-[#1A0DAB]">{cur.spec.headlines.slice(0, 3).join(' | ')}</p>
              <p className="mt-1 text-[13px] text-ink-soft">{cur.spec.descriptions.join(' ')}</p>
            </Card>
          ) : (
            <>
              <Tabs value={view} onChange={setView} options={[['feed', 'Feed post'], ['story', 'Story']]} />
              <Card className={view === 'story' ? 'mx-auto aspect-[9/16] w-2/3 bg-ink text-white' : ''}>
                <div className={`grid place-items-center rounded-[12px] bg-coral-soft text-center text-[18px] font-semibold text-coral ${view === 'story' ? 'h-2/3' : 'aspect-square'}`}>{cur.spec.cta}</div>
                <p className="mt-2 text-[13.5px]">{cur.spec.caption}</p>
              </Card>
              <Demo>Demo: the picture is a placeholder. Use your own clinic photo when real Instagram ads are connected.</Demo>
            </>
          )}
          {platform === 'google_ads' && (
            <Card>
              <h2 className="pb-2 text-[14px] font-semibold">Search words</h2>
              <div className="flex flex-wrap gap-1.5">{cur.spec.keywords.map((k) => (
                <span key={k} className="flex items-center gap-1 rounded-full bg-[#EFEDEA] py-1 pr-1.5 pl-3 text-[13px]">{k}
                  <button type="button" aria-label={`Remove ${k}`} onClick={() => edit('keywords', cur.spec.keywords.filter((x) => x !== k))}><X className="size-3.5" aria-hidden /></button></span>
              ))}</div>
            </Card>
          )}
          <Card>
            <h2 className="pb-1 text-[14px] font-semibold">Words we keep out</h2>
            <p className="text-[13px] text-ink-soft">{cur.spec.blocked.join(', ')}. Health ads may not promise results or offers.</p>
          </Card>
          <div className="flex flex-wrap gap-2">
            {[['shorter', 'Shorter headlines'], ['evenings', 'Mention evenings'], ['nearme', 'Add “near me”']].map(([t, l]) => (
              <button key={t} type="button" onClick={() => tweak(t)} className="min-h-9 rounded-full border border-dashed border-line px-3 text-[13px]">{l}</button>
            ))}
          </div>
          <button type="button" className={Big} disabled={busy} onClick={approve}>Approve ad</button>
        </>
      )}

      {at === 3 && cur && (
        <>
          <p className="text-[14px] font-semibold">Monthly budget</p>
          <div className="grid grid-cols-3 gap-2">{(BUDGETS[platform] ?? []).map((b) => <Chip key={b} on={budget === b} onClick={() => setBudget(b)}>{inr(b).replace('.00', '')}</Chip>)}</div>
          <Card className="flex flex-col gap-1.5 text-[14px]">
            <p className="flex justify-between"><span>Ad budget</span><span className="num">{inr(budget)}</span></p>
            <p className="flex justify-between text-ink-soft"><span>RaaS fee ({FEE_BP / 100}%)</span><span className="num">{inr((budget * FEE_BP) / 10000)}</span></p>
            <p className="flex justify-between border-t border-line pt-1.5 font-semibold"><span>You pay a month</span><span className="num">{inr(budget + (budget * FEE_BP) / 10000)}</span></p>
          </Card>
          <Card><p className="text-[14px]">About <b>{forecast(budget).low}–{forecast(budget).high} enquiries</b> a month.</p>
            <p className="text-[12px] text-ink-soft">A rough guess from typical clinic ads, not a promise. After a month we use your own numbers.</p></Card>
          {budget < MIN_BUDGET[platform] && <Alert text={`At least ${inr(MIN_BUDGET[platform])} a month for ${name}.`} />}
          <button type="button" className={Big} disabled={busy} onClick={start}>Start ad</button>
        </>
      )}

      {at === 4 && cur && (
        <>
          <Card className="flex flex-col gap-3">
            {[[`Approved ${cur.approved_at ? date(cur.approved_at) : ''}`, true], [`Ready to send to ${name}`, true], [`${name} checks the ad (usually within a day)`, false], ['Live: patients start seeing it', false]].map(([t, done]) => (
              <p key={String(t)} className="flex items-center gap-2.5 text-[14px]">{done ? <Check className="size-5 text-[#1E6B34]" aria-hidden /> : <Circle className="size-5 text-ink-faint" aria-hidden />}{t}</p>
            ))}
          </Card>
          <Demo>Demo: nothing was sent to {name}. Publishing ads is switched on once the {name} connection is verified.</Demo>
          <button type="button" className={Big} onClick={() => go(`ad/${cur.id}`)}>See the ad</button>
        </>
      )}
    </Screen>
  );
}

// ---- Ad live
export function AdLive({ id }: { id?: string }) {
  const ad = useApi<Ad>(id ? `/marketing/ad-campaigns/${id}` : null);
  const stats = useApi<Stats>(id ? `/marketing/ad-campaigns/${id}/stats` : null);
  const [problem, setProblem] = useState<string>();
  const a = ad.data;
  const s = stats.data;
  if (!a) return <Screen title="Ad" back="marketing"><p className="text-[13px] text-ink-soft">{ad.error ?? 'Loading…'}</p></Screen>;
  const act = (what: 'pause' | 'start') => api(`/marketing/ad-campaigns/${a.id}/${what}`, { method: 'POST', body: {} })
    .then(() => { setProblem(undefined); ad.reload(); }, (e) => setProblem(errText(e)));
  const tip = !s ? '' : s.leads > s.booked * 3 ? `${s.leads - s.booked} people asked but did not book. Reply to them today; most book within a day of asking.`
    : s.booked ? 'Patients are booking. Keep the ad running for the month to learn what works.' : 'No enquiries yet. Give it a week; new ads take a few days.';
  return (
    <Screen title={`${PLATFORM[a.channel] ?? a.channel} ad`} back="marketing">
      <Alert text={problem} />
      <p className="-mt-2 text-[13px] text-ink-soft">{a.name} · {STATUS[a.status] ?? a.status}{a.started_at ? ` since ${date(a.started_at)}` : ''}</p>
      <div className="grid grid-cols-3 gap-2">
        {[['Spent', s ? inr(s.spend_paise) : '–'], ['Bookings', s ? String(s.booked) : '–'], ['Per patient', s?.cost_per_patient_paise ? inr(s.cost_per_patient_paise) : '–']].map(([l, v]) => (
          <Card key={l} className="p-3"><p className="text-[11.5px] text-ink-soft">{l}</p><p className="num text-[17px] font-semibold">{v}</p></Card>
        ))}
      </div>
      {s && <p className="text-[12.5px] text-ink-soft">{s.leads} enquiries · budget {inr(s.budget_paise)} a month</p>}
      {tip && <Card className="border-coral/40"><p className="text-[12px] font-semibold text-coral uppercase">Needs you</p><p className="mt-1 text-[14px]">{tip}</p>
        <a href="#/m/leads" className="mt-2 inline-block text-[13px] font-semibold text-coral">Open leads</a></Card>}
      <Card>
        <h2 className="pb-1.5 text-[14px] font-semibold">What RaaS does on this ad</h2>
        <ul className="flex list-disc flex-col gap-1 pl-4 text-[13.5px]">
          <li>Keeps out {a.spec.blocked?.slice(0, 4).join(', ')} and other words health ads may not use.</li>
          <li>Counts enquiries from {PLATFORM[a.channel] ?? a.channel} and which of them booked a visit.</li>
          <li>Shows within {a.radius_km ?? 5} km of the clinic.</li>
        </ul>
      </Card>
      <div className="grid grid-cols-2 gap-2">
        {a.status === 'live' ? <button type="button" className={BigGhost} onClick={() => act('pause')}>Pause</button>
          : a.status === 'paused' ? <button type="button" className={BigGhost} onClick={() => act('start')}>Restart</button> : <span />}
        <a href={`#/m/ad/new?platform=${a.channel}`} className={Big}>New ad</a>
      </div>
      <Demo>Demo: pausing changes RaaS only; nothing is sent to {PLATFORM[a.channel] ?? a.channel} yet.</Demo>
    </Screen>
  );
}

// ---- Instagram
export function Instagram() {
  const accounts = useList<ChannelAccount>('/marketing/channel-accounts?limit=50');
  const ads = useList<Ad>('/marketing/ad-campaigns?limit=50');
  const has = (ch: string) => (accounts.data ?? []).some((a) => a.channel === ch && a.status === 'active');
  const steps: [string, boolean, string][] = [
    ['Instagram business account', has('instagram'), 'Connect it in Settings, Integrations.'],
    ['Facebook page linked', has('facebook'), 'Instagram ads run through a Facebook page.'],
    ['Payment method in Meta', false, 'Add it in Meta Business. RaaS cannot check this yet.'],
  ];
  const mine = (ads.data ?? []).filter((a) => a.channel === 'instagram');
  return (
    <Screen title="Instagram" back="marketing">
      <Card>
        {steps.map(([label, done, help]) => (
          <div key={label} className="flex items-start gap-3 border-t border-[#EEEBE6] py-3 first:border-t-0 first:pt-0 last:pb-0">
            <span className={`grid size-6 shrink-0 place-items-center rounded-full ${done ? 'bg-[#E3F1E6] text-[#1E6B34]' : 'bg-[#EFEDEA] text-ink-faint'}`}>{done ? <Check className="size-4" aria-hidden /> : null}</span>
            <span><span className="block text-[14.5px] font-medium">{label}</span><span className="text-[12.5px] text-ink-soft">{help}</span></span>
          </div>
        ))}
      </Card>
      {mine.length > 0 && <Card>{mine.map((a) => <Row key={a.id} to={a.status === 'draft' ? `ad/new?platform=instagram&id=${a.id}` : `ad/${a.id}`}><span className="text-[14px] font-medium">{a.name} · {STATUS[a.status] ?? a.status}</span></Row>)}</Card>}
      <p className="text-[12.5px] text-ink-soft">Instagram ads start at {inr(MIN_BUDGET.instagram)} a month.</p>
      <a href="#/m/ad/new?platform=instagram" className={has('instagram') ? Big : `${Big} pointer-events-none opacity-50`} aria-disabled={!has('instagram')}>Create Instagram ad</a>
    </Screen>
  );
}

// ---- Follow-ups
type Sequence = { id: string; name: string; trigger: string; is_active: boolean };
type Campaign = { id: string; name: string; body: string; status: string; counts: Record<string, number> };
const HELP: Record<string, string> = {
  'clinic.visit_reminder': 'WhatsApp a day before each visit', 'clinic.payment_reminder': 'When a bill is still due after 3 days',
  'clinic.checkup_due': 'Six months after the last visit',
};

export function FollowUps() {
  const seqs = useList<Sequence>('/marketing/sequences?limit=50');
  const drafts = useList<Campaign>('/marketing/campaigns?status=draft&limit=10');
  const consents = useList<Consent>('/marketing/consents?channel=whatsapp&limit=500');
  const [sent, setSent] = useState<Campaign>();
  const [problem, setProblem] = useState<string>();
  const answers = Object.values(latestConsent(consents.data ?? []));
  const yes = answers.filter((a) => a === 'opted_in').length;
  const stop = answers.filter((a) => a === 'opted_out').length;
  const run = (f: () => Promise<unknown>) => f().then(() => setProblem(undefined), (e) => setProblem(errText(e)));
  const clinicSeqs = (seqs.data ?? []).filter((s) => s.trigger.startsWith('clinic.'));
  return (
    <Screen title="Follow-ups" back="more">
      <Alert text={problem} />
      <Card>
        {clinicSeqs.map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-3 border-t border-[#EEEBE6] py-3 first:border-t-0 first:pt-0 last:pb-0">
            <span><span className="block text-[14.5px] font-medium">{s.name}</span><span className="text-[12.5px] text-ink-soft">{HELP[s.trigger]}</span></span>
            <ToggleSwitch checked={s.is_active} label={s.name} onChange={(on) => run(async () => { await api(`/marketing/sequences/${s.id}`, { method: 'PATCH', body: { is_active: on } }); await seqs.reload(); })} />
          </div>
        ))}
        {!seqs.loading && !clinicSeqs.length && <p className="text-[13px] text-ink-soft">No follow-ups set up yet.</p>}
      </Card>
      <p className="text-[12.5px] text-ink-soft">{yes} patients agreed to WhatsApp · {stop} replied STOP and get nothing.</p>
      {drafts.data?.map((c) => (
        <Card key={c.id}>
          <p className="text-[12px] font-semibold text-coral uppercase">Approve bulk message</p>
          <p className="mt-1 text-[15px] font-semibold">{c.name}</p>
          <p className="mt-1 rounded-[12px] bg-[#DCF3E0] p-2.5 text-[14px]">{c.body}</p>
          <p className="mt-1.5 text-[12.5px] text-ink-soft">Goes to {yes} patients who said yes. Others are skipped.</p>
          <button type="button" className={`${Big} mt-2`} onClick={() => run(async () => {
            setSent(await api<Campaign>(`/marketing/campaigns/${c.id}/send`, { method: 'POST' }));
            await drafts.reload();
          })}>Approve and send</button>
        </Card>
      ))}
      {sent && <Demo>“{sent.name}”: {sent.counts.recipients} queued, {sent.counts.skipped_no_consent} skipped without consent. Demo: nothing was sent on WhatsApp.</Demo>}
    </Screen>
  );
}
