import {
  Boxes,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  IndianRupee,
  LayoutGrid,
  type LucideIcon,
  Megaphone,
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
  ...Generated,
};

export type NavItem = { label: string; to: string; badge?: string; also?: string[] };
export type NavGroup = { label: string; icon: LucideIcon; badge?: string; items: NavItem[] };

// Sidebar, as in the designs. `also`: routes that keep the item highlighted.
export const NAV: NavGroup[] = [
  { label: 'Dashboard', icon: LayoutGrid, items: [
    { label: 'Overview', to: 'dashboard' },
    { label: 'Monthly report', to: 'monthly-report' },
    { label: 'Module map', to: 'modules' },
  ] },
  { label: 'Marketing', icon: Megaphone, badge: '6', items: [
    { label: 'Overview', to: 'marketing' },
    { label: 'WhatsApp', to: 'whatsapp', badge: '2', also: ['whatsapp/new', 'inbox'] },
    { label: 'Website', to: 'website', also: ['website-create', 'website-edit', 'website-forms', 'website-domain'] },
    { label: 'Social media', to: 'social' },
    { label: 'Google', to: 'google', badge: '1' },
    { label: 'Email', to: 'email' },
    { label: 'AI calls', to: 'ai-calls' },
  ] },
  { label: 'Sales', icon: Users, items: [
    { label: 'Overview', to: 'sales' },
    { label: 'Leads', to: 'leads', badge: '286' },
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
    { label: 'CA review', to: 'ca-review', badge: '4' },
  ] },
  { label: 'Inventory', icon: Boxes, items: [
    { label: 'Stock', to: 'inventory', badge: '6' },
    { label: 'Purchase orders', to: 'purchase-orders' },
  ] },
  { label: 'Events', icon: CalendarDays, items: [{ label: 'Events', to: 'events' }] },
  { label: 'Requirements', icon: ClipboardList, items: [{ label: 'Requirements', to: 'requirements' }] },
  { label: 'Settings', icon: Settings, items: [
    { label: 'Integrations', to: 'settings' },
    { label: 'Team and roles', to: 'team' },
  ] },
];
