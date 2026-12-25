// Edit the Business Profile from RaaS: phone, website, description, hours, holiday hours, services, booking link; plus
// photos; what Google says about it. Saving changes the public profile on Google Search and Maps (server: marketing/google_profile.py).
import { useState } from 'react';
import { api, useApi } from '../api';
import { ErrorNote, Field, Modal, btn, inputCls } from '../ui';

type Hours = { day: string; open: string; close: string };
type Special = { date: string; closed: boolean; open: string; close: string };
type Service = { name: string; price_paise: number | null };
type Fields = { phone: string; website: string; description: string; hours: Hours[]; special_hours: Special[]; services: Service[]; booking_link: string };
type Profile = Fields & {
  pending_edits: boolean; can_edit_services: boolean; errors: string[];
  verification: { state: string; text: string };
  google_updates: { fields: (keyof Fields)[]; google: Partial<Fields> } | null;
};

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const NAMES: Record<string, string> = { phone: 'phone', website: 'website', description: 'description', hours: 'opening hours',
  special_hours: 'holiday hours', services: 'services' };
const day = (d: string) => d.slice(0, 1) + d.slice(1, 3).toLowerCase();
const KEYS: (keyof Fields)[] = ['phone', 'website', 'description', 'hours', 'special_hours', 'services', 'booking_link'];
const ASK = 'This changes your public profile on Google Search and Maps. Google may check it first. Go ahead?';

