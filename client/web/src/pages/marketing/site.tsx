// The business's website = its landing page in /api/sites/pages. Content shape is checked by sites.services.check_content.
import { currentTenant, useList } from '../../api';

export type Section = { id: string; title: string; body: string; on: boolean };
export type SiteContent = { headline?: string; tagline?: string; offer?: string; sections?: Section[]; domain?: { name: string; status: string } };
export type SitePage = { id: string; slug: string; kind: string; title: string; content: SiteContent; published: boolean; updated_at: string };

export const defaultContent = (name: string): SiteContent => ({
  headline: name, tagline: 'Message us on WhatsApp or send an enquiry. We reply the same day.',
  sections: [
    { id: 'about', title: 'About us', body: '', on: true },
    { id: 'services', title: 'What we offer', body: '', on: true },
    { id: 'reviews', title: 'What customers say', body: 'Your latest Google reviews show here.', on: true },
    { id: 'contact', title: 'Send an enquiry', body: 'Your enquiry form shows here. Every form goes to Sales.', on: true },
  ],
});

/** The first landing page is the website. */
export function useHome() {
  const list = useList<SitePage>('/sites/pages?kind=landing&limit=1');
  return { ...list, page: list.data?.[0] };
}

export const address = (p: SitePage) => p.content.domain?.name ?? `Page ${p.slug}`;

/** What visitors see, drawn from the same content the editor saves. */
export function SitePreview({ title, content, phone = false }: { title: string; content: SiteContent; phone?: boolean }) {
  const name = title || currentTenant()?.name || 'Your business';
  return (
    <div className={`mx-auto overflow-hidden rounded-[14px] border border-line bg-white text-ink ${phone ? 'max-w-[360px]' : ''}`}>
      <div className="flex items-center justify-between border-b border-line px-5 py-3 text-[15px] font-bold">{name}</div>
      {content.offer && <p className="bg-coral-soft px-5 py-2 text-[12.5px] font-semibold text-ink">{content.offer}</p>}
      <div className="flex flex-col gap-2 bg-paper px-5 py-7">
        <p className="text-[24px] leading-tight font-semibold">{content.headline || name}</p>
        {content.tagline && <p className="text-[13px] text-ink-soft">{content.tagline}</p>}
        <span className="mt-1 flex gap-2 text-[12.5px] font-semibold">
          <span className="rounded-lg bg-ink px-3.5 py-2 text-white">WhatsApp us</span>
          <span className="rounded-lg border border-line px-3.5 py-2">Send enquiry</span>
        </span>
      </div>
      {(content.sections ?? []).filter((s) => s.on).map((s) => (
        <section key={s.id} className="flex flex-col gap-1 border-t border-line px-5 py-5">
          <h3 className="text-[16px] font-semibold">{s.title}</h3>
          {s.body && <p className="text-[13px] whitespace-pre-line text-ink-soft">{s.body}</p>}
        </section>
      ))}
    </div>
  );
}
