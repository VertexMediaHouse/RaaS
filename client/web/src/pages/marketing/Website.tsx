// Website overview: the landing page from /api/sites, its enquiries, and links to edit, forms and domain.
import { type MarketingSummary, useApi, useList } from '../../api';
import { ago } from '../../format';
import { CustomerLang, ErrorNote, Loading, PageHeader, btn } from '../../ui';
import { type Submission, need } from './WebsiteForms';
import { SitePreview, address, useHome } from './site';

export default function Website() {
  const n = useApi<MarketingSummary>('/marketing/summary').data?.website.enquiries;
  const subs = useList<Submission>('/sites/submissions?limit=8');
  const home = useHome();
  const p = home.page;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing" title="Website" sub="Your own website. Every enquiry on it goes straight to Sales.">
        <CustomerLang />
        <a href="#/website-forms" className={btn.ghost}>Forms</a>
        <a href="#/website-domain" className={btn.ghost}>Domain</a>
        {p && <a href="#/website-edit" className={btn.primary}>Edit website</a>}
      </PageHeader>
      {home.error && <ErrorNote message={home.error} />}
      {home.loading && !home.data && <Loading />}
      <div className="flex flex-col gap-5 px-6 lg:px-8">
        <section aria-label="This month" className="rounded-[18px] bg-ink px-8 py-7 text-white">
          <p className="text-[13px] text-white/70">This month</p>
          <p className="mt-2 text-[28px] leading-tight font-semibold">
            Your website brought <span className="text-coral">{n ?? '—'} enquiries</span>. All of them are already in Sales.
          </p>
        </section>
        {home.data && !p && (
          <section className="flex flex-col items-start gap-3 rounded-[14px] border border-line bg-surface p-6">
            <h2 className="text-[18px] font-semibold">No website yet</h2>
            <p className="text-[13.5px] text-ink-soft">Make one in a minute from your business details. You check it before it goes live.</p>
            <a href="#/website-create" className={btn.primary}>Create my website</a>
          </section>
        )}
        {p && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <section aria-label="Your website" className="flex flex-col gap-3.5 rounded-[18px] border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-2.5">
                  <span className="text-[18px] font-semibold">{address(p)}</span>
                  <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${p.published ? 'bg-success-soft text-success' : 'bg-paper text-ink-soft'}`}>{p.published ? 'Live' : 'Not live'}</span>
                </span>
                <a href="#/website-edit" className={btn.dark}>Edit website</a>
              </div>
              <div className="max-h-[360px] overflow-hidden"><SitePreview title={p.title} content={p.content} /></div>
              <p className="text-[13px] text-ink-soft">Last change {ago(p.updated_at)}{p.content.domain ? ` · ${p.content.domain.name}: waiting to connect` : ''}</p>
            </section>
            <section aria-labelledby="website-enq" className="overflow-x-auto rounded-[14px] border border-line bg-surface">
              <div className="flex items-center justify-between px-5 pt-4 pb-2">
                <h2 id="website-enq" className="text-[17px] font-semibold">Enquiries from your website</h2>
                <a href="#/leads" className="text-[13px] font-semibold">All leads →</a>
              </div>
              <table className="t">
                <thead><tr><th scope="col">Who</th><th scope="col">Asked about</th></tr></thead>
                <tbody>
                  {subs.data?.map((s) => (
                    <tr key={s.id}>
                      <th scope="row"><span className="font-semibold">{s.contact_name ?? 'Unknown'}</span><span className="block text-[12.5px] font-normal text-ink-soft">{ago(s.submitted_at)}</span></th>
                      <td>{need(s.data)}</td>
                    </tr>
                  ))}
                  {subs.data?.length === 0 && <tr><td colSpan={2} className="text-ink-soft">No enquiries yet.</td></tr>}
                </tbody>
              </table>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
