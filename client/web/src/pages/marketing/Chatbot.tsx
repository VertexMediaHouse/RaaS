// WhatsApp chatbot replies: welcome, keyword and fallback rules with up to 3 reply buttons. They answer before the AI agent
// (server: modules/marketing/bot.py). Tapping a button sends its words back, so a button can start another keyword reply.
import { useState } from 'react';
import { type BotReply, type ChannelAccount, api, useList } from '../../api';
import { ErrorNote, Field, Modal, PageHeader, ToggleSwitch, btn, inputCls } from '../../ui';

const TRIGGER: Record<BotReply['trigger'], [string, string]> = {
  welcome: ['Welcome', 'The first message from someone new'],
  keyword: ['Keyword', 'When the message has one of these words'],
  fallback: ['Fallback', 'When nothing else answers (at most once a day per chat)'],
};

function RuleForm({ rule, account, onClose, onSaved }: { rule?: BotReply; account: string; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ trigger: rule?.trigger ?? 'keyword', keywords: rule?.keywords.join(', ') ?? '', body: rule?.body ?? '',
    buttons: [...(rule?.buttons ?? []), '', '', ''].slice(0, 3), handover: rule?.handover ?? false, position: rule?.position ?? 0 });
  const [error, setError] = useState<string>();
  const words = f.keywords.split(',').map((w) => w.trim()).filter(Boolean);
  const buttons = f.buttons.map((b) => b.trim()).filter(Boolean);
  const save = () => api(rule ? `/marketing/bot-replies/${rule.id}` : '/marketing/bot-replies', { method: rule ? 'PATCH' : 'POST',
    body: { channel_account: account, trigger: f.trigger, keywords: f.trigger === 'keyword' ? words : [], body: f.body, buttons, handover: f.handover, position: f.position } })
    .then(onSaved, (e: Error) => setError(e.message));
  return (
    <Modal title={rule ? 'Edit reply' : 'New reply'} onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        {error && <ErrorNote message={error} />}
        <div className="grid gap-3.5 sm:grid-cols-[1fr_120px]">
          <Field label="Answers">
            <select value={f.trigger} onChange={(e) => setF({ ...f, trigger: e.target.value as BotReply['trigger'] })} className={inputCls}>
              {Object.entries(TRIGGER).map(([k, [l, s]]) => <option key={k} value={k}>{l}: {s.toLowerCase()}</option>)}
            </select>
          </Field>
          <Field label="Order"><input type="number" min={0} value={f.position} onChange={(e) => setF({ ...f, position: Number(e.target.value) || 0 })} className={inputCls} /></Field>
        </div>
        {f.trigger === 'keyword' && (
          <Field label="Words, separated by commas">
            <input value={f.keywords} onChange={(e) => setF({ ...f, keywords: e.target.value })} placeholder="price, rate, cost" className={inputCls} />
          </Field>
        )}
        <Field label="Reply">
          <textarea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} rows={4} maxLength={1024} className={inputCls} placeholder="Namaste! We are open 10 am to 8 pm, Monday to Saturday." />
        </Field>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink">Buttons (optional, up to 3, 20 letters each)</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {f.buttons.map((b, i) => (
              <input key={i} aria-label={`Button ${i + 1}`} value={b} maxLength={20} onChange={(e) => setF({ ...f, buttons: Object.assign([...f.buttons], { [i]: e.target.value }) })} className={inputCls} />
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-[13px] text-ink">
          <input type="checkbox" checked={f.handover} onChange={(e) => setF({ ...f, handover: e.target.checked })} /> Then hand the chat to my team (the bot stops on it)
        </label>
        {f.body.trim() && (
          <div aria-label="Reply preview" className="rounded-[12px] bg-paper p-3">
            <p className="max-w-[85%] rounded-[12px] rounded-tl-[4px] bg-surface px-3 py-2 text-[13px] whitespace-pre-wrap shadow-sm">{f.body}</p>
            {buttons.length > 0 && (
              <div className="mt-1 flex max-w-[85%] flex-col gap-1">
                {buttons.map((b) => <span key={b} className="rounded-[10px] bg-surface py-1.5 text-center text-[13px] font-medium text-sky-700 shadow-sm">{b}</span>)}
              </div>
            )}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn.ghost} onClick={onClose}>Cancel</button>
          <button type="button" className={btn.dark} disabled={!f.body.trim() || (f.trigger === 'keyword' && !words.length)} onClick={save}>Save</button>
        </div>
      </div>
    </Modal>
  );
}

