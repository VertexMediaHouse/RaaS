import {
  Boxes,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  ClipboardCheck,
  HeartPulse,
  IndianRupee,
  LayoutGrid,
  type LucideIcon,
  Megaphone,
  MessageCircle,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react';
import { type ComponentType, lazy } from 'react';
import Contacts from './pages/Contacts';
import Dashboard from './pages/Dashboard';
import GooglePage from './pages/GooglePage';
import Inbox from './pages/Inbox';
import MarketingOverview from './pages/MarketingOverview';
import ModuleMap from './pages/ModuleMap';
import MonthlyReport from './pages/MonthlyReport';
import Pipeline from './pages/Pipeline';
import WhatsAppPage from './pages/WhatsAppPage';

// Screens generated from docs/designs (large, static): loaded when first opened.
const page = (load: () => Promise<{ default: ComponentType }>) => lazy(load);
const Generated = {
  'lead-journey': page(() => import('./pages/marketing/LeadJourney')),
  website: page(() => import('./pages/marketing/Website')),
  'website-create': page(() => import('./pages/marketing/WebsiteCreate')),
  'website-edit': page(() => import('./pages/marketing/WebsiteEdit')),
  'website-forms': page(() => import('./pages/marketing/WebsiteForms')),
  'website-domain': page(() => import('./pages/marketing/WebsiteDomain')),
  social: page(() => import('./pages/marketing/Social')),
  email: page(() => import('./pages/marketing/Email')),
  'ai-calls': page(() => import('./pages/marketing/AiCalls')),
  ads: page(() => import('./pages/marketing/Ads')),
  templates: page(() => import('./pages/marketing/Templates')),
  'whatsapp/bot': page(() => import('./pages/marketing/Chatbot')),
  audience: page(() => import('./pages/marketing/Audience')),
  'ai-training': page(() => import('./pages/marketing/AiTraining')),
  sales: page(() => import('./pages/sales/Overview')),
  leads: page(() => import('./pages/sales/Leads')),
  meetings: page(() => import('./pages/sales/Meetings')),
  quotes: page(() => import('./pages/sales/Quotes')),
  orders: page(() => import('./pages/sales/Orders')),
  'lead-sources': page(() => import('./pages/sales/LeadSources')),
  targets: page(() => import('./pages/sales/Targets')),
  tasks: page(() => import('./pages/Tasks')),
  hr: page(() => import('./pages/hr/Employees')),
  attendance: page(() => import('./pages/hr/Attendance')),
  accounts: page(() => import('./pages/accounts/Overview')),
  invoices: page(() => import('./pages/accounts/Invoices')),
  'ca-review': page(() => import('./pages/accounts/CaReview')),
  inventory: page(() => import('./pages/inventory/Stock')),
  'purchase-orders': page(() => import('./pages/inventory/PurchaseOrders')),
  events: page(() => import('./pages/Events')),
  requirements: page(() => import('./pages/Requirements')),
  settings: page(() => import('./pages/settings/Integrations')),
  team: page(() => import('./pages/settings/Team')),
  mobile: page(() => import('./pages/mobile/Preview')),
  // Clinics (docs/plans/2026-12-23-clinics.md): the same modules, the clinic's words and screens.
  clinic: page(() => import('./pages/clinic/Home')),
  'clinic/today': page(() => import('./pages/clinic/Today')),
  'clinic/bookings': page(() => import('./pages/clinic/Bookings')),
  'clinic/leads': page(() => import('./pages/clinic/Leads')),
  'clinic/messages': page(() => import('./pages/clinic/Messages')),
  'clinic/doctors': page(() => import('./pages/clinic/Doctors')),
};

/** Hash route -> page. `q` is the ?q= search from the top bar. */
export const ROUTES: Record<string, ComponentType<{ q: string }>> = {
  dashboard: Dashboard,
  'monthly-report': MonthlyReport,
  modules: ModuleMap,
  marketing: MarketingOverview,
  whatsapp: () => <WhatsAppPage mode="overview" />,
  'whatsapp/new': () => <WhatsAppPage mode="new" />,
  inbox: Inbox,
  google: GooglePage,
  pipeline: Pipeline,
  contacts: ({ q }) => <Contacts initialQuery={q} />,
  'clinic/patients': lazy(() => import('./pages/clinic/Patients')),
  ...Generated,
};

/** Sidebar counts, read live by the shell from marketing/summary. */
export type Badge = 'approvals' | 'needs_you' | 'reviews';
export type NavItem = { label: string; to: string; badge?: Badge; also?: string[] };
export type NavGroup = { label: string; icon: LucideIcon; badge?: Badge; items: NavItem[] };

// Sidebar, as in the designs. `also`: routes that keep the item highlighted.
export const NAV: NavGroup[] = [
  { label: 'Dashboard', icon: LayoutGrid, items: [
    { label: 'Overview', to: 'dashboard' },
    { label: 'Monthly report', to: 'monthly-report' },
    { label: 'Module map', to: 'modules' },
  ] },
  { label: 'Marketing', icon: Megaphone, badge: 'approvals', items: [
    { label: 'Overview', to: 'marketing', badge: 'approvals' },
    { label: 'WhatsApp', to: 'whatsapp', badge: 'needs_you', also: ['whatsapp/new', 'whatsapp/bot', 'inbox'] },
    { label: 'Website', to: 'website', also: ['website-create', 'website-edit', 'website-forms', 'website-domain'] },
    { label: 'Social media', to: 'social' },
    { label: 'Google', to: 'google', badge: 'reviews' },
    { label: 'Ads', to: 'ads' },
    { label: 'Email', to: 'email' },
    { label: 'AI calls', to: 'ai-calls' },
    { label: 'AI training', to: 'ai-training' },
    { label: 'Audience', to: 'audience' },
    { label: 'Templates', to: 'templates' },
  ] },
  { label: 'Sales', icon: Users, items: [
    { label: 'Overview', to: 'sales' },
    { label: 'Leads', to: 'leads' },
    { label: 'Pipeline', to: 'pipeline' },
    { label: 'Contacts', to: 'contacts' },
    { label: 'Meetings', to: 'meetings' },
    { label: 'Quotes', to: 'quotes' },
    { label: 'Orders', to: 'orders' },
    { label: 'Lead sources', to: 'lead-sources' },
    { label: 'Targets', to: 'targets' },
  ] },
  { label: 'Tasks', icon: CheckSquare, items: [{ label: 'Tasks', to: 'tasks' }] },
  { label: 'HR', icon: UserCheck, items: [
    { label: 'Employees', to: 'hr' },
    { label: 'Attendance & leave', to: 'attendance' },
  ] },
  { label: 'Accounts', icon: IndianRupee, items: [
    { label: 'Overview', to: 'accounts' },
    { label: 'Invoices', to: 'invoices' },
    { label: 'CA review', to: 'ca-review' },
  ] },
  { label: 'Inventory', icon: Boxes, items: [
    { label: 'Stock', to: 'inventory' },
    { label: 'Purchase orders', to: 'purchase-orders' },
  ] },
  { label: 'Events', icon: CalendarDays, items: [{ label: 'Events', to: 'events' }] },
  { label: 'Requirements', icon: ClipboardList, items: [{ label: 'Requirements', to: 'requirements' }] },
  { label: 'Settings', icon: Settings, items: [
    { label: 'Integrations', to: 'settings' },
    { label: 'Team and roles', to: 'team' },
  ] },
];

// Clinics: no review requests, offers, projects, events, requirements or stock (board, "Clinics: how it works").
export const CLINIC_NAV: NavGroup[] = [
  { label: 'Home', icon: LayoutGrid, items: [{ label: 'Home', to: 'clinic' }] },
  { label: 'Today', icon: ClipboardCheck, items: [{ label: 'Today', to: 'clinic/today' }] },
  { label: 'Bookings', icon: CalendarDays, items: [{ label: 'Bookings', to: 'clinic/bookings' }] },
  { label: 'Patients', icon: HeartPulse, items: [{ label: 'Patients', to: 'clinic/patients', also: ['contacts'] }] },
  { label: 'Leads', icon: Users, items: [{ label: 'Leads', to: 'clinic/leads' }] },
  { label: 'Messages', icon: MessageCircle, items: [{ label: 'Messages', to: 'clinic/messages', also: ['inbox'] }] },
  { label: 'Marketing', icon: Megaphone, badge: 'approvals', items: [
    { label: 'Overview', to: 'marketing', badge: 'approvals' },
    { label: 'WhatsApp', to: 'whatsapp', badge: 'needs_you', also: ['whatsapp/new', 'whatsapp/bot'] },
    { label: 'Google', to: 'google', badge: 'reviews' },
    { label: 'Social media', to: 'social' },
    { label: 'Ads', to: 'ads' },
    { label: 'AI calls', to: 'ai-calls' },
    { label: 'AI training', to: 'ai-training' },
    { label: 'Audience', to: 'audience' },
    { label: 'Templates', to: 'templates' },
  ] },
  { label: 'Accounts', icon: IndianRupee, items: [
    { label: 'Overview', to: 'accounts' },
    { label: 'Invoices', to: 'invoices' },
    { label: 'CA review', to: 'ca-review' },
  ] },
  { label: 'Settings', icon: Settings, items: [
    { label: 'Doctors and timings', to: 'clinic/doctors' },
    { label: 'Staff and roles', to: 'team' },
    { label: 'Integrations', to: 'settings' },
  ] },
];

export const isClinic = (industry?: string) => industry === 'clinic';
export const navFor = (industry?: string) => (isClinic(industry) ? CLINIC_NAV : NAV);
