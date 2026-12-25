// Edit the website: words, sections (show, hide, move, add, remove) and going live. Saves to the landing page's content.
import { useState } from 'react';
import { api } from '../../api';
import { ErrorNote, Field, Loading, PageHeader, ToggleSwitch, btn, inputCls } from '../../ui';
import { type Section, type SiteContent, SitePreview, useHome } from './site';

export default function WebsiteEdit() {
  const home = useHome();
  const p = home.page;
  // Unsaved changes only; null = show what is saved. No copy of the page in state, so a reload can't clobber an edit.
  const [draft, setDraft] = useState<{ title: string; content: SiteContent } | null>(null);
  const [phone, setPhone] = useState(false);
  const [note, setNote] = useState<string>();
  const [error, setError] = useState<string>();
  if (!p) return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing · Website" title="Edit website" />
      {home.error ? <ErrorNote message={home.error} /> : home.data ? <p className="px-8 text-[13.5px]">No website yet. <a href="#/website-create" className="underline">Create one</a></p> : <Loading />}
    </div>
  );
  const { title, content: c } = draft ?? { title: p.title, content: p.content };
  const dirty = draft !== null;
  const sections = c.sections ?? [];
  const change = (d: { title: string; content: SiteContent }) => { setDraft(d); setNote(undefined); };
  const edit = (next: Partial<SiteContent>) => change({ title, content: { ...c, ...next } });
  const setSection = (i: number, s: Partial<Section>) => edit({ sections: sections.map((x, j) => (j === i ? { ...x, ...s } : x)) });
  const move = (i: number, by: number) => { const n = [...sections]; [n[i], n[i + by]] = [n[i + by], n[i]]; edit({ sections: n }); };
  const save = (extra: { published?: boolean } = {}) => api(`/sites/pages/${p.id}`, { method: 'PATCH', body: { title, content: c, ...extra } })
    .then(async () => { await home.reload(); setDraft(null); setError(undefined); setNote(extra.published === undefined ? 'Saved.' : extra.published ? 'Your website is live.' : 'Taken offline.'); },
      (e: Error) => setError(e.message));
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing · Website" title="Edit website" sub={p.published ? 'Live: visitors see a change as soon as you save.' : 'Not live yet. Save as often as you like, then make it live.'}>
        <a href="#/website" className={btn.ghost}>Back to Website</a>
        <button type="button" className={btn.ghost} disabled={!dirty} onClick={() => save()}>Save</button>
        <button type="button" className={btn.primary} onClick={() => save({ published: !p.published })}>{p.published ? 'Take offline' : 'Make live'}</button>
      </PageHeader>
      {error && <ErrorNote message={error} />}
      {note && <p role="status" className="mx-6 mb-3 text-[13px] text-success lg:mx-8">{note}</p>}
      <div className="grid items-start gap-4 px-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:px-8">
        <aside className="flex flex-col gap-3.5 rounded-[16px] border border-line bg-surface p-5">
          <Field label="Business name on the site"><input value={title} onChange={(e) => change({ title: e.target.value, content: c })} maxLength={200} className={inputCls} /></Field>
          <Field label="Big line at the top"><input value={c.headline ?? ''} onChange={(e) => edit({ headline: e.target.value })} maxLength={300} className={inputCls} /></Field>
          <Field label="Line under it"><input value={c.tagline ?? ''} onChange={(e) => edit({ tagline: e.target.value })} maxLength={300} className={inputCls} /></Field>
          <Field label="Offer banner (leave empty for none)"><input value={c.offer ?? ''} onChange={(e) => edit({ offer: e.target.value })} maxLength={300} placeholder="10% off till 31 Dec" className={inputCls} /></Field>
          <h2 className="border-t border-line pt-3 text-[13px] font-semibold text-ink-soft">SECTIONS · SWITCH OFF TO HIDE</h2>
          {sections.map((s, i) => (
            <div key={s.id} className="flex flex-col gap-2 rounded-[12px] border border-line p-3">
              <div className="flex items-center gap-2">
                <input aria-label={`Section ${i + 1} title`} value={s.title} onChange={(e) => setSection(i, { title: e.target.value })} maxLength={120} className={`${inputCls} font-medium`} />
                <ToggleSwitch checked={s.on} onChange={(on) => setSection(i, { on })} label={`Show ${s.title}`} />
              </div>
              <textarea aria-label={`${s.title} text`} value={s.body} onChange={(e) => setSection(i, { body: e.target.value })} rows={3} maxLength={2000} className={inputCls} />
              <div className="flex gap-3 text-[12px]">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="underline disabled:opacity-40" aria-label={`Move ${s.title} up`}>Up</button>
                <button type="button" disabled={i === sections.length - 1} onClick={() => move(i, 1)} className="underline disabled:opacity-40" aria-label={`Move ${s.title} down`}>Down</button>
                <button type="button" onClick={() => edit({ sections: sections.filter((_, j) => j !== i) })} className="text-danger underline" aria-label={`Remove ${s.title}`}>Remove</button>
              </div>
            </div>
          ))}
          <button type="button" className={btn.ghost} disabled={sections.length >= 30}
            onClick={() => edit({ sections: [...sections, { id: `s${Date.now()}`, title: 'New section', body: '', on: true }] })}>Add a section</button>
        </aside>
        <div className="flex min-w-0 flex-col gap-2.5">
          <div role="group" aria-label="Preview size" className="inline-flex self-start rounded-[10px] border border-line bg-surface p-0.5 text-xs font-medium">
            {[['Computer', false], ['Phone', true]].map(([label, v]) => (
              <button key={String(label)} type="button" aria-pressed={phone === v} onClick={() => setPhone(v as boolean)} className={`rounded-[8px] px-3 py-1.5 ${phone === v ? 'bg-ink text-white' : 'text-ink-soft'}`}>{label}</button>
            ))}
          </div>
          <SitePreview title={title} content={c} phone={phone} />
        </div>
      </div>
    </div>
  );
}
