import { X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { api, useApi } from './api';
import { initials } from './format';

export function RaasMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M7 4.5L16.5 12L7 19.5" stroke="#F05232" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Avatar({ name, size = 36, dark = false }: { name: string; size?: number; dark?: boolean }) {
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, size * 0.36),
        background: dark ? '#262626' : `hsl(${hue} 45% 92%)`,
        color: dark ? '#FFFFFF' : `hsl(${hue} 40% 26%)`,
      }}
    >
      {initials(name)}
    </span>
  );
}

export function PageHeader({
  title,
  sub,
  breadcrumb,
  children,
}: {
  title: string;
  sub?: ReactNode;
  breadcrumb?: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 px-6 pt-6 pb-5 lg:px-8">
      <div>
        {breadcrumb && <p className="mb-1 text-xs font-medium text-ink-soft">{breadcrumb}</p>}
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-ink">{title}</h1>
        {sub && <p className="mt-1 text-[13px] text-ink-soft">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
    </header>
  );
}

/** Top of a channel screen: what is not sent yet. `connect`: no account of this channel yet, so link to Integrations. */
export function DemoStrip({ children, connect }: { children: ReactNode; connect?: boolean }) {
  return (
    <p role="note" className="mx-6 mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] border border-line bg-paper px-4 py-2.5 text-[13px] text-ink-soft lg:mx-8">
      <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">Demo</span>
      <span className="min-w-0 flex-1">{children}</span>
      {connect && <a href="#/settings" className="font-medium text-ink underline">Connect in Integrations</a>}
    </p>
  );
}

/** A figure tile: label, big number, small line under it. */
export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="panel p-5">
      <p className="text-xs font-medium text-ink-soft">{label}</p>
      <p className="num mt-2 text-[30px] leading-none font-semibold tracking-tight text-ink">{value}</p>
      {sub && <p className="mt-2.5 text-xs text-ink-soft">{sub}</p>}
    </div>
  );
}

export function ToggleSwitch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? 'bg-ink' : 'bg-line'
      }`}
    >
      <span
        className={`inline-block size-4.5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export type Lang = 'English' | 'हिंदी' | 'ગુજરાતી';

