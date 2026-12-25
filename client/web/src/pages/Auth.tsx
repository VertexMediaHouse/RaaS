import { Check, Globe, MessageSquare } from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { type Me, type NewBusiness, type Tenant, createBusiness, devLogin, openTenant } from '../api';
import { AuthFailure, type AuthProblem, GOOGLE_LOGIN, TEST_CODE, indianMobile, sendCode, showPhone, signOut, testMode, verifyCode } from '../auth';
import { type AuthText, LANG_TAG, TEXT } from '../authText';
import { type Lang, LangToggle, RaasMark } from '../ui';

const LANG_KEY = 'raas.lang';
const RESEND_SECONDS = 60; // Supabase's default wait between codes for one number
const LANGUAGE_CHOICES = [['gu', 'hi'], ['gu'], ['hi'], ['hi', 'en'], ['en']] as const;

const cta = 'inline-flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-[12px] bg-coral px-4 text-[15px] font-semibold text-ink transition-colors hover:bg-coral/90 disabled:opacity-60';
const plain = 'inline-flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-[12px] border border-line bg-surface px-4 text-[15px] font-semibold text-ink hover:bg-paper disabled:opacity-60';
const field = 'min-h-[46px] w-full rounded-[12px] border border-line bg-surface px-3.5 text-[15px] font-normal text-ink focus:border-ink';
const label = 'flex flex-col gap-2 text-[13.5px] font-semibold';
const strongLink = 'font-semibold text-ink underline underline-offset-2';
const coralLink = 'font-semibold text-[#C2361D] underline underline-offset-2 disabled:text-ink-soft disabled:no-underline';

const savedLang = (): Lang => {
  const saved = localStorage.getItem(LANG_KEY);
  return saved && Object.hasOwn(TEXT, saved) ? (saved as Lang) : 'English';
};
const problemOf = (e: unknown): AuthProblem => (e instanceof AuthFailure ? e.problem : 'noServer');

