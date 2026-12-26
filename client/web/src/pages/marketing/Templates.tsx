// Message templates for WhatsApp and SMS. On a WhatsApp number connected to Meta, Submit sends it to Meta for review and
// Meta's answer comes back by webhook (or Sync). SMS: the DLT portal is outside RaaS; Submit only marks it pending.
import { useRef, useState } from 'react';
import { type ChannelAccount, type Template, type WhatsAppStatus, api, currentTenant, gapCount, useApi, useList } from '../../api';
import { CHANNEL_LABEL, DemoStrip, ErrorNote, Field, Modal, PageHeader, btn, inputCls } from '../../ui';

const STATUS: Record<string, string> = { draft: 'Draft', pending: 'Waiting for approval', approved: 'Approved', rejected: 'Rejected',
  paused: 'Paused by Meta', disabled: 'Disabled by Meta' };
const LANGS: Record<string, string> = { en: 'English', en_US: 'English (US)', en_GB: 'English (UK)', hi: 'Hindi', gu: 'Gujarati' };
const CATEGORIES = ['marketing', 'utility'];
// {{1}}, {{2}}… in the body are the fill-ins. `variables[i]` says what {{i+1}} is (Name, Date…).
const FILL_INS = ['Name', 'Date', 'Time', 'Amount', 'Business name'];
const SAMPLE: Record<string, string> = { Name: 'Ravi', Date: '28 Dec', Time: '10:30 am', Amount: '₹1,500' };
/** The message as a customer would read it, with sample values in the gaps. */
const preview = (body: string, labels: string[]) => body.replace(/\{\{(\d+)\}\}/g, (gap, n) => {
  const label = labels[Number(n) - 1];
  return label === 'Business name' ? currentTenant()?.name ?? 'Your business' : SAMPLE[label] ?? `[${label ?? gap}]`;
});

function TemplateForm({ t, accounts, onClose, onSaved }: { t?: Template; accounts: ChannelAccount[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ channel_account: t?.channel_account ?? accounts[0]?.id ?? '', name: t?.name ?? '', language: t?.language ?? 'en',
    category: t?.category ?? 'marketing', body: t?.body ?? '', dlt_template_id: t?.dlt_template_id ?? '' });
  // Older templates stored "{{1}}" itself here; those carry no meaning, so they start blank.
  const [labels, setLabels] = useState<string[]>(() => (t?.variables ?? []).map((v) => (/^\{\{\d+\}\}$/.test(v) ? '' : v)));
  const [error, setError] = useState<string>();
  const box = useRef<HTMLTextAreaElement>(null);
  const sms = accounts.find((a) => a.id === f.channel_account)?.channel === 'sms';
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const gaps = gapCount(f.body);
  const named = Array.from({ length: gaps }, (_, i) => labels[i] || `Fill-in ${i + 1}`);
  /** Put the next {{n}} where the cursor is, and remember what it stands for. */
  const insert = (label: string) => {
    const n = gaps + 1, at = box.current?.selectionStart ?? f.body.length;
    setF({ ...f, body: `${f.body.slice(0, at)}{{${n}}}${f.body.slice(at)}` });
    setLabels(Object.assign([...labels], { [n - 1]: label }));
    box.current?.focus();
  };
  const save = () => api(t ? `/marketing/templates/${t.id}` : '/marketing/templates', { method: t ? 'PATCH' : 'POST',
    body: { ...f, dlt_template_id: sms ? f.dlt_template_id : '', variables: named } }).then(onSaved, (e: Error) => setError(e.message));
  return (
    <Modal title={t ? `Edit ${t.name}` : 'New template'} onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        {error && <ErrorNote message={error} />}
        {t && t.provider_status !== 'draft' && <p className="text-[12.5px] text-ink-soft">Changing the words sends it back to draft. Meta keeps the name of a submitted template, so give the new version a new name.</p>}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Send from">
            <select value={f.channel_account} onChange={set('channel_account')} className={inputCls}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{CHANNEL_LABEL[a.channel] ?? a.channel} · {a.display_name}</option>)}
            </select>
          </Field>
          <Field label="Name"><input value={f.name} onChange={set('name')} maxLength={100} className={inputCls} /></Field>
          <Field label="Language"><select value={f.language} onChange={set('language')} className={inputCls}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Kind"><select value={f.category} onChange={set('category')} className={inputCls}>{CATEGORIES.map((c) => <option key={c} value={c}>{c === 'marketing' ? 'Offer or news' : 'Update or reminder'}</option>)}</select></Field>
        </div>
        <Field label="Message"><textarea ref={box} value={f.body} onChange={set('body')} rows={5} className={inputCls} placeholder="Hi {{1}}, your visit is on {{2}}." /></Field>
        <div className="-mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[12.5px] text-ink-soft">Add a gap for:</span>
          {FILL_INS.map((l) => <button key={l} type="button" onClick={() => insert(l)} className="rounded-full border border-line px-2.5 py-0.5 text-[12px] hover:bg-paper">+ {l}</button>)}
        </div>
        {f.body.trim() && (
          <div aria-label="Message preview" className="rounded-[12px] bg-paper p-3">
            <p className="mb-1.5 text-[11.5px] font-medium text-ink-soft">How {sms ? 'the SMS' : 'the WhatsApp message'} reads</p>
            <p className={`max-w-[85%] rounded-[12px] rounded-tl-[4px] px-3 py-2 text-[13px] whitespace-pre-wrap shadow-sm ${sms ? 'bg-surface' : 'bg-success-soft'}`}>{preview(f.body, named)}</p>
            {gaps > 0 && <p className="mt-1.5 text-[11.5px] text-ink-soft">{named.map((l, i) => `{{${i + 1}}} ${l}`).join(' · ')}</p>}
          </div>
        )}
        {sms && <Field label="DLT template id (from your DLT portal)"><input value={f.dlt_template_id} onChange={set('dlt_template_id')} maxLength={30} className={inputCls} /></Field>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
          <button type="button" className={btn.dark} disabled={!f.name.trim() || !f.body.trim() || !f.channel_account || (sms && !f.dlt_template_id.trim())} onClick={save}>Save</button>
        </div>
      </div>
    </Modal>
  );
}

