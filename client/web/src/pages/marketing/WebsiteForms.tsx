// From docs/designs (scripts/design2tsx.py), wired to /api/marketing and /api/sites by hand. Not regenerated.
import { useState } from 'react';
import { type MarketingSummary, api, useApi, useList } from '../../api';
import { when } from '../../format';
import { ErrorNote, btn, inputCls } from '../../ui';

type FormField = { key: string; label: string; type: string; required?: boolean; options?: string[]; maps_to: string };
type SiteForm = { id: string; page: string; fields: FormField[] };
const TYPES: Record<string, string> = { text: 'Short answer', textarea: 'Long answer', phone: 'Phone', email: 'Email', number: 'Number', date: 'Date', select: 'Pick one', checkbox: 'Tick box' };
// A key the server accepts: [a-z][a-z0-9_]{0,39}, unique in the form.
const keyFor = (label: string, taken: string[]) => {
  const base = (label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^[^a-z]+|_+$/g, '') || 'field').slice(0, 34);
  let k = base;
  for (let i = 2; taken.includes(k); i++) k = `${base}_${i}`;
  return k;
};

/** A new question at the end of the form. Its answer stays on the enquiry (not mapped to a contact field). */
function AddField({ taken, onAdd }: { taken: string[]; onAdd: (f: FormField) => void }) {
  const [label, setLabel] = useState('');
  const [type, setType] = useState('text');
  const [options, setOptions] = useState('');
  const opts = options.split(',').map((o) => o.trim()).filter(Boolean);
  return (
    <div className="flex flex-wrap items-end gap-2 border-t border-line pt-3">
      <label className="flex flex-1 flex-col gap-1 text-[12.5px] font-medium">New question<input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} className={inputCls} /></label>
      <label className="flex flex-col gap-1 text-[12.5px] font-medium">Answer type
        <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </label>
      {type === 'select' && <label className="flex flex-col gap-1 text-[12.5px] font-medium">Choices (commas)<input value={options} onChange={(e) => setOptions(e.target.value)} className={inputCls} /></label>}
      <button type="button" className={btn.ghost} disabled={!label.trim() || (type === 'select' && !opts.length)}
        onClick={() => { onAdd({ key: keyFor(label, taken), label: label.trim(), type, required: false, ...(type === 'select' ? { options: opts } : {}), maps_to: '' }); setLabel(''); setOptions(''); }}>Add</button>
    </div>
  );
}
export type Submission = { id: string; form: string; contact: string | null; contact_name: string | null; data: Record<string, unknown>; submitted_at: string };
/** What they asked for: every answer except name and phone, which the Who column already shows. */
export const need = (data: Record<string, unknown>) =>
  Object.entries(data).filter(([k]) => !/name|phone|mobile|email/i.test(k)).map(([, v]) => String(v)).join(' · ') || '—';