/** Login, and registration in three steps: mobile, business, connect. `me` without a business continues at step 2. */
export default function Auth({ me, signup, onSignedIn, onOpen }: {
  me: Me | null; signup: boolean; onSignedIn: () => Promise<boolean>; onOpen: (t: Tenant) => void;
}) {
  const [lang, setLang] = useState(savedLang);
  const [codeSent, setCodeSent] = useState(false);
  const [created, setCreated] = useState<Tenant>();
  const t = TEXT[lang];
  const registering = signup || Boolean(me);
  const step = created ? 2 : me ? 1 : 0;
  const head = registering ? t.signupHead : t.loginHead;

  return (
    <div lang={LANG_TAG[lang]} className="flex min-h-dvh flex-col bg-paper lg:grid lg:grid-cols-2">
      <header className="flex flex-col rounded-b-[28px] bg-ink px-6 pt-12 pb-8 text-white lg:rounded-none lg:px-14 lg:py-12">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <RaasMark size={26} />
            <div className="hidden lg:block">
              <p className="text-[20px] leading-none font-semibold tracking-tight">RaaS</p>
              <p className="mt-1 text-xs text-white/60">by Vertex Tech House</p>
            </div>
          </div>
          <div className={codeSent && !me ? 'hidden lg:block' : ''}>
            <LangToggle dark value={lang} onChange={(l) => { setLang(l); localStorage.setItem(LANG_KEY, l); }} />
          </div>
        </div>

        <div className="mt-7 lg:my-auto lg:max-w-[520px] lg:py-10">
          <p className="text-[27px] leading-[1.15] font-semibold tracking-tight lg:text-[40px]">{head[0]}<br />{head[1]}</p>
          <div className="hidden lg:block">
            <ul className="mt-8 space-y-5">
              {(registering ? t.signupPoints : t.loginPoints).map(([title, sub]) => (
                <li key={title} className="flex items-center gap-3">
                  <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-white/10 text-coral"><Check className="size-3.5" strokeWidth={2.5} aria-hidden /></span>
                  <div>
                    <p className="text-[15px] leading-tight font-semibold">{title}</p>
                    <p className="mt-1 text-[13.5px] leading-tight text-white/60">{sub}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-8 rounded-[16px] border border-white/10 bg-white/[0.05] p-[18px]">
              <p className="text-[13px] text-white/60">{t.morning}</p>
              <p className="mt-2 text-[20px] leading-snug font-semibold tracking-tight"><span className="text-[#FF6A52]">{t.enquiries}</span>{t.needYou}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
                {t.morningItems.map((i) => <p key={i} className="rounded-[10px] bg-white/[0.06] px-3 py-2.5">{i}</p>)}
              </div>
            </div>
          </div>
        </div>
        <p className="hidden text-[13px] text-white/55 lg:block">{t.foot}</p>
      </header>

      <main className="flex flex-1 flex-col px-6 pt-8 pb-7 lg:items-center lg:justify-center lg:py-12">
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col lg:flex-none">
          {registering && !(codeSent && !me) && <Progress step={step} text={t.steps[step]} />}
          {created ? <Connect t={t} onOpen={() => onOpen(created)} />
            : me ? <Business t={t} me={me} onCreated={(tenant) => { openTenant(tenant, me.user_id); setCreated(tenant); }} />
            : <Phone t={t} signup={signup} onCodeSent={setCodeSent} onSignedIn={onSignedIn} onOpen={onOpen} />}
        </div>
      </main>
    </div>
  );
}

function Progress({ step, text }: { step: number; text: string }) {
  return (
    <div className="mb-6">
      <div className="grid grid-cols-3 gap-1.5" aria-hidden>
        {[0, 1, 2].map((i) => <span key={i} className={`h-1 rounded-full ${i < step ? 'bg-ink' : i === step ? 'bg-coral' : 'bg-line'}`} />)}
      </div>
      <p className="mt-2.5 text-[13px] text-ink-soft">{text}</p>
    </div>
  );
}

const Problem = ({ id, children }: { id?: string; children: ReactNode }) => <p id={id} role="alert" className="text-[13px] text-danger">{children}</p>;
const Title = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <h1 className={`text-[26px] leading-tight font-semibold tracking-tight lg:text-[30px] ${className}`}>{children}</h1>
);

// ---------------------------------------------------------------- step 1, and login: mobile number and code

function Phone({ t, signup, onCodeSent, onSignedIn, onOpen }: {
  t: AuthText; signup: boolean; onCodeSent: (sent: boolean) => void; onSignedIn: () => Promise<boolean>; onOpen: (t: Tenant) => void;
}) {
  const [typed, setTyped] = useState('');
  const [sent, setSentState] = useState<{ phone: string; channel: 'whatsapp' | 'sms' }>();
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState<'send' | 'verify'>();
  const [problem, setProblem] = useState<AuthProblem | undefined>(() => (/[?&]error=/.test(location.hash) ? 'googleFailed' : undefined));
  const phoneRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const setSent = (s: typeof sent) => { setSentState(s); onCodeSent(Boolean(s)); setCode(''); };
  const left = `${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}`;

  const send = async (channel: 'whatsapp' | 'sms') => {
    const phone = indianMobile(typed);
    if (!phone) {
      setProblem('badPhone');
      phoneRef.current?.focus();
      return;
    }
    setBusy('send');
    setProblem(undefined);
    try {
      await sendCode(phone, channel);
      setSent({ phone, channel });
      setWait(RESEND_SECONDS);
      codeRef.current?.focus(); // a resend; the first time, the field focuses itself
    } catch (e) {
      setProblem(problemOf(e));
    } finally {
      setBusy(undefined);
    }
  };

  const verify = async (value: string) => {
    if (!sent || busy || value.length !== 6) return;
    setBusy('verify');
    setProblem(undefined);
    try {
      await verifyCode(sent.phone, value);
      if (!(await onSignedIn())) throw new AuthFailure('noServer');
    } catch (e) {
      const p = problemOf(e);
      if (p === 'wrongCode') setCode('');
      setProblem(p);
      setBusy(undefined);
      codeRef.current?.focus();
    }
  };

  const changeNumber = () => {
    setSent(undefined);
    setWait(0);
    setProblem(undefined);
    setTimeout(() => phoneRef.current?.focus()); // hidden on small screens until the next render
  };

  const error = problem && <Problem id="auth-problem">{t.problems[problem]}</Problem>;
  return (
    <>
      <div className={sent ? 'hidden lg:block' : ''}>
        <Title>{signup ? t.create : t.welcome}</Title>
        <p className="mt-2 text-[15px] text-ink-soft">{signup ? t.createSub : t.welcomeSub}</p>
        <form noValidate onSubmit={(e) => { e.preventDefault(); send('whatsapp'); }} className="mt-6">
          <label htmlFor="phone" className="text-[13.5px] font-semibold">{t.mobile}</label>
          <div className="mt-2 flex min-h-[50px] overflow-hidden rounded-[12px] border border-ink bg-surface focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-coral">
            <span className="num flex items-center gap-1 border-r border-line bg-paper px-3.5 text-[14px] font-semibold whitespace-nowrap"><span aria-hidden>🇮🇳</span>+91</span>
            <input
              ref={phoneRef} id="phone" type="tel" inputMode="tel" autoComplete="tel-national" autoFocus maxLength={18}
              value={typed} onChange={(e) => { setTyped(e.target.value); if (sent) { setSent(undefined); setWait(0); } if (problem) setProblem(undefined); }}
              aria-invalid={problem === 'badPhone'} aria-describedby={problem ? 'auth-problem' : undefined}
              className="num min-w-0 flex-1 bg-transparent px-3.5 text-[16px] outline-none"
            />
          </div>
          {!sent && error && <div className="mt-2.5">{error}</div>}
          <button type="submit" disabled={Boolean(busy) || wait > 0} className={`${cta} mt-6`}>
            <MessageSquare className="size-4" aria-hidden />{busy === 'send' ? t.sending : t.send}
          </button>
        </form>
      </div>

      {sent && (
        <form onSubmit={(e) => { e.preventDefault(); verify(code); }} className="flex flex-1 flex-col lg:mt-6 lg:flex-none lg:rounded-[16px] lg:border lg:border-line lg:bg-surface lg:p-5">
          <Title className="lg:hidden">{t.enterCodeShort}</Title>
          <label htmlFor="code" className="max-lg:sr-only text-[14px] font-semibold">{t.enterCode}</label>
          <p className="num mt-1.5 text-[15px] text-ink-soft lg:mt-1 lg:text-[13px]">
            {sent.channel === 'sms' ? t.sentSms : t.sentWhatsApp} <span className="whitespace-nowrap">{showPhone(sent.phone)}</span>
          </p>
          {/* One real input over six drawn boxes, so paste, autofill and screen readers work. */}
          <div className="group relative mt-5 lg:mt-3.5">
            <input
              ref={codeRef} id="code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={code} readOnly={busy === 'verify'}
              onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setCode(v); if (v) setProblem(undefined); verify(v); }}
              onClick={(e) => e.currentTarget.setSelectionRange(6, 6)}
              aria-invalid={problem === 'wrongCode'} aria-describedby={problem ? 'auth-problem' : undefined}
              className="absolute inset-0 z-10 w-full cursor-text opacity-0"
            />
            <div aria-hidden className="num grid grid-cols-6 gap-2.5">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <span key={i} className={`grid h-[58px] place-items-center rounded-[12px] border bg-surface text-[22px] font-semibold ${
                  code[i] ? 'border-ink' : 'border-line'} ${i === Math.min(code.length, 5) ? 'group-focus-within:border-coral group-focus-within:ring-2 group-focus-within:ring-coral/25' : ''}`}>
                  {code[i]}
                </span>
              ))}
            </div>
          </div>
          {error && <div className="mt-3">{error}</div>}
          <p className="num mt-5 flex flex-wrap gap-x-1.5 text-[14px] text-ink-soft lg:mt-3.5 lg:text-[13px]">
            {wait > 0 ? <span>{t.resendIn} {left} ·</span> : (
              <>{t.noCode} <button type="button" disabled={Boolean(busy)} onClick={() => send('whatsapp')} className={coralLink}>{t.resend}</button> ·</>
            )}
            <button type="button" disabled={Boolean(busy) || wait > 0} onClick={() => send('sms')} className={coralLink}>{t.sms}</button>
          </p>
          {/* Six digits submit by themselves. On large screens the button shows only when that failed and needs a retry. */}
          <div className={`mt-auto pt-8 lg:pt-4 ${code.length === 6 && !busy ? '' : 'lg:hidden'}`}>
            <button type="submit" disabled={Boolean(busy) || code.length !== 6} className={cta}>{busy === 'verify' ? t.checking : signup ? t.continue : t.login}</button>
            <p className="mt-4 text-center text-[14px] text-ink-soft lg:hidden">{t.wrongNumber} <button type="button" onClick={changeNumber} className={strongLink}>{t.change}</button></p>
          </div>
        </form>
      )}

      {testMode && (
        <p className="mt-4 rounded-[12px] bg-marigold-soft px-3.5 py-2.5 text-[13px] text-[#7A5200]">
          {t.testMode} <b className="num">{TEST_CODE}</b>.{' '}
          <button type="button" onClick={() => devLogin().then(onOpen)} className="font-semibold underline underline-offset-2">{t.demo}</button>
        </p>
      )}

      <div className={sent ? 'hidden lg:block' : ''}>
        <div className="my-6 flex items-center gap-3 text-[13px] text-ink-soft"><span className="h-px flex-1 bg-line" />{t.or}<span className="h-px flex-1 bg-line" /></div>
        <a href={GOOGLE_LOGIN} className={plain}><Globe className="size-4" aria-hidden />{t.google}</a>
        <p className="mt-6 text-center text-[14.5px] text-ink-soft">
          {signup ? <>{t.haveAccount} <a href="#/login" className={strongLink}>{t.login}</a></> : <>{t.newHere} <a href="#/signup" className={strongLink}>{t.create}</a></>}
        </p>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- step 2: the business