export default function Chatbot() {
  const numbers = useList<ChannelAccount>('/marketing/channel-accounts?channel=whatsapp').data ?? [];
  const [picked, setPicked] = useState('');
  const account = picked || numbers[0]?.id || '';
  const rules = useList<BotReply>(account ? `/marketing/bot-replies?channel_account=${account}&limit=200` : null);
  const [editing, setEditing] = useState<BotReply | 'new' | null>(null);
  const [error, setError] = useState<string>();
  const act = (p: Promise<unknown>) => p.then(() => { setError(undefined); rules.reload(); }, (e: Error) => setError(e.message));
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader breadcrumb="Marketing · WhatsApp" title="Chatbot replies"
        sub="Fixed answers that go out at once. They answer first; the AI agent (if on) answers the rest. Customers who send STOP are opted out and told so.">
        {numbers.length > 1 && (
          <select aria-label="WhatsApp number" value={account} onChange={(e) => setPicked(e.target.value)} className="rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px]">
            {numbers.map((n) => <option key={n.id} value={n.id}>{n.display_phone || n.display_name}</option>)}
          </select>
        )}
        <button type="button" className={btn.primary} disabled={!account} onClick={() => setEditing('new')}>New reply</button>
      </PageHeader>
      {(error ?? rules.error) && <ErrorNote message={(error ?? rules.error)!} />}
      <div className="space-y-3 px-6 lg:px-8">
        {!numbers.length && <p className="text-[13px] text-ink-soft">Add a WhatsApp number first (WhatsApp page).</p>}
        {rules.data?.length === 0 && <p className="text-[13px] text-ink-soft">No replies yet. Start with a welcome message and a few keywords like price, timings, address.</p>}
        {rules.data?.map((r) => (
          <section key={r.id} className="flex flex-wrap items-start justify-between gap-4 rounded-[14px] border border-line bg-surface p-4">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-ink">
                {TRIGGER[r.trigger][0]}{r.trigger === 'keyword' ? `: ${r.keywords.join(', ')}` : ''}
                {r.handover && <span className="ml-2 rounded-full bg-coral-soft px-2 py-0.5 text-[11px] font-medium text-coral">Hands over</span>}
              </p>
              <p className="mt-1 text-[13px] whitespace-pre-wrap text-ink-soft">{r.body}</p>
              {r.buttons.length > 0 && <p className="mt-1.5 flex flex-wrap gap-1.5">{r.buttons.map((b) => <span key={b} className="rounded-full border border-line px-2.5 py-0.5 text-[12px]">{b}</span>)}</p>}
            </div>
            <div className="flex items-center gap-3">
              <ToggleSwitch checked={r.enabled} label={`${TRIGGER[r.trigger][0]} reply on`} onChange={(v) => act(api(`/marketing/bot-replies/${r.id}`, { method: 'PATCH', body: { enabled: v } }))} />
              <button type="button" className="text-[12.5px] underline" onClick={() => setEditing(r)}>Edit</button>
              <button type="button" className="text-[12.5px] text-danger underline" onClick={() => confirm('Delete this reply?') && act(api(`/marketing/bot-replies/${r.id}`, { method: 'DELETE' }))}>Delete</button>
            </div>
          </section>
        ))}
      </div>
      {editing && <RuleForm rule={editing === 'new' ? undefined : editing} account={account} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); rules.reload(); }} />}
    </div>
  );
}
