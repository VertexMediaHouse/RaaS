// Who marketing may reach: saved lists (segments) and the consent ledger. A bulk send goes only to the opted-in.
import { useState } from 'react';
import { type Audience as Reach, type Contact, type Segment, type SegmentFilter, api, useApi, useList } from '../../api';
import { when } from '../../format';
import { CHANNEL_LABEL, ErrorNote, Field, Modal, PageHeader, STAGES, STAGE_LABEL, btn, inputCls } from '../../ui';

type Consent = { id: string; contact: string; contact_name: string; channel: string; status: 'opted_in' | 'opted_out'; source: string; evidence: string; captured_at: string };
const CHANNELS = ['whatsapp', 'sms', 'email', 'voice'];
const SOURCES = ['whatsapp', 'website', 'google_ads', 'google_business', 'instagram', 'facebook', 'manual'];
const LANGS: Record<string, string> = { en: 'English', hi: 'Hindi', gu: 'Gujarati' };

const describe = (f: SegmentFilter) => [
  f.lifecycle_stage?.map((s) => STAGE_LABEL[s] ?? s).join(' or '),
  f.source?.length && `from ${f.source.map((s) => CHANNEL_LABEL[s] ?? s).join(' or ')}`,
  f.tags?.length && `tagged ${f.tags.join(' or ')}`,
  f.language && `speaks ${LANGS[f.language] ?? f.language}`,
].filter(Boolean).join(', ') || 'Everyone';