function Business({ t, me, onCreated }: { t: AuthText; me: Me; onCreated: (tenant: Tenant) => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? '').trim();
    const body: NewBusiness = { name: text('name'), owner_name: text('owner_name'), industry: text('industry'), city: text('city'), languages: text('languages').split(',') };
    setBusy(true);
    setFailed(false);
    try {
      onCreated(await createBusiness(body));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <>
      <Title>{t.about}</Title>
      <p className="mt-2 text-[14.5px] text-ink-soft">{t.aboutSub}</p>
      <p className="num mt-5 flex items-center gap-2.5 rounded-[12px] bg-success-soft px-3.5 py-2.5 text-[13.5px] font-semibold text-[#0F6B49]">
        <Check className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 truncate">{me.phone ? `${t.verified} · ${showPhone(me.phone)}` : `${t.signedInAs} ${me.email}`}</span>
      </p>
      <form onSubmit={submit} className="mt-6 space-y-6">
        {/* \S: a name of only spaces does not pass */}
        <label className={label}>{t.yourName}<input name="owner_name" required pattern=".*\S.*" maxLength={200} autoComplete="name" defaultValue={me.name} className={field} /></label>
        <label className={label}>{t.businessName}<input name="name" required pattern=".*\S.*" maxLength={200} autoComplete="organization" className={field} /></label>
        <fieldset>
          <legend className="text-[13.5px] font-semibold">{t.kind}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {Object.entries(t.kinds).map(([k, name]) => (
              <label key={k} className="relative cursor-pointer">
                <input type="radio" name="industry" value={k} required className="peer absolute inset-0 opacity-0" />
                <span className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13.5px] font-medium peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-coral [&>svg]:hidden peer-checked:[&>svg]:block">
                  <Check className="size-3.5" strokeWidth={2.5} aria-hidden />{name}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid items-end gap-x-3.5 gap-y-6 sm:grid-cols-2">
          <label className={label}>{t.city}<input name="city" required pattern=".*\S.*" maxLength={100} autoComplete="address-level2" className={field} /></label>
          <label className={label}>{t.talkIn}
            <select name="languages" className={field}>
              {LANGUAGE_CHOICES.map((c) => <option key={c.join()} value={c.join()}>{c.map((l) => t.languages[l]).join(' + ')}</option>)}
            </select>
          </label>
        </div>
        {failed && <Problem>{t.saveFailed}</Problem>}
        <button type="submit" disabled={busy} className={cta}>{busy ? t.saving : t.continue}</button>
      </form>
      <p className="mt-5 text-center text-[13px] text-balance text-ink-soft">{t.agree}</p>
      <p className="mt-5 text-center text-[14.5px] text-ink-soft">
        {t.haveAccount} <button type="button" onClick={() => signOut().then(() => { location.hash = '#/login'; location.reload(); })} className={strongLink}>{t.login}</button>
      </p>
    </>
  );
}

// ---------------------------------------------------------------- step 3: connect (optional)

function Connect({ t, onOpen }: { t: AuthText; onOpen: () => void }) {
  const row = 'flex items-center gap-3 rounded-[14px] border border-line bg-surface p-4';
  return (
    <>
      <Title>{t.connect}</Title>
      <p className="mt-2 text-[14.5px] text-ink-soft">{t.connectSub}</p>
      <div className="mt-6 space-y-3">
        <div className={row}>
          <Globe className="size-5 shrink-0" aria-hidden />
          <div className="flex-1"><p className="font-semibold">{t.connectGoogle[0]}</p><p className="text-[13px] text-ink-soft">{t.connectGoogle[1]}</p></div>
          <a href="#/google?connect=1" onClick={onOpen} className="inline-flex min-h-10 items-center rounded-[10px] bg-ink px-4 text-[13.5px] font-semibold text-white hover:bg-ink/90">{t.open}</a>
        </div>
        <div className={`${row} text-ink-soft`}>
          <MessageSquare className="size-5 shrink-0" aria-hidden />
          <div><p className="font-semibold">{t.connectWhatsApp[0]}</p><p className="text-[13px]">{t.connectWhatsApp[1]}</p></div>
        </div>
      </div>
      <a href="#/dashboard" onClick={onOpen} className={`${cta} mt-6`}>{t.skip}</a>
    </>
  );
}
