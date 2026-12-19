import { RaasMark } from '../ui';

type ModuleItem = {
  num: string;
  name: string;
  year: 'Year 1' | 'Year 2' | 'Year 3';
  desc: string;
  href: string;
  dark?: boolean;
  features: { label: string; tag?: string }[];
};

const MODULES: ModuleItem[] = [
  {
    num: '01',
    name: 'Dashboard',
    year: 'Year 1',
    desc: "The owner's view of results across every module.",
    href: '#/dashboard',
    dark: true,
    features: [
      { label: 'Results overview' },
      { label: 'Needs your attention' },
      { label: 'Monthly results report' },
      { label: 'AI assistant', tag: 'Year 2' },
    ],
  },
  {
    num: '02',
    name: 'Marketing',
    year: 'Year 1',
    desc: 'Brings leads in and answers them in seconds.',
    href: '#/marketing',
    features: [
      { label: 'WhatsApp: AI replies, broadcasts' },
      { label: 'Google Business & reviews' },
      { label: 'Email follow-ups' },
      { label: 'AI voice calls' },
      { label: 'Social media', tag: 'Year 2' },
    ],
  },
  {
    num: '03',
    name: 'Sales',
    year: 'Year 1',
    desc: 'The CRM: every lead from every source, to the close.',
    href: '#/leads',
    features: [
      { label: 'Leads inbox' },
      { label: 'Pipeline' },
      { label: 'Contacts' },
      { label: 'Site visits & meetings' },
      { label: 'Lead source connectors' },
      { label: 'Quotes & proposals', tag: 'Year 2' },
    ],
  },
  {
    num: '04',
    name: 'Tasks',
    year: 'Year 2',
    desc: "The team's daily work, most of it created automatically.",
    href: '#/tasks',
    features: [
      { label: 'My tasks today' },
      { label: 'Team board' },
      { label: 'Recurring tasks' },
      { label: 'Auto tasks from leads & payments' },
      { label: 'SOP checklists', tag: 'Year 3' },
    ],
  },
  {
    num: '05',
    name: 'HR',
    year: 'Year 2',
    desc: 'Staff, attendance and leave on the phone.',
    href: '#/hr',
    features: [
      { label: 'Employees & documents' },
      { label: 'Attendance check-in' },
      { label: 'Leave & approvals' },
      { label: 'Field staff visits' },
      { label: 'Payroll sync' },
    ],
  },
  {
    num: '06',
    name: 'Accounts',
    year: 'Year 2',
    desc: 'Money in and out, reviewed daily, sent to the CA.',
    href: '#/accounts',
    features: [
      { label: 'Payment reminders', tag: 'Year 1' },
      { label: 'GST invoices & payment links' },
      { label: 'Expenses from bill photos' },
      { label: 'Owner review & CA pack' },
      { label: 'Tally / Zoho Books sync' },
    ],
  },
  {
    num: '07',
    name: 'Inventory',
    year: 'Year 2',
    desc: 'Stock levels and alerts for product businesses.',
    href: '#/inventory',
    features: [
      { label: 'Items & stock by godown' },
      { label: 'Low-stock alerts' },
      { label: 'Purchase orders' },
      { label: 'Sales orders from deals' },
      { label: 'Barcode & batches', tag: 'Year 3' },
    ],
  },
  {
    num: '08',
    name: 'Events',
    year: 'Year 3',
    desc: 'Find business events and turn stall visits into leads.',
    href: '#/events',
    features: [
      { label: 'Event feed by city & industry' },
      { label: 'One-tap registration' },
      { label: 'Visiting card scan to lead', tag: 'Year 2' },
    ],
  },
  {
    num: '09',
    name: 'Requirements',
    year: 'Year 3',
    desc: 'Businesses post what they need; others quote.',
    href: '#/requirements',
    features: [
      { label: 'Post a requirement' },
      { label: 'Browse & quote' },
      { label: 'Buyer–seller chat' },
      { label: 'Verified business badge' },
    ],
  },
  {
    num: '10',
    name: 'Settings',
    year: 'Year 1',
    desc: 'Who can see what, and what is connected.',
    href: '#/settings',
    features: [
      { label: 'Business profile' },
      { label: 'Team & roles' },
      { label: 'Industry pack' },
      { label: 'Integrations' },
      { label: 'Plan & usage' },
    ],
  },
];

const YEAR_STYLE: Record<ModuleItem['year'], string> = {
  'Year 1': 'bg-coral text-white',
  'Year 2': 'bg-ink text-white',
  'Year 3': 'border border-line bg-surface text-ink',
};

export default function ModuleMap() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-7 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-medium text-ink-soft">
            <RaasMark size={13} /> RaaS · one system for the whole business
          </p>
          <h1 className="mt-1.5 text-[30px] leading-tight font-semibold tracking-tight text-ink">10 modules. One system.</h1>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-ink-soft">
          <span className="inline-flex items-center gap-2">
            <span className="rounded-full bg-coral px-2.5 py-0.5 text-[11px] font-semibold text-white">Year 1</span> Lead-to-Revenue
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-white">Year 2</span> Daily operations
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink">Year 3</span> Network
          </span>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {MODULES.map((m) => (
          <a
            key={m.num}
            href={m.href}
            className={`group flex flex-col rounded-[16px] p-5 transition-transform hover:-translate-y-0.5 ${
              m.dark ? 'bg-ink text-white shadow-md' : 'panel hover:border-ink/25'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`num text-xs font-medium ${m.dark ? 'text-white/50' : 'text-ink-faint'}`}>{m.num}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${YEAR_STYLE[m.year]}`}>{m.year}</span>
            </div>

            <h2 className={`mt-3 text-[18px] font-semibold tracking-tight ${m.dark ? 'text-white' : 'text-ink'}`}>{m.name}</h2>
            <p className={`mt-1.5 text-xs leading-relaxed ${m.dark ? 'text-white/65' : 'text-ink-soft'}`}>{m.desc}</p>

            <ul className={`mt-5 space-y-2 border-t pt-4 text-xs ${m.dark ? 'border-white/10 text-white/85' : 'border-line text-ink'}`}>
              {m.features.map((f) => (
                <li key={f.label} className="flex items-baseline justify-between gap-2">
                  <span>{f.label}</span>
                  {f.tag && <span className={`shrink-0 text-[11px] ${m.dark ? 'text-white/40' : 'text-ink-faint'}`}>{f.tag}</span>}
                </li>
              ))}
            </ul>
          </a>
        ))}
      </div>

      <p className="mt-6 text-xs text-ink-soft">
        Every module runs on the same core: one contact list, one notification system, one AI layer and one results dashboard. A module is switched on per plan.
      </p>
    </div>
  );
}
