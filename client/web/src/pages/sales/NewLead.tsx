import { type FormEvent, useState } from 'react';
import { type Contact, api } from '../../api';
import { FormError, useMembers, useRun } from '../../kit';
import { Field, Modal, btn, inputCls } from '../../ui';

/** Add a lead by hand: the contact (found by phone, else made) and a deal at the first stage. */
export default function NewLead({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { members } = useMembers();
  const [f, setF] = useState({ name: '', phone: '', title: '', rupees: '', owner: '' });
  const { run, busy, error } = useRun(onDone);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const save = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const digits = f.phone.replace(/\D/g, '').slice(-10);
      const found = digits.length === 10
        ? (await api<{ results: Contact[] }>(`/contacts?search=${digits}`)).results.find((c) => c.phone.endsWith(digits))
        : undefined;
      const contact = found ?? await api<Contact>('/contacts', { method: 'POST', body: { name: f.name.trim(), phone: f.phone.trim() } });
      await api('/crm/deals', { method: 'POST', body: {
        contact: contact.id, title: f.title.trim() || f.name.trim(), source: 'manual',
        value_paise: Math.round(Number(f.rupees || 0) * 100), owner_user_id: f.owner || null,
      } });
    }).then((ok) => ok && onClose());
  };

  return (
    <Modal title="Add lead" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><input required value={f.name} onChange={set('name')} className={inputCls} /></Field>
          <Field label="Phone (WhatsApp)"><input type="tel" value={f.phone} onChange={set('phone')} placeholder="98450 12345" className={inputCls} /></Field>
        </div>
        <Field label="What they need"><input value={f.title} onChange={set('title')} placeholder="50 bags of cement" className={inputCls} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Value (₹)"><input type="number" min="0" step="1" value={f.rupees} onChange={set('rupees')} className={inputCls} /></Field>
          <Field label="Owner">
            <select value={f.owner} onChange={set('owner')} className={inputCls}>
              <option value="">Nobody yet</option>
              {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name || m.email}</option>)}
            </select>
          </Field>
        </div>
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btn.ghost}>Cancel</button>
          <button type="submit" disabled={busy} className={btn.primary}>{busy ? 'Adding…' : 'Add lead'}</button>
        </div>
      </form>
    </Modal>
  );
}