function Editor({ p, onSaved }: { p: Profile; onSaved: (p: Profile) => void }) {
  const [f, setF] = useState<Fields>(() => Object.fromEntries(KEYS.map((k) => [k, p[k]])) as Fields);
  const [error, setError] = useState<string>();
  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => setF({ ...f, [k]: v });
  const changed = KEYS.filter((k) => JSON.stringify(f[k]) !== JSON.stringify(p[k]));
  const send = (body: Partial<Fields>) =>
    confirm(ASK) && api<Profile>('/marketing/google/profile', { method: 'PATCH', body }).then(onSaved, (e: Error) => setError(e.message));
  const row = <T,>(list: T[], i: number, v: Partial<T>) => list.map((x, j) => (j === i ? { ...x, ...v } : x));
  const u = p.google_updates;
  return (
    <div className="flex flex-col gap-4">
      {p.verification.text && (
        <p role="status" className={`rounded-[10px] px-3 py-2 text-[13px] ${p.verification.state === 'verified' ? 'bg-success-soft' : 'bg-danger-soft text-danger'}`}>{p.verification.text}</p>
      )}
      {p.pending_edits && <p className="text-[12.5px] text-ink-soft">Google is still checking an earlier edit.</p>}
      {u && u.fields.length > 0 && (
        <div className="rounded-[10px] border border-line p-3 text-[13px]">
          <p>Google changed your {u.fields.map((k) => NAMES[k]).join(', ')}.
            {u.fields.filter((k) => typeof u.google[k] === 'string').map((k) => ` Google shows ${NAMES[k]}: "${u.google[k]}".`).join('')}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" className={btn.ghost} onClick={() => send(u.google)}>Keep Google's</button>
            <button type="button" className={btn.ghost} onClick={() => send(Object.fromEntries(u.fields.map((k) => [k, p[k]])))}>Put mine back</button>
          </div>
        </div>
      )}
      {[...p.errors, ...(error ? [error] : [])].map((e) => <ErrorNote key={e} message={e} />)}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Phone (with +91)"><input value={f.phone} onChange={(e) => set('phone', e.target.value)} className={inputCls} /></Field>
        <Field label="Website"><input type="url" value={f.website} onChange={(e) => set('website', e.target.value)} className={inputCls} /></Field>
      </div>
      <Field label="Description"><textarea rows={3} value={f.description} onChange={(e) => set('description', e.target.value)} className={inputCls} /></Field>
      <Field label="Booking link (the Book button on Google)"><input type="url" value={f.booking_link} onChange={(e) => set('booking_link', e.target.value)} placeholder="https://yourclinic.in/book" className={inputCls} /></Field>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-[13px] font-medium">Opening hours</legend>
        {f.hours.map((h, i) => (
          <div key={i} className="flex items-center gap-2">
            <select aria-label={`Day ${i + 1}`} value={h.day} onChange={(e) => set('hours', row(f.hours, i, { day: e.target.value }))} className={`${inputCls} w-auto`}>
              {DAYS.map((d) => <option key={d} value={d}>{day(d)}</option>)}
            </select>
            <input aria-label={`Opens ${i + 1}`} type="time" value={h.open} onChange={(e) => set('hours', row(f.hours, i, { open: e.target.value }))} className={`${inputCls} w-auto`} />
            to
            <input aria-label={`Closes ${i + 1}`} type="time" value={h.close} onChange={(e) => set('hours', row(f.hours, i, { close: e.target.value }))} className={`${inputCls} w-auto`} />
            <button type="button" aria-label={`Remove hours ${i + 1}`} className={btn.ghost} onClick={() => set('hours', f.hours.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
        <button type="button" className={`${btn.ghost} self-start`} onClick={() => set('hours', [...f.hours, { day: 'MONDAY', open: '09:00', close: '18:00' }])}>Add hours</button>
      </fieldset>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-[13px] font-medium">Holiday hours</legend>
        {f.special_hours.map((h, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <input aria-label={`Holiday ${i + 1}`} type="date" value={h.date} onChange={(e) => set('special_hours', row(f.special_hours, i, { date: e.target.value }))} className={`${inputCls} w-auto`} />
            <label className="flex items-center gap-1 text-[13px]"><input type="checkbox" checked={h.closed} onChange={(e) => set('special_hours', row(f.special_hours, i, { closed: e.target.checked }))} /> Closed</label>
            {!h.closed && (
              <>
                <input aria-label={`Holiday opens ${i + 1}`} type="time" value={h.open} onChange={(e) => set('special_hours', row(f.special_hours, i, { open: e.target.value }))} className={`${inputCls} w-auto`} />
                <input aria-label={`Holiday closes ${i + 1}`} type="time" value={h.close} onChange={(e) => set('special_hours', row(f.special_hours, i, { close: e.target.value }))} className={`${inputCls} w-auto`} />
              </>
            )}
            <button type="button" aria-label={`Remove holiday ${i + 1}`} className={btn.ghost} onClick={() => set('special_hours', f.special_hours.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
        <button type="button" className={`${btn.ghost} self-start`} onClick={() => set('special_hours', [...f.special_hours, { date: '', closed: true, open: '', close: '' }])}>Add a holiday</button>
      </fieldset>

      {p.can_edit_services && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-[13px] font-medium">Services and prices</legend>
          {f.services.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <input aria-label={`Service ${i + 1}`} value={s.name} onChange={(e) => set('services', row(f.services, i, { name: e.target.value }))} className={inputCls} />
              <input aria-label={`Price ${i + 1} (₹)`} type="number" min={0} value={s.price_paise == null ? '' : s.price_paise / 100}
                onChange={(e) => set('services', row(f.services, i, { price_paise: e.target.value === '' ? null : Math.round(Number(e.target.value) * 100) }))}
                placeholder="₹" className={`${inputCls} w-28`} />
              <button type="button" aria-label={`Remove service ${i + 1}`} className={btn.ghost} onClick={() => set('services', f.services.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
          <button type="button" className={`${btn.ghost} self-start`} onClick={() => set('services', [...f.services, { name: '', price_paise: null }])}>Add a service</button>
        </fieldset>
      )}

      <div className="flex justify-end">
        <button type="button" className={btn.dark} disabled={!changed.length} onClick={() => send(Object.fromEntries(changed.map((k) => [k, f[k]])))}>
          Save to Google
        </button>
      </div>
    </div>
  );
}

type Photo = { name: string; url: string; thumb: string; category: string; at: string };
const KINDS: Record<string, string> = { ADDITIONAL: 'Other', COVER: 'Cover', PROFILE: 'Profile (logo)', EXTERIOR: 'Outside', INTERIOR: 'Inside',
  PRODUCT: 'Products', AT_WORK: 'At work', FOOD_AND_DRINK: 'Food and drink', MENU: 'Menu', TEAMS: 'Team' };
const PHOTO_ASK = 'This puts the photo on your public profile on Google Search and Maps. Go ahead?';

/** Photos on the profile. Google copies a new one from a public link (RaaS keeps no photo files yet). */
function Photos() {
  const got = useApi<{ photos: Photo[] }>('/marketing/google/photos');
  const [list, setList] = useState<Photo[]>();
  const [url, setUrl] = useState('');
  const [kind, setKind] = useState('ADDITIONAL');
  const [error, setError] = useState<string>();
  const photos = list ?? got.data?.photos;
  const call = (path: string, init: { method: string; body?: object }) =>
    api<{ photos: Photo[] }>(path, init).then((r) => { setList(r.photos); setError(undefined); return true; }, (e: Error) => { setError(e.message); return false; });
  const add = () => confirm(PHOTO_ASK) && call('/marketing/google/photos', { method: 'POST', body: { url, category: kind } }).then((ok) => ok && setUrl(''));
  const remove = (p: Photo) => confirm('Remove this photo from your Google profile?') &&
    call(`/marketing/google/photos?name=${encodeURIComponent(p.name)}`, { method: 'DELETE' });
  return (
    <fieldset className="mt-6 flex flex-col gap-2 border-t border-line pt-4">
      <legend className="mb-1 text-[13px] font-medium">Photos</legend>
      {[got.error, error].filter(Boolean).map((e) => <ErrorNote key={e} message={e!} />)}
      {photos?.length === 0 && <p className="text-[12.5px] text-ink-soft">No photos on Google yet.</p>}
      {!!photos?.length && (
        <ul className="grid grid-cols-3 gap-2">
          {photos.map((p, i) => (
            <li key={p.name} className="relative">
              <img src={p.thumb || p.url} alt={`${KINDS[p.category] ?? 'Other'} photo ${i + 1}`} className="aspect-square w-full rounded-[8px] object-cover" />
              <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => remove(p)}
                className="absolute top-1 right-1 rounded-full bg-surface/90 px-2 text-[13px] text-ink">×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <input aria-label="Photo link" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… public link to the photo"
          className={`${inputCls} min-w-0 flex-1`} />
        <select aria-label="The photo shows" value={kind} onChange={(e) => setKind(e.target.value)} className={`${inputCls} w-auto`}>
          {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button type="button" className={btn.dark} disabled={!url.trim()} onClick={add}>Add photo</button>
      </div>
      <p className="text-[12px] text-ink-soft">Google copies the photo from the link, so the link must open without a login.</p>
    </fieldset>
  );
}

export default function GoogleProfile({ onClose }: { onClose: () => void }) {
  const got = useApi<Profile>('/marketing/google/profile');
  const [saved, setSaved] = useState<Profile>();
  const p = saved ?? got.data;
  return (
    <Modal title="Edit your Google profile" onClose={onClose}>
      {got.error && <ErrorNote message={got.error} />}
      {!p && !got.error && <p className="text-[13px] text-ink-soft">Asking Google…</p>}
      {p && <Editor key={JSON.stringify(p)} p={p} onSaved={setSaved} />}
      {p && <Photos />}
    </Modal>
  );
}
