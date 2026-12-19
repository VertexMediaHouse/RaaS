import { ArrowLeft, Check, Clock, MessageSquare, Send, ShieldCheck, User, Zap } from 'lucide-react';
import { useState } from 'react';
import { type Lang, LangToggle, PageHeader, RaasMark, ToggleSwitch } from '../ui';

const CHAT_SOURCES = [
  { name: 'Meta ads', count: 84 },
  { name: 'Google', count: 41 },
  { name: 'Website', count: 26 },
  { name: 'Replies to bulk messages', count: 22 },
  { name: 'Saved your number', count: 15 },
];

const AGENT_ACTIONS = [
  { title: 'Replied to 188 new chats', sub: '154 handled fully without your team' },
  { title: 'Sent the catalogue 96 times', sub: 'And prices from your price list' },
  { title: 'Added 46 serious buyers to Sales', sub: 'With name, need, budget and date' },
  { title: 'Followed up 38 people who went quiet', sub: 'Next day, one polite message each' },
  { title: 'Booked 11 meetings and showroom visits', sub: "Straight into your team's calendar" },
];

const BULK_HISTORY = [
  { title: 'Christmas offer', sub: 'Sat 20 Dec, 10 AM', sent: '1,240', replies: '—', status: 'To approve', tone: 'bg-coral-soft text-coral' },
  { title: 'Year-end corporate gifting', sub: '2 Dec', sent: '860', replies: '74', status: '₹1.8 L sales', tone: 'bg-success-soft text-success' },
  { title: 'Restock reminder', sub: '9 Dec', sent: '410', replies: '52', status: '₹62k sales', tone: 'bg-success-soft text-success' },
];

