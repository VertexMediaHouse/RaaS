// Make the website: a landing page with starter sections and an enquiry form that files leads in Sales. Not live until you say.
import { useState } from 'react';
import { type SitePage, defaultContent } from './site';
import { api, currentTenant } from '../../api';
import { ErrorNote, Field, PageHeader, btn, inputCls } from '../../ui';

const toSlug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const STARTER_FORM = [
  { key: 'name', label: 'Name', type: 'text', required: true, maps_to: 'contact.name' },
  { key: 'phone', label: 'Phone (WhatsApp)', type: 'phone', required: true, maps_to: 'contact.phone' },
  { key: 'need', label: 'What do you need?', type: 'text', required: false, maps_to: 'deal.title' },
];

export default function WebsiteCreate() {
  const [name, setName] = useState(currentTenant()?.name ?? '');
  const [slug, setSlug] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const s = slug ?? toSlug(name);
  const make = async () => {
    setBusy(true);
    try {
      const page = await api<SitePage>('/sites/pages', { method: 'POST', body: { slug: s, kind: 'landing', title: name, content: defaultContent(name), published: false } });
      await api('/sites/forms', { method: 'POST', body: { page: page.id, fields: STARTER_FORM, consent_text: 'You may contact me about my enquiry.' } });
      location.hash = '#/website-edit';
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing · Website" title="Create your website" sub="A home page with your details and an enquiry form connected to Sales. You check it before it goes live.">
        <a href="#/website" className={btn.ghost}>Back to Website</a>
      </PageHeader>
      {error && <ErrorNote message={error} />}
      <section className="mx-6 flex max-w-xl flex-col gap-3.5 rounded-[14px] border border-line bg-surface p-5 lg:mx-8">
        <Field label="Business name"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} className={inputCls} /></Field>
        <Field label="Page name (letters, digits and -)">
          <input value={s} onChange={(e) => setSlug(toSlug(e.target.value))} maxLength={80} className={inputCls} />
        </Field>
        <p className="text-[12.5px] text-ink-soft">You get: a home page with About, What we offer, reviews and an enquiry form. Add your own domain later.</p>
        <button type="button" className={`${btn.primary} self-start`} disabled={busy || !name.trim() || s.length < 3} onClick={make}>{busy ? 'Making it…' : 'Build my website'}</button>
      </section>
    </div>
  );
}