function Checks({ legend, options, value, onChange }: { legend: string; options: [string, string][]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map(([k, label]) => (
          <label key={k} className="flex items-center gap-1.5 text-[13px]">
            <input type="checkbox" checked={value.includes(k)} onChange={(e) => onChange(e.target.checked ? [...value, k] : value.filter((x) => x !== k))} className="size-4 accent-ink" />{label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function SegmentForm({ seg, onClose, onSaved }: { seg?: Segment; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(seg?.name ?? '');
  const [f, setF] = useState<SegmentFilter>(seg?.filter ?? {});
  const [tags, setTags] = useState((seg?.filter.tags ?? []).join(', '));
  const [error, setError] = useState<string>();
  const save = () => {
    const filter = { ...f, tags: tags.split(',').map((t) => t.trim()).filter(Boolean) };
    api(seg ? `/marketing/segments/${seg.id}` : '/marketing/segments', { method: seg ? 'PATCH' : 'POST', body: { name, filter } }).then(onSaved, (e: Error) => setError(e.message));
  };
  return (
    <Modal title={seg ? `Edit ${seg.name}` : 'New list'} onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        {error && <ErrorNote message={error} />}
        <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className={inputCls} autoFocus /></Field>
        <Checks legend="Stage" options={STAGES.map((s) => [s, STAGE_LABEL[s]])} value={f.lifecycle_stage ?? []} onChange={(v) => setF({ ...f, lifecycle_stage: v })} />
        <Checks legend="Came from" options={SOURCES.map((s) => [s, CHANNEL_LABEL[s] ?? s])} value={f.source ?? []} onChange={(v) => setF({ ...f, source: v })} />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Tags (commas, any of them)"><input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="vip, diwali" className={inputCls} /></Field>
          <Field label="Language">
            <select value={f.language ?? ''} onChange={(e) => setF({ ...f, language: e.target.value || undefined })} className={inputCls}>
              <option value="">Any</option>
              {Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        </div>
        <p className="text-[12.5px] text-ink-soft">Leave a box empty to include everyone for it.</p>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
          <button type="button" className={btn.dark} disabled={!name.trim()} onClick={save}>Save</button>
        </div>
      </div>
    </Modal>
  );
}

const Count = ({ seg, channel }: { seg: Segment; channel: string }) => {
  const r = useApi<Reach>(`/marketing/segments/audience?channel=${channel}&segment=${seg.id}`).data;
  return <>{r ? <><span className="num font-semibold">{r.agreed}</span> of <span className="num">{r.contacts}</span></> : '…'}</>;
};

function RecordConsent({ channel, onClose, onSaved }: { channel: string; onClose: () => void; onSaved: () => void }) {
  const [q, setQ] = useState('');
  const found = useList<Contact>(q.trim().length > 1 ? `/contacts?q=${encodeURIComponent(q.trim())}&limit=8` : null).data ?? [];
  const [contact, setContact] = useState<Contact>();
  const [f, setF] = useState({ channel, status: 'opted_in', source: 'staff', evidence: '' });
  const [error, setError] = useState<string>();
  const save = () => api('/marketing/consents', { method: 'POST', body: { ...f, contact: contact!.id } }).then(onSaved, (e: Error) => setError(e.message));
  return (
    <Modal title="Record a yes or no" onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        {error && <ErrorNote message={error} />}
        {contact ? (
          <p className="text-[13px]">For <strong>{contact.name}</strong> {contact.phone} <button type="button" className="ml-2 underline" onClick={() => setContact(undefined)}>Change</button></p>
        ) : (
          <>
            <Field label="Find the person"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or phone" className={inputCls} autoFocus /></Field>
            <ul className="flex flex-col gap-1">{found.map((c) => <li key={c.id}><button type="button" className="text-[13px] underline" onClick={() => setContact(c)}>{c.name} · {c.phone}</button></li>)}</ul>
          </>
        )}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Channel"><select value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })} className={inputCls}>{CHANNELS.map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>)}</select></Field>
          <Field label="Answer"><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className={inputCls}><option value="opted_in">Yes, send me offers</option><option value="opted_out">No, stop</option></select></Field>
        </div>
        <Field label="How you know (what they said, where)"><input value={f.evidence} onChange={(e) => setF({ ...f, evidence: e.target.value })} placeholder="Said yes at the counter, 24 Dec" className={inputCls} /></Field>
        <p className="text-[12.5px] text-ink-soft">This is kept for good. A later answer replaces it; nothing is deleted.</p>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
          <button type="button" className={btn.dark} disabled={!contact || !f.evidence.trim()} onClick={save}>Save</button>
        </div>
      </div>
    </Modal>
  );
}

export default function Audience() {
  const segments = useList<Segment>('/marketing/segments?limit=200');
  const [channel, setChannel] = useState('whatsapp');
  const everyone = useApi<Reach>(`/marketing/segments/audience?channel=${channel}`).data;
  const consents = useList<Consent>(`/marketing/consents?limit=50&channel=${channel}`);
  const [editing, setEditing] = useState<Segment | 'new' | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string>();
  const remove = (s: Segment) => confirm(`Delete the list “${s.name}”? The people stay; only the list goes.`) && api(`/marketing/segments/${s.id}`, { method: 'DELETE' })
    .then(() => { setError(undefined); segments.reload(); }, (e: Error) => setError(e.message));
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing" title="Audience" sub="Lists of customers to message, and who said yes or no. Bulk messages go only to people who said yes.">
        <label className="flex items-center gap-2 text-xs text-ink-soft">Channel
          <select value={channel} onChange={(e) => setChannel(e.target.value)} className={`${inputCls} w-auto`}>{CHANNELS.map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>)}</select>
        </label>
        <a href="#/templates" className={btn.ghost}>Templates</a>
        <button type="button" className={btn.primary} onClick={() => setEditing('new')}>New list</button>
      </PageHeader>
      {(error ?? segments.error) && <ErrorNote message={(error ?? segments.error)!} />}
      <div className="grid gap-4 px-6 lg:grid-cols-2 lg:px-8">
        <section aria-labelledby="aud-lists" className="overflow-x-auto rounded-[14px] border border-line bg-surface">
          <h2 id="aud-lists" className="px-5 pt-4 pb-2 text-[17px] font-semibold">Lists</h2>
          <table className="t">
            <thead><tr><th scope="col">List</th><th scope="col" className="text-right">Said yes on {CHANNEL_LABEL[channel]}</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              <tr>
                <th scope="row" className="font-medium">Everyone</th>
                <td className="text-right">{everyone ? <><span className="num font-semibold">{everyone.agreed}</span> of <span className="num">{everyone.contacts}</span></> : '…'}</td>
                <td />
              </tr>
              {segments.data?.map((s) => (
                <tr key={s.id}>
                  <th scope="row"><span className="font-medium">{s.name}</span><span className="block text-[12px] font-normal text-ink-soft">{describe(s.filter)}</span></th>
                  <td className="text-right"><Count seg={s} channel={channel} /></td>
                  <td className="whitespace-nowrap text-right">
                    <button type="button" className="mr-3 text-[12.5px] underline" onClick={() => setEditing(s)}>Edit</button>
                    <button type="button" aria-label={`Delete ${s.name}`} className="text-[12.5px] text-danger underline" onClick={() => remove(s)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section aria-labelledby="aud-consent" className="overflow-x-auto rounded-[14px] border border-line bg-surface">
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h2 id="aud-consent" className="text-[17px] font-semibold">Yes and no on {CHANNEL_LABEL[channel]}</h2>
            <button type="button" className={btn.ghost} onClick={() => setRecording(true)}>Record a yes or no</button>
          </div>
          {consents.error && <ErrorNote message={consents.error} />}
          {consents.data?.length === 0 && <p className="px-5 pb-5 text-[13px] text-ink-soft">No answers recorded yet.</p>}
          {!!consents.data?.length && (
            <table className="t">
              <thead><tr><th scope="col">Person</th><th scope="col">Answer</th><th scope="col">How we know</th><th scope="col">When</th></tr></thead>
              <tbody>
                {consents.data.map((c) => (
                  <tr key={c.id}>
                    <th scope="row" className="font-medium">{c.contact_name}</th>
                    <td className={c.status === 'opted_in' ? 'text-success' : 'text-danger'}>{c.status === 'opted_in' ? 'Yes' : 'No'}</td>
                    <td className="text-[12.5px]">{c.evidence || c.source}</td>
                    <td className="text-[12.5px]">{when(c.captured_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
      {editing && <SegmentForm seg={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); segments.reload(); }} />}
      {recording && <RecordConsent channel={channel} onClose={() => setRecording(false)} onSaved={() => { setRecording(false); consents.reload(); }} />}
    </div>
  );
}
