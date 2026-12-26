// Connect a WhatsApp number to Meta: Embedded Signup (Meta's popup, Facebook JS SDK) for businesses, or a test number's
// ids and token from the Meta app dashboard. Docs: docs/DECISIONS.md, "WhatsApp Cloud API".
import { ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type WhatsAppStatus, api, useApi } from '../../api';
import { ErrorNote, Field, btn, inputAutoCls, inputCls } from '../../ui';

type FB = { init: (o: object) => void; login: (cb: (r: { authResponse?: { code?: string } }) => void, o: object) => void };
declare global { interface Window { FB?: FB; fbAsyncInit?: () => void } }

/** Load Meta's SDK once; resolves when FB is ready. */
let sdk: Promise<FB> | undefined;
const loadSdk = (appId: string, version: string) => (sdk ??= new Promise<FB>((ok, fail) => {
  window.fbAsyncInit = () => { window.FB!.init({ appId, autoLogAppEvents: true, xfbml: true, version }); ok(window.FB!); };
  const s = Object.assign(document.createElement('script'), { src: 'https://connect.facebook.net/en_US/sdk.js', async: true, defer: true, crossOrigin: 'anonymous' });
  s.onerror = () => { sdk = undefined; fail(new Error('Could not load Facebook sign-in. Check the connection and try again.')); };
  document.body.append(s);
}));

const QUALITY: Record<string, string> = { GREEN: 'High quality', YELLOW: 'Medium quality', RED: 'Low quality' };

export default function WhatsAppConnect({ onChange }: { onChange?: () => void }) {
  const st = useApi<WhatsAppStatus>('/marketing/whatsapp/status');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState('');
  const [manual, setManual] = useState(false);
  const [m, setM] = useState({ waba_id: '', phone_number_id: '', access_token: '', pin: '' });
  const session = useRef<{ waba_id?: string; phone_number_id?: string; code?: string }>({});
  const s = st.data;
  const signup = !!s?.app_id && !!s?.config_id;

  const run = (f: () => Promise<unknown>) => {
    setBusy(true);
    f().then(() => { setError(undefined); st.reload(); onChange?.(); }, (e: Error) => setError(e.message)).finally(() => setBusy(false));
  };
  const connect = (body: Record<string, string>) => run(() => api('/marketing/whatsapp/connect', { method: 'POST', body }));
  // The ids come in a message event and the code in the login callback, in either order: send when both are here.
  const tryFinish = () => {
    const { waba_id, phone_number_id, code } = session.current;
    if (waba_id && phone_number_id && code) {
      session.current = {};
      connect({ waba_id, phone_number_id, code, ...(pin && { pin }) });
    }
  };
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (!e.origin.endsWith('facebook.com')) return;
      try {
        const d = JSON.parse(e.data);
        if (d.type !== 'WA_EMBEDDED_SIGNUP') return;
        if (d.event === 'FINISH') { session.current = { ...session.current, waba_id: d.data?.waba_id, phone_number_id: d.data?.phone_number_id }; tryFinish(); }
        else if (d.event === 'CANCEL') setError('Sign-up was closed before the end. Nothing was connected.');
        else if (d.event === 'ERROR') setError(d.data?.error_message || 'Meta reported an error during sign-up.');
      } catch { /* not ours */ }
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  });
  const launch = () => run(async () => {
    const fb = await loadSdk(s!.app_id, s!.graph_version);
    fb.login((r) => {
      if (r.authResponse?.code) { session.current.code = r.authResponse.code; tryFinish(); }
    }, { config_id: s!.config_id, response_type: 'code', override_default_response_type: true, extras: { setup: {} } });
  });

  if (!s?.numbers) return st.error ? <ErrorNote message={st.error} /> : null;
  return (
    <div className="space-y-3">
      {error && <ErrorNote message={error} />}
      {s.numbers.map((n) => (
        <div key={n.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line p-3">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-ink">{n.display_phone || 'Number'} · {n.display_name}</p>
            <p className="text-xs text-ink-soft">
              {n.live ? `Connected to Meta${n.quality_rating ? ` · ${QUALITY[n.quality_rating] ?? n.quality_rating}` : ''}` : 'Not connected to Meta: messages stay here (demo)'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${n.live ? 'bg-success-soft text-success' : 'bg-paper text-ink-soft'}`}>
              <ShieldCheck className="size-3" aria-hidden /> {n.live ? 'Live' : 'Demo'}
            </span>
            {n.live && (
              <button type="button" className={btn.ghost} disabled={busy}
                onClick={() => confirm(`Disconnect ${n.display_phone || 'this number'}? Chats stay; nothing is sent until you connect again.`)
                  && run(() => api('/marketing/whatsapp/disconnect', { method: 'POST', body: { id: n.id } }))}>Disconnect</button>
            )}
          </div>
        </div>
      ))}
      {!s.numbers.some((n) => n.live) && (
        s.missing.length ? (
          <p className="text-xs text-ink-soft">
            WhatsApp sign-up is not set up on this RaaS server yet (missing {s.missing.join(', ')}). Meta sends messages to {s.webhook_url}.
          </p>
        ) : (
          <div className="space-y-2.5">
            {signup && (
              <div className="flex flex-wrap items-end gap-2">
                <Field label="New PIN for the number (6 digits, optional)">
                  <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" className={`${inputAutoCls} w-40`} />
                </Field>
                <button type="button" className={btn.primary} disabled={busy || (!!pin && pin.length !== 6)} onClick={launch}>Connect with Facebook</button>
              </div>
            )}
            <button type="button" className="text-xs font-medium text-coral underline" onClick={() => setManual(!manual)}>
              {manual ? 'Hide' : signup ? 'Or use a test number from the Meta app' : 'Connect with ids from the Meta app'}
            </button>
            {manual && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {([['waba_id', 'WhatsApp Business Account id'], ['phone_number_id', 'Phone number id'], ['access_token', 'Access token'], ['pin', 'PIN to register (optional)']] as const).map(([k, l]) => (
                  <Field key={k} label={l}>
                    <input value={m[k]} onChange={(e) => setM({ ...m, [k]: e.target.value.trim() })} type={k === 'access_token' ? 'password' : 'text'} autoComplete="off" className={inputCls} />
                  </Field>
                ))}
                <div className="sm:col-span-2">
                  <button type="button" className={btn.dark} disabled={busy || !m.waba_id || !m.phone_number_id || !m.access_token}
                    onClick={() => connect(Object.fromEntries(Object.entries(m).filter(([, v]) => v)))}>Connect</button>
                </div>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