export function LangToggle({ value, onChange, dark = false }: { value: Lang; onChange: (v: Lang) => void; dark?: boolean }) {
  const langs: Lang[] = ['English', 'हिंदी', 'ગુજરાતી'];
  return (
    <div className={`inline-flex items-center rounded-[10px] border p-0.5 text-xs font-medium ${dark ? 'border-white/20' : 'border-line bg-surface'}`}>
      {langs.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={value === l}
          onClick={() => onChange(l)}
          className={`rounded-[8px] px-3 py-1.5 transition-colors ${
            value === l ? (dark ? 'bg-white text-ink' : 'bg-ink text-white') : dark ? 'text-white/75 hover:text-white' : 'text-ink-soft hover:text-ink'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

const LANG_CODE: Record<Lang, string> = { English: 'en', 'हिंदी': 'hi', 'ગુજરાતી': 'gu' };
/** The language the business's agents use with customers: the first of tenant.languages. Saved for the whole business. */
export function CustomerLang() {
  const t = useApi<{ languages: string[] }>('/tenant');
  const [error, setError] = useState<string>();
  const code = t.data?.languages?.[0] ?? 'en';
  const value = (Object.keys(LANG_CODE) as Lang[]).find((l) => LANG_CODE[l] === code) ?? 'English';
  const set = (l: Lang) => api('/tenant', { method: 'PATCH', body: { languages: [LANG_CODE[l], ...(t.data?.languages ?? []).filter((x) => x !== LANG_CODE[l])] } })
    .then(() => { setError(undefined); t.reload(); }, (e: Error) => setError(e.message));
  return (
    <span className="inline-flex items-center gap-2" title="The language your agents reply to customers in">
      <span className="text-xs text-ink-soft">Customers hear</span>
      <LangToggle value={value} onChange={set} />
      {error && <span role="alert" className="text-xs text-danger">Not saved</span>}
    </span>
  );
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-[10px] border border-line bg-surface p-0.5 text-xs font-medium">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          aria-pressed={value === opt}
          onClick={() => onChange(opt)}
          className={`rounded-[8px] px-3 py-1.5 transition-colors ${
            value === opt ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export const Loading = () => (
  <div className="space-y-3 p-6" aria-busy="true" aria-label="Loading">
    {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-[10px] bg-line/60" />)}
  </div>
);

export const ErrorNote = ({ message }: { message: string }) => (
  <p role="alert" className="mx-6 mb-4 rounded-[10px] border border-danger/25 bg-danger-soft p-3 text-xs text-danger lg:mx-8">{message}</p>
);

export const Empty = ({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) => (
  <div className="flex flex-col items-center justify-center gap-2 p-10 text-center">
    {icon && <span className="mb-1 grid size-11 place-items-center rounded-full bg-coral-soft text-coral">{icon}</span>}
    <p className="font-medium text-ink">{title}</p>
    {children && <p className="max-w-xs text-ink-soft">{children}</p>}
  </div>
);

export const STAGES = ['new', 'contacted', 'qualified', 'won', 'lost'] as const;
export const STAGE_LABEL: Record<string, string> = { new: 'New', contacted: 'Contacted', qualified: 'Qualified', won: 'Won', lost: 'Lost' };
/** Marketing channel keys (channel accounts, lead sources) -> words. */
export const CHANNEL_LABEL: Record<string, string> = {
  whatsapp: 'WhatsApp', website: 'Website forms', google_ads: 'Google ads', google_business: 'Google profile',
  instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', email: 'Email', sms: 'SMS', voice: 'AI calls',
  manual: 'Added by hand',
};
export const stageColor = (s: string) => `var(--stage-${s})`;

export function StagePill({ stage }: { stage: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{
        background: `color-mix(in oklab, ${stageColor(stage)} 14%, white)`,
        color: `color-mix(in oklab, ${stageColor(stage)} 72%, var(--ink))`,
      }}
    >
      <span className="size-1.5 rounded-full" style={{ background: stageColor(stage) }} />
      {STAGE_LABEL[stage] ?? stage}
    </span>
  );
}

export const ResultBadge = ({ label = 'Result' }: { label?: string }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-marigold-soft px-2 py-0.5 text-xs font-medium text-[#7A5200]">
    <svg viewBox="0 0 12 12" className="size-3" aria-hidden><path d="M6 1l1.5 3.1 3.4.5-2.5 2.4.6 3.4L6 8.8 3 10.4l.6-3.4L1.1 4.6l3.4-.5z" fill="var(--marigold)" /></svg>
    {label}
  </span>
);

/** Native modal dialog: focus trap, Esc and backdrop close come from the browser. Mount it to open it. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal?.(); }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(560px,calc(100vw-32px))] rounded-[16px] border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/30"
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="text-[17px] font-semibold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-ink-soft hover:bg-paper"><X className="size-4" /></button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
    </dialog>
  );
}

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink">{label}{children}</label>
);

export const inputCls = 'w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13.5px] font-normal text-ink';
/** inputCls for a field as wide as its content (times, dates, short selects). `${inputCls} w-auto` does not work: w-full wins. */
export const inputAutoCls = inputCls.replace('w-full ', '');
export const btn = {
  primary: 'inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] bg-coral px-4 text-[13.5px] font-semibold text-white hover:bg-coral/90 disabled:opacity-50',
  dark: 'inline-flex min-h-9 items-center justify-center gap-2 rounded-[10px] bg-ink px-3.5 text-[13px] font-medium text-white hover:bg-ink/90 disabled:opacity-50',
  ghost: 'inline-flex min-h-9 items-center justify-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-medium text-ink hover:bg-paper disabled:opacity-50',
  danger: 'inline-flex min-h-9 items-center justify-center gap-2 rounded-[10px] border border-danger/30 bg-surface px-3.5 text-[13px] font-medium text-danger hover:bg-danger-soft disabled:opacity-50',
};