export default function WhatsAppPage({ mode = 'overview' }: { mode?: 'overview' | 'new' }) {
  const [lang, setLang] = useState<Lang>('English');
  const [toggles, setToggles] = useState({ reply: true, first: true, handover: true, followup: true });
  const [assigned, setAssigned] = useState(false);
  const [approvedOffer, setApprovedOffer] = useState(false);

  if (mode === 'new') {
    return <NewBulkMessage lang={lang} setLang={setLang} />;
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader
        breadcrumb="Marketing"
        title="WhatsApp"
        sub="Your WhatsApp agent replies to every chat and sends serious buyers to Sales. You step in only when it asks."
      />

      <div className="space-y-5 px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <LangToggle value={lang} onChange={setLang} />
          <a
            href="#/inbox"
            className="inline-flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-paper"
          >
            <MessageSquare className="size-3.5" aria-hidden /> Open chats
          </a>
          <a
            href="#/whatsapp/new"
            className="inline-flex items-center gap-2 rounded-[10px] bg-coral px-3.5 py-2 text-xs font-medium text-white hover:bg-coral/90"
          >
            <Send className="size-3.5" aria-hidden /> Bulk message
          </a>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1.5 text-xs font-medium text-success">
            <span className="size-1.5 rounded-full bg-success" /> Autopilot on
          </span>
        </div>

        {/* Dark hero banner */}
        <section className="rounded-[16px] bg-ink p-6 text-white md:p-7">
          <p className="inline-flex items-center gap-2 text-xs font-medium text-white/60">
            <RaasMark size={12} /> Your WhatsApp, 1–16 December
          </p>
          <div className="mt-3 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <h2 className="text-[22px] leading-snug font-semibold tracking-tight md:text-[26px]">
                Your WhatsApp agent answered <span className="text-coral">188 chats</span> this month and found 46 serious buyers.
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-white/65">
                Every new chat got a reply in about 21 seconds, day or night. 34 were handed to your team with a summary.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <div>
                <p className="num text-[24px] font-semibold">21 sec</p>
                <p className="mt-1 text-[11px] text-white/60">first reply</p>
                <p className="text-[11px] text-white/40">was 2 h 40 m</p>
              </div>
              <div>
                <p className="num text-[24px] font-semibold">46</p>
                <p className="mt-1 text-[11px] text-white/60">serious buyers</p>
                <p className="text-[11px] text-white/40">sent to Sales</p>
              </div>
              <div>
                <p className="num text-[24px] font-semibold">₹2,140</p>
                <p className="mt-1 text-[11px] text-white/60">paid to Meta</p>
                <p className="text-[11px] text-white/40">this month</p>
              </div>
            </div>
          </div>
        </section>

        {/* Needs you + Where chats came from */}
        <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">
                Needs you · <span className="text-coral">{(assigned ? 0 : 1) + (approvedOffer ? 0 : 1)}</span>
              </h2>
              <span className="text-xs text-ink-soft">About 1 minute</span>
            </div>
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line bg-paper/50 p-4">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-coral-soft text-coral">
                    <User className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-ink">Hetal Joshi wants to talk to a person</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                      400 bottles with logo, budget ₹1.4 L, needs by 24 Dec. Agent shared the catalogue and price.
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <a href="#/inbox" className="rounded-[8px] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper">
                    Open chat
                  </a>
                  <button
                    type="button"
                    onClick={() => setAssigned(true)}
                    className={`rounded-[8px] px-3 py-1.5 text-xs font-medium ${
                      assigned ? 'bg-success-soft text-success' : 'bg-ink text-white hover:bg-ink/90'
                    }`}
                  >
                    {assigned ? 'Given to Priya' : 'Give to Priya'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line bg-paper/50 p-4">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-line bg-surface text-ink-soft">
                    <Send className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-ink">Christmas offer is ready to send</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                      To 1,240 past buyers on Sat 20 Dec, 10 AM. Cost about ₹1,263, paid to Meta.
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <a href="#/whatsapp/new" className="rounded-[8px] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper">
                    See it
                  </a>
                  <button
                    type="button"
                    onClick={() => setApprovedOffer(true)}
                    className={`inline-flex items-center gap-1 rounded-[8px] px-3 py-1.5 text-xs font-medium ${
                      approvedOffer ? 'bg-success-soft text-success' : 'bg-ink text-white hover:bg-ink/90'
                    }`}
                  >
                    <Check className="size-3" /> {approvedOffer ? 'Approved' : 'Approve'}
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="panel flex flex-col p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">Where chats came from</h2>
              <span className="text-xs text-ink-soft">1–16 Dec</span>
            </div>
            <ul className="mt-5 space-y-3.5">
              {CHAT_SOURCES.map((s) => (
                <li key={s.name} className="grid grid-cols-[130px_1fr_32px] items-center gap-3 text-[13px]">
                  <span className="truncate text-ink-soft">{s.name}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-paper">
                    <div className="h-full rounded-full bg-ink" style={{ width: `${(s.count / 84) * 100}%` }} />
                  </div>
                  <span className="num text-right font-semibold text-ink">{s.count}</span>
                </li>
              ))}
            </ul>
            <p className="mt-auto pt-4 text-xs leading-relaxed text-ink-soft">
              Google leads who calls or fills a form get a WhatsApp from your agent within a minute, so they all land here.
            </p>
          </section>
        </div>

        {/* What your agent did + Autopilot */}
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">What your agent did</h2>
              <span className="text-xs text-ink-soft">1–16 Dec</span>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {AGENT_ACTIONS.map((a) => (
                <li key={a.title} className="flex items-start gap-3 py-3 last:pb-0">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                    <Check className="size-3" aria-hidden />
                  </span>
                  <div>
                    <p className="text-[13px] font-medium text-ink">{a.title}</p>
                    <p className="text-xs text-ink-soft">{a.sub}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel p-5">
            <h2 className="text-[15px] font-semibold text-ink">Autopilot</h2>
            <p className="mt-0.5 text-xs text-ink-soft">What your agent does on its own. Switch anything off to do it yourself.</p>
            <div className="mt-3 divide-y divide-line">
              <div className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-start gap-3">
                  <MessageSquare className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden />
                  <div>
                    <p className="text-[13px] font-medium text-ink">Reply to every new chat</p>
                    <p className="text-xs text-ink-soft">Answers in Hindi, Gujarati or English using your products, prices and FAQs.</p>
                  </div>
                </div>
                <ToggleSwitch checked={toggles.reply} onChange={(v) => setToggles((t) => ({ ...t, reply: v }))} label="Reply to every new chat" />
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-start gap-3">
                  <Zap className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden />
                  <div>
                    <p className="text-[13px] font-medium text-ink">Message new leads first</p>
                    <p className="text-xs text-ink-soft">When someone calls or fills a form on Google or your website, sends them a WhatsApp within a minute.</p>
                  </div>
                </div>
                <ToggleSwitch checked={toggles.first} onChange={(v) => setToggles((t) => ({ ...t, first: v }))} label="Message new leads first" />
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-start gap-3">
                  <User className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden />
                  <div>
                    <p className="text-[13px] font-medium text-ink">Hand over to your team</p>
                    <p className="text-xs text-ink-soft">When the buyer asks for a person, the order is above ₹1 L, or they sound unhappy.</p>
                  </div>
                </div>
                <ToggleSwitch checked={toggles.handover} onChange={(v) => setToggles((t) => ({ ...t, handover: v }))} label="Hand over to your team" />
              </div>

              <div className="flex items-center justify-between gap-4 py-3 last:pb-0">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden />
                  <div>
                    <p className="text-[13px] font-medium text-ink">Follow up once</p>
                    <p className="text-xs text-ink-soft">If a lead goes quiet for a day. Never more than once.</p>
                  </div>
                </div>
                <ToggleSwitch checked={toggles.followup} onChange={(v) => setToggles((t) => ({ ...t, followup: v }))} label="Follow up once" />
              </div>
            </div>
          </section>
        </div>

        {/* Bulk messages + Meta account */}
        <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
          <section className="panel p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Bulk messages</h2>
                <p className="mt-0.5 text-xs text-ink-soft">Send one message to many people. Your agent writes it, Meta approves it, you pay Meta per message.</p>
              </div>
              <a href="#/whatsapp/new" className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] bg-coral px-3.5 py-2 text-xs font-medium text-white hover:bg-coral/90">
                <Send className="size-3.5" aria-hidden /> New bulk message
              </a>
            </div>
            <table className="mt-4 w-full text-left text-[13px]">
              <thead className="border-b border-line text-xs text-ink-soft">
                <tr>
                  <th className="py-2.5 font-medium">Message</th>
                  <th className="py-2.5 text-right font-medium">Sent to</th>
                  <th className="py-2.5 text-right font-medium">Replies</th>
                  <th className="py-2.5 text-right font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {BULK_HISTORY.map((b) => (
                  <tr key={b.title}>
                    <td className="py-3">
                      <p className="font-medium text-ink">{b.title}</p>
                      <p className="text-xs text-ink-soft">{b.sub}</p>
                    </td>
                    <td className="num py-3 text-right text-ink">{b.sent}</td>
                    <td className="num py-3 text-right text-ink-soft">{b.replies}</td>
                    <td className="py-3 text-right">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${b.tone}`}>{b.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="panel p-5">
            <h2 className="text-[15px] font-semibold text-ink">Your Meta account</h2>
            <p className="mt-2 text-[13px] font-medium text-ink">+91 79 •••• 4410 · Nova Enterprises</p>
            <p className="mt-0.5 text-xs text-ink-soft">Your card •• 4421 pays Meta directly. RaaS adds nothing per message.</p>
            <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
              <ShieldCheck className="size-3" /> Verified
            </span>
            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="rounded-[10px] bg-paper p-3">
                <p className="text-[11px] text-ink-soft">Bulk messages</p>
                <p className="num mt-1 text-[16px] font-semibold text-ink">₹1,263</p>
                <p className="text-[11px] text-ink-faint">1,240 sent</p>
              </div>
              <div className="rounded-[10px] bg-paper p-3">
                <p className="text-[11px] text-ink-soft">Follow-ups</p>
                <p className="num mt-1 text-[16px] font-semibold text-ink">₹410</p>
                <p className="text-[11px] text-ink-faint">to quiet leads</p>
              </div>
              <div className="rounded-[10px] bg-paper p-3">
                <p className="text-[11px] text-ink-soft">Replies</p>
                <p className="num mt-1 text-[16px] font-semibold text-ink">₹467</p>
                <p className="text-[11px] text-ink-faint">after 1,000 free</p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function NewBulkMessage({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  const [audience, setAudience] = useState<'past' | 'leads' | 'upload'>('past');
  const [prompt, setPrompt] = useState('Christmas offer, 10% off bottles and gift sets till 31 Dec, free logo printing on 100+');
  const [scheduled, setScheduled] = useState(false);

  const count = audience === 'past' ? 1240 : audience === 'leads' ? 612 : 350;
  const baseCost = Math.round(count * 0.86);
  const gst = Math.round(baseCost * 0.18);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader
        breadcrumb="Marketing · WhatsApp"
        title="New bulk message"
        sub="Part of WhatsApp. Your agent writes the message, Meta approves it, and you pay Meta directly per message."
      >
        <LangToggle value={lang} onChange={setLang} />
        <a
          href="#/whatsapp"
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-paper"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Back to WhatsApp
        </a>
      </PageHeader>

      <div className="grid gap-6 px-6 lg:grid-cols-[1.5fr_320px] lg:px-8">
        <div className="space-y-4">
          <section className="panel p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-6 place-items-center rounded-full bg-ink text-white"><Check className="size-3.5" /></span>
              <h2 className="text-[15px] font-semibold text-ink">Who gets it?</h2>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                { id: 'past' as const, title: 'Past buyers', sub: '1,240 people · from your orders' },
                { id: 'leads' as const, title: "Leads who didn't buy", sub: '612 people · last 90 days' },
                { id: 'upload' as const, title: 'Upload a list', sub: 'Excel or CSV with name and phone' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAudience(opt.id)}
                  className={`rounded-[12px] border p-3.5 text-left transition-colors ${
                    audience === opt.id ? 'border-ink bg-paper/60' : 'border-line bg-surface hover:bg-paper/40'
                  }`}
                >
                  <p className="text-[13px] font-semibold text-ink">{opt.title}</p>
                  <p className="mt-1 text-xs text-ink-soft">{opt.sub}</p>
                </button>
              ))}
            </div>
            <p className="mt-3 flex items-center gap-2 text-xs text-ink-soft">
              <span className="grid size-4 place-items-center rounded bg-ink text-white"><Check className="size-3" /></span>
              <span><b className="font-medium text-ink">These people have agreed to get WhatsApp messages from us.</b> Meta can block your number if many people report you.</span>
            </p>
          </section>

          <section className="panel p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-6 place-items-center rounded-full bg-ink text-white"><Check className="size-3.5" /></span>
              <h2 className="text-[15px] font-semibold text-ink">What do you want to say?</h2>
            </div>
            <p className="mt-3 text-xs text-ink-soft">Tell your agent in one line</p>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="mt-1.5 w-full rounded-[10px] border border-line bg-paper px-3.5 py-2.5 text-[13px] text-ink"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-success-soft px-3.5 py-2.5 text-xs text-success">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Check className="size-3.5" /> Message written and approved by Meta in 4 minutes
              </span>
              <span className="rounded-[6px] border border-success/20 bg-surface px-2.5 py-1 font-medium text-ink">Change message</span>
            </div>
          </section>

          <section className="rounded-[14px] border-2 border-ink bg-surface p-5">
            <div className="flex items-center gap-3">
              <span className="num grid size-6 place-items-center rounded-full bg-coral text-xs font-semibold text-white">3</span>
              <h2 className="text-[15px] font-semibold text-ink">Check the cost and send</h2>
            </div>
            <div className="mt-4 divide-y divide-line text-[13px]">
              <div className="flex justify-between py-2.5">
                <span className="text-ink-soft">{count.toLocaleString('en-IN')} messages × ₹0.86</span>
                <span className="num text-ink">₹{baseCost.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-ink-soft">GST 18%</span>
                <span className="num text-ink">₹{gst.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-2.5 font-semibold text-ink">
                <span>You pay Meta</span>
                <span className="num">₹{(baseCost + gst).toLocaleString('en-IN')}</span>
              </div>
            </div>
            <p className="mt-3 text-xs text-ink-soft">
              Paid from your card to Meta. You only pay for messages that reach people. Replies go to your WhatsApp agent automatically.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-ink-soft">Send on</span>
                <span className="rounded-[8px] border border-line bg-paper px-3 py-1.5 font-medium text-ink">Sat 20 Dec, 10:00 AM</span>
              </div>
              <div className="flex items-center gap-2">
                <a href="#/whatsapp" className="rounded-[10px] border border-line px-4 py-2 text-xs font-medium text-ink hover:bg-paper">
                  Save for later
                </a>
                <button
                  type="button"
                  onClick={() => setScheduled(true)}
                  className={`inline-flex items-center gap-1.5 rounded-[10px] px-4 py-2 text-xs font-medium text-white ${
                    scheduled ? 'bg-success' : 'bg-coral hover:bg-coral/90'
                  }`}
                >
                  <Check className="size-3.5" /> {scheduled ? 'Scheduled for 20 Dec!' : 'Approve and schedule'}
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Live WhatsApp phone preview */}
        <div>
          <p className="mb-2 text-xs font-medium text-ink-soft">What people will see</p>
          <div className="overflow-hidden rounded-[24px] border-[4px] border-ink bg-[#EFEAE2] shadow-sm">
            <div className="flex items-center gap-2.5 bg-surface px-3.5 py-2.5 border-b border-line">
              <span className="grid size-7 place-items-center rounded-full bg-ink text-white"><RaasMark size={12} /></span>
              <div>
                <p className="text-xs font-semibold text-ink">Nova Enterprises</p>
                <p className="text-[10px] text-ink-soft">Business account</p>
              </div>
            </div>
            <div className="p-3">
              <div className="overflow-hidden rounded-[12px] bg-surface shadow-xs">
                <div className="grid h-24 place-items-center bg-[#E7E2DA] text-xs text-ink-soft">Offer photo</div>
                <div className="p-3 text-xs leading-relaxed text-ink">
                  Hi Kavya 👋 {prompt}
                  <p className="mt-1 text-right text-[10px] text-ink-faint">10:00 AM</p>
                </div>
                <div className="divide-y divide-line border-t border-line text-center text-xs font-medium text-[#0284C7]">
                  <p className="py-2">View catalogue</p>
                  <p className="py-2">Talk to us</p>
                  <p className="py-2">Stop offers</p>
                </div>
              </div>
            </div>
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-ink-soft">
            “Stop offers” is added to every bulk message. People who tap it are never messaged again.
          </p>
        </div>
      </div>
    </div>
  );
}
