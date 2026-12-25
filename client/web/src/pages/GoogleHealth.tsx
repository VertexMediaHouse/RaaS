/** Is Google ready to run the ads: billing, verification, and the call and address extras on every ad
 * (server: marketing/google_health.py). Adding an extra changes every ad on Google, so it asks first. */
import { AlertCircle, Check, Info } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { api, useApi } from '../api';
import { ErrorNote, btn } from '../ui';

type Health = {
  billing: '' | 'ready' | 'pending' | 'missing'; verification: { state: string; text: string } | null;
  call: string | null; location: boolean | null; errors: string[];
};
const BILLING = {
  ready: 'Billing is set up.', pending: 'Google is checking your billing details.',
  missing: 'No billing yet. Google runs no ads until you add a way to pay in Google Ads.',
};
const link = 'text-[12.5px] font-medium text-ink underline whitespace-nowrap';

function Row({ ok, text, children }: { ok?: boolean; text: string; children?: ReactNode }) {
  const Icon = ok === undefined ? Info : ok ? Check : AlertCircle;
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 py-2.5">
      <span className="flex min-w-0 flex-1 gap-2">
        <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${ok === undefined ? 'text-ink-faint' : ok ? 'text-success' : 'text-marigold'}`} />{text}
      </span>
      {children}
    </li>
  );
}

export default function GoogleHealth({ phone }: { phone: string }) {
  const got = useApi<Health>('/marketing/google/health');
  const [saved, setSaved] = useState<Health>();
  const [error, setError] = useState<string>();
  const h = saved ?? got.data;
  const add = (body: object, ask: string) => confirm(ask) &&
    api<Health>('/marketing/google/health', { method: 'POST', body }).then((r) => { setSaved(r); setError(undefined); }, (e: Error) => setError(e.message));
  const num = phone.replace(/[^\d+]/g, '');
  return (
    <section className="panel p-5" aria-labelledby="google-setup">
      <h2 id="google-setup" className="text-[15px] font-semibold text-ink">Google setup</h2>
      {[got.error, error, ...(h?.errors ?? [])].filter(Boolean).map((e) => <ErrorNote key={e} message={e!} />)}
      {h && (
        <ul className="mt-2 divide-y divide-line text-[13px]">
          {h.billing && (
            <Row ok={h.billing === 'ready'} text={BILLING[h.billing]}>
              {h.billing !== 'ready' && <a href="https://ads.google.com" target="_blank" rel="noreferrer" className={link}>Open Google Ads</a>}
            </Row>
          )}
          {h.billing && (
            <Row text="Google may ask you to prove who runs the ads. If it does, finish before the date Google gives, or your ads stop.">
              <a href="https://support.google.com/adspolicy/answer/9703665" target="_blank" rel="noreferrer" className={link}>How it works</a>
            </Row>
          )}
          {h.verification && <Row ok={h.verification.state === 'verified'} text={h.verification.text} />}
          {h.call !== null && (
            <Row ok={!!h.call} text={h.call ? `Your ads show a call button: ${h.call}.` : 'Your ads have no call button.'}>
              {!h.call && num && (
                <button type="button" className={btn.ghost} onClick={() => add({ add: 'call', phone: num }, `This adds a call button with ${num} to all your ads on Google. Go ahead?`)}>
                  Add call button
                </button>
              )}
            </Row>
          )}
          {h.location !== null && (
            <Row ok={h.location} text={h.location ? 'Your ads show your address from your Business Profile.' : 'Your ads do not show your address.'}>
              {!h.location && h.verification && (
                <button type="button" className={btn.ghost} onClick={() => add({ add: 'location' }, 'This shows your Business Profile address on all your ads on Google. Go ahead?')}>
                  Show address on ads
                </button>
              )}
            </Row>
          )}
        </ul>
      )}
    </section>
  );
}