export default function WebsiteForms() {
  const forms = useList<SiteForm>('/sites/forms?limit=100');
  const pages = useList<{ id: string; title: string }>('/sites/pages?limit=200');
  const subs = useList<Submission>('/sites/submissions?limit=20');
  const month = useApi<MarketingSummary>('/marketing/summary').data?.website.enquiries;
  const [error, setError] = useState<string>();
  const [preview, setPreview] = useState(false);
  const form = forms.data?.[0];
  const formPage = Object.fromEntries((forms.data ?? []).map((f) => [f.id, f.page]));
  const pageTitle = Object.fromEntries((pages.data ?? []).map((p) => [p.id, p.title]));
  const saveFields = async (next: FormField[]) => {
    if (!form) return;
    try { await api(`/sites/forms/${form.id}`, { method: 'PATCH', body: { fields: next } }); setError(undefined); }
    catch (e) { setError((e as Error).message); }
    forms.reload();
  };
  const toggle = (key: string) => form && saveFields(form.fields.map((f) => (f.key === key ? { ...f, required: !f.required } : f)));
  const move = (i: number, by: number) => { if (!form) return; const n = [...form.fields]; [n[i], n[i + by]] = [n[i + by], n[i]]; saveFields(n); };
  // Name and phone make the lead: the server needs them mapped, so they cannot be removed here.
  const fixed = (f: FormField) => f.maps_to === 'contact.name' || f.maps_to === 'contact.phone';
  return (
    <div className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Marketing · Website</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Forms</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Every form on your website goes straight to Sales and your WhatsApp agent. No emails to check.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }} onClick={() => (location.hash = '#/website')}>Back to Website</button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: "20px", alignItems: "start" }}>
            <section aria-labelledby="websiteforms-h72" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="websiteforms-h72" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Enquiry form</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                  {form && <button type="button" aria-pressed={preview} onClick={() => setPreview(!preview)} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: preview ? "#141414" : "#FFFFFF", color: preview ? "#FFFFFF" : "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>{preview ? 'Edit' : 'Preview'}</button>}
                </div>
              </div>
              <p style={{ margin: "0 0 6px", fontSize: "13.5px", lineHeight: "1.5", color: "#5F5B55" }}>
                Shown on your home page, product pages and contact page. Keep it short: fewer boxes means more enquiries.
              </p>
              {forms.error && <ErrorNote message={forms.error} />}
              {error && <ErrorNote message={error} />}
              {forms.data?.length === 0 && <p style={{ margin: "0", fontSize: "13px", color: "#5F5B55" }}>No form on your website yet.</p>}
              {preview && form && (
                <form aria-label="Form preview" onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-3 rounded-[12px] bg-paper p-4">
                  {form.fields.map((f) => (
                    <label key={f.key} className="flex flex-col gap-1 text-[13px] font-medium">{f.label}{f.required ? ' *' : ''}
                      {f.type === 'textarea' ? <textarea disabled rows={2} className={inputCls} /> : f.type === 'select'
                        ? <select disabled className={inputCls}>{(f.options ?? []).map((o) => <option key={o}>{o}</option>)}</select>
                        : <input disabled type={f.type === 'phone' ? 'tel' : f.type} className={f.type === 'checkbox' ? 'size-4' : inputCls} />}
                    </label>
                  ))}
                  <button type="submit" disabled className={`${btn.dark} self-start`}>Send enquiry</button>
                </form>
              )}
              {!preview && form?.fields.map((f, i) => (
                <div key={f.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14.5px", fontWeight: "600" }}>{f.label}</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>{TYPES[f.type] ?? f.type} · {f.required ? 'Required' : 'Optional'}</span>
                    <span className="flex gap-3 text-[12px]">
                      <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${f.label} up`} className="underline disabled:opacity-40">Up</button>
                      <button type="button" disabled={i === form.fields.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${f.label} down`} className="underline disabled:opacity-40">Down</button>
                      {!fixed(f) && <button type="button" onClick={() => saveFields(form.fields.filter((x) => x.key !== f.key))} aria-label={`Remove ${f.label}`} className="text-danger underline">Remove</button>}
                    </span>
                  </span>
                  <button role="switch" aria-checked={!!f.required} aria-label={`${f.label} required`} onClick={() => toggle(f.key)} style={{ position: "relative", flex: "none", width: "48px", height: "28px", border: "0", borderRadius: "999px", background: f.required ? "#141414" : "#D9D4CC", cursor: "pointer" }}>
                    <span style={{ position: "absolute", top: "3px", ...(f.required ? { right: "3px" } : { left: "3px" }), width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
                  </button>
                </div>
              ))}
              {form && !preview && <AddField taken={form.fields.map((f) => f.key)} onAdd={(f) => saveFields([...form.fields, f])} />}
            </section>
            <section aria-labelledby="websiteforms-h73" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="websiteforms-h73" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>What happens when someone sends it</h2>
              </div>
              <div>
                <div style={{ display: "flex", gap: "14px", alignItems: "flex-start", padding: "14px 0" }}>
                  <span style={{ flex: "none", width: "30px", height: "30px", borderRadius: "50%", background: "#141414", color: "#FFFFFF", display: "grid", placeItems: "center", fontSize: "13px", fontWeight: "700" }}>1</span>
                  <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "3px" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600" }}>New lead in Sales</span>
                    <span style={{ fontSize: "13.5px", lineHeight: "1.45", color: "#5F5B55" }}>
                      With name, phone, need, quantity and which page they were on.
                    </span>
                  </div>
                  <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="9" cy="8" r="3.5" />
                      <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2" />
                    </svg>
                  </span>
                </div>
                <div style={{ display: "flex", gap: "14px", alignItems: "flex-start", padding: "14px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", width: "30px", height: "30px", borderRadius: "50%", background: "#141414", color: "#FFFFFF", display: "grid", placeItems: "center", fontSize: "13px", fontWeight: "700" }}>2</span>
                  <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "3px" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600" }}>WhatsApp agent messages them</span>
                    <span style={{ fontSize: "13.5px", lineHeight: "1.45", color: "#5F5B55" }}>
                      Within a minute: thanks, price and catalogue, 3 quick questions.
                    </span>
                  </div>
                  <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 5h16v11H9l-5 4z" />
                    </svg>
                  </span>
                </div>
                <div style={{ display: "flex", gap: "14px", alignItems: "flex-start", padding: "14px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", width: "30px", height: "30px", borderRadius: "50%", background: "#141414", color: "#FFFFFF", display: "grid", placeItems: "center", fontSize: "13px", fontWeight: "700" }}>3</span>
                  <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "3px" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600" }}>Lead given to your team</span>
                    <span style={{ fontSize: "13.5px", lineHeight: "1.45", color: "#5F5B55" }}>
                      By your lead rules in Sales. The people picked on the form also get an alert.
                    </span>
                  </div>
                  <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6" />
                    </svg>
                  </span>
                </div>
                <div style={{ display: "flex", gap: "14px", alignItems: "flex-start", padding: "14px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", width: "30px", height: "30px", borderRadius: "50%", background: "#141414", color: "#FFFFFF", display: "grid", placeItems: "center", fontSize: "13px", fontWeight: "700" }}>4</span>
                  <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "3px" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600" }}>You see it on the app</span>
                    <span style={{ fontSize: "13.5px", lineHeight: "1.45", color: "#5F5B55" }}>Only if no one replies in 10 minutes.</span>
                  </div>
                  <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />
                    </svg>
                  </span>
                </div>
              </div>
            </section>
          </div>
          <section aria-labelledby="websiteforms-h74" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
              <h2 id="websiteforms-h74" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Latest forms</h2>
              <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "13px", color: "#5F5B55" }}>{month ?? '—'} this month</span>
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="t" style={{ minWidth: "520px" }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "28%" }}>Who</th>
                    <th scope="col" style={{ width: "30%" }}>Need</th>
                    <th scope="col" style={{ width: "20%" }}>From page</th>
                    <th scope="col" style={{ width: "22%", textAlign: "right" }} />
                  </tr>
                </thead>
                <tbody>
                  {subs.data?.map((s) => (
                    <tr key={s.id}>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span style={{ fontWeight: "600" }}>{s.contact_name ?? 'Unknown'}</span>
                          <span style={{ fontSize: "12.5px", color: "#6E6963" }}>{when(s.submitted_at)}</span>
                        </span>
                      </th>
                      <td>{need(s.data)}</td>
                      <td>{pageTitle[formPage[s.form]] ?? '—'}</td>
                      <td style={{ textAlign: "right" }}>{s.contact ? <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Lead created</span> : <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>No lead</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
