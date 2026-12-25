// Own domain for the website. Saved on the landing page; connecting it (DNS records, certificate) is to verify, so it stays "waiting".
import { useState } from 'react';
import { api } from '../../api';
import { ErrorNote, Field, Loading, PageHeader, btn, inputCls } from '../../ui';
import { useHome } from './site';

export default function WebsiteDomain() {
  const home = useHome();
  const p = home.page;
  const [name, setName] = useState<string>();
  const [error, setError] = useState<string>();
  const value = name ?? p?.content.domain?.name ?? '';
  const save = (domain: { name: string } | null) => p && api(`/sites/pages/${p.id}`, { method: 'PATCH', body: { content: { ...p.content, domain } } })
    .then(() => { setError(undefined); setName(undefined); home.reload(); }, (e: Error) => setError(e.message));
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing · Website" title="Domain" sub="Put your website on your own address, like yourshop.in. Your email keeps working as it is.">
        <a href="#/website" className={btn.ghost}>Back to Website</a>
      </PageHeader>
      {(error ?? home.error) && <ErrorNote message={(error ?? home.error)!} />}
      {!home.data && !home.error && <Loading />}
      {home.data && !p && <p className="px-8 text-[13.5px]">Make your website first. <a href="#/website-create" className="underline">Create it</a></p>}
      {p && (
        <div className="flex max-w-2xl flex-col gap-4 px-6 lg:px-8">
          <section className="flex flex-col gap-3 rounded-[14px] border border-line bg-surface p-5">
            <Field label="Your domain">
              <input value={value} onChange={(e) => setName(e.target.value)} placeholder="yourshop.in" className={inputCls} />
            </Field>
            <p className="text-[12.5px] text-ink-soft">Bought from GoDaddy, Hostinger or others. Type it without www.</p>
            <div className="flex gap-2">
              <button type="button" className={btn.dark} disabled={!value.trim() || value === p.content.domain?.name} onClick={() => save({ name: value })}>Save domain</button>
              {p.content.domain && <button type="button" className={btn.danger} onClick={() => save(null)}>Remove</button>}
            </div>
          </section>
          {p.content.domain && (
            <section aria-label="Status" className="flex flex-col gap-1.5 rounded-[14px] border border-line bg-surface p-5">
              <p className="text-[15px] font-semibold">{p.content.domain.name} · waiting to connect</p>
              <p className="text-[13px] text-ink-soft">
                Saved. Connecting a domain is not built yet: we will show the two records to add at your domain seller here, and check them for you.
                Until then your site stays on its RaaS page ({p.slug}).
              </p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