export default function Templates() {
  const accounts = useList<ChannelAccount>('/marketing/channel-accounts?channel=whatsapp,sms').data ?? [];
  const list = useList<Template>('/marketing/templates?limit=200');
  const meta = useApi<WhatsAppStatus>('/marketing/whatsapp/status').data;
  const live = meta?.numbers?.filter((n) => n.live) ?? [];
  const [editing, setEditing] = useState<Template | 'new' | null>(null);
  const [error, setError] = useState<string>();
  const [synced, setSynced] = useState<string>();
  const acct = (id: string) => accounts.find((a) => a.id === id);
  const act = (p: Promise<unknown>) => p.then(() => { setError(undefined); list.reload(); }, (e: Error) => setError(e.message));
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing" title="Templates"
        sub="WhatsApp needs an approved template to message people who have not written to you in 24 hours. SMS in India needs a DLT-registered one.">
        {live.length > 0 && (
          <button type="button" className={btn.ghost} onClick={() => act(api<{ updated: number; added: number }>('/marketing/whatsapp/templates/sync', { method: 'POST' })
            .then((r) => setSynced(`${r.updated} updated, ${r.added} added from Meta.`)))}>Sync from Meta</button>
        )}
        <button type="button" className={btn.primary} disabled={!accounts.length} onClick={() => setEditing('new')}>New template</button>
      </PageHeader>
      {!live.length && (
        <DemoStrip connect={!accounts.length}>Connect your WhatsApp number to Meta (WhatsApp page) and Submit sends templates to Meta for review. Until then they wait here.</DemoStrip>
      )}
      {(error ?? list.error) && <ErrorNote message={(error ?? list.error)!} />}
      {synced && <p role="status" className="px-6 pb-3 text-[13px] text-ink-soft lg:px-8">{synced}</p>}
      <div className="px-6 lg:px-8">
        <section aria-label="Templates" className="overflow-x-auto rounded-[14px] border border-line bg-surface">
          {list.data?.length === 0 && <p className="p-6 text-[13px] text-ink-soft">No templates yet.</p>}
          {!!list.data?.length && (
            <table className="t min-w-[760px]">
              <thead><tr><th scope="col">Template</th><th scope="col">Channel</th><th scope="col">Language</th><th scope="col">Status</th><th scope="col">DLT id</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {list.data.map((t) => (
                  <tr key={t.id}>
                    <th scope="row"><span className="font-medium">{t.name}</span><span className="block max-w-[320px] truncate text-[12px] font-normal text-ink-soft">{t.body}</span></th>
                    <td>{CHANNEL_LABEL[acct(t.channel_account)?.channel ?? ''] ?? '—'}</td>
                    <td>{LANGS[t.language] ?? t.language}</td>
                    <td>
                      {STATUS[t.provider_status] ?? t.provider_status}
                      {t.rejection_reason && <span className="block max-w-[220px] text-[12px] text-danger">{t.rejection_reason}</span>}
                    </td>
                    <td className="num">{t.dlt_template_id || '—'}</td>
                    <td className="whitespace-nowrap text-right">
                      {(t.provider_status === 'draft' || t.provider_status === 'rejected') && (
                        <button type="button" className="mr-3 text-[12.5px] font-semibold underline" onClick={() => act(api(`/marketing/templates/${t.id}`, { method: 'PATCH', body: { provider_status: 'pending' } }))}>Submit</button>
                      )}
                      <button type="button" className="mr-3 text-[12.5px] underline" onClick={() => setEditing(t)}>Edit</button>
                      <button type="button" aria-label={`Delete ${t.name}`} className="text-[12.5px] text-danger underline" onClick={() => confirm(`Delete the template “${t.name}”?`) && act(api(`/marketing/templates/${t.id}`, { method: 'DELETE' }))}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
      {editing && <TemplateForm t={editing === 'new' ? undefined : editing} accounts={accounts} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
    </div>
  );
}
