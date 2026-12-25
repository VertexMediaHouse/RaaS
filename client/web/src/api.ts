import { useCallback, useEffect, useState } from 'react';
import { BACKEND, DEMO, getToken, setDevToken, signOut, testMode } from './auth';

export type Tenant = { id: string; name: string; role: string; city: string; display_name: string; industry?: string };
export type Contact = { id: string; name: string; phone: string; email: string; lifecycle_stage: string; tags: string[]; created_at: string };
export type Conversation = {
  id: string; contact: string; contact_name: string; contact_phone: string; channel: string; channel_account?: string;
  status: string; last_message_at: string | null; last_preview: string; unread_count: number;
  contact_source?: string; ai_enabled?: boolean; urgent_at?: string | null; handover_reason?: '' | 'urgent' | 'staff';
  assignee_user_id?: string | null;
};
/** The chat needs a person: the AI handed it over, or someone paused the AI. */
export const needsHuman = (c: Conversation) => c.status !== 'closed' && (!!c.handover_reason || c.ai_enabled === false);
export type Message = { id: string; direction: 'in' | 'out'; body: string; status: string; created_at: string };
export type Stage = 'new' | 'contacted' | 'qualified' | 'won' | 'lost';
export type Deal = {
  id: string; contact: string; contact_name: string; contact_phone: string; title: string; stage: Stage;
  source: string; value_paise: number; qualified_at: string | null; updated_at: string;
};
export type TimelineEvent = { id: string; module: string; type: string; payload: Record<string, string>; occurred_at: string };
export type ResultRow = { module: string; metric: string; unit: string; total: number; last_30d: number; events: number };

let session: { tenant: Tenant; userId?: string; offline?: boolean; tenants?: Tenant[] } | null = null;
export const currentTenant = () => session?.tenant;
/** Every business this person can open (the sidebar switcher). */
export const allTenants = () => session?.tenants ?? (session ? [session.tenant] : []);
const SAVED = 'raas.tenant';
/** Open another business: remembered on this browser, then a reload so no page keeps the old tenant's data. */
export function switchTenant(id: string) {
  localStorage.setItem(SAVED, id);
  location.hash = '#/dashboard';
  location.reload();
}
const pick = (me: Me) => me.tenants.find((t) => t.id === localStorage.getItem(SAVED)) ?? me.tenants[0];
export const currentUserId = () => session?.userId;
export const isOfflineDemo = () => Boolean(session?.offline);

/** From GET /auth/me: the signed-in person and the businesses they can open. None = registration is not finished. */
export type Me = { user_id: string; name: string; phone: string; email: string; tenants: Tenant[] };
export type NewBusiness = { name: string; owner_name: string; industry: string; city: string; languages: string[] };

class ApiError extends Error {
  status: number;
  constructor(status: number, text: string) {
    super(`Request failed (${status}): ${text.slice(0, 200)}`);
    this.status = status;
  }
}

async function request<T>(path: string, init?: { method?: string; body?: unknown }, tenantId?: string): Promise<T> {
  const token = await getToken(); // none: the Google session cookie, if any, says who this is
  const res = await fetch(`${BACKEND}${path}`, {
    method: init?.method ?? 'GET',
    credentials: 'include',
    headers: { ...(token && { Authorization: `Bearer ${token}` }), 'Content-Type': 'application/json', ...(tenantId && { 'X-Tenant-ID': tenantId }) },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export function openTenant(tenant: Tenant, userId: string, tenants?: Tenant[]) {
  session = { tenant, userId, tenants };
  return tenant;
}

/** Who is signed in on this browser. `me` is null when signed out; `tenant` is missing until a business is registered. */
export async function restore(): Promise<{ me: Me | null; tenant?: Tenant }> {
  const token = await getToken();
  if (token === DEMO) return { me: null, tenant: await devLogin() };
  try {
    const me = await request<Me>('/auth/me');
    return { me, tenant: me.tenants.length ? openTenant(pick(me), me.user_id, me.tenants) : undefined };
  } catch (e) {
    const signedOut = e instanceof ApiError && e.status === 401;
    if (!signedOut && (token || !testMode)) throw e; // test mode without a server: the login page still opens the demo
    if (signedOut && token) await signOut();
    return { me: null };
  }
}

/** Registration step 2: the signed-in person becomes the owner of a new business. */
export async function createBusiness(body: NewBusiness): Promise<Tenant> {
  const t = await request<{ id: string; name: string; city: string }>('/api/tenants', { method: 'POST', body });
  return { id: t.id, name: t.name, city: t.city, role: 'owner', display_name: body.owner_name, industry: body.industry };
}

/** Test mode: open the seeded demo business, or the offline demo if the API is unreachable. */
export async function devLogin(): Promise<Tenant> {
  try {
    const res = await fetch(`${BACKEND}/api/dev/token`, { method: 'POST' });
    if (res.ok) {
      setDevToken((await res.json()).access_token);
      const me = await request<Me>('/auth/me');
      if (me.tenants.length) return openTenant(pick(me), me.user_id, me.tenants);
    }
  } catch {
    // Backend not running; fall back to demo tenant so UI remains interactive.
  }
  setDevToken(DEMO);
  session = { tenant: { id: 'demo-nova', name: 'Nova Enterprises', city: 'Ahmedabad', role: 'owner', display_name: 'Rakesh Patel' }, offline: true };
  return session.tenant;
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  if (!session) throw new Error('Not signed in');
  if (session.offline) throw new Error('Offline demo mode');
  try {
    return await request<T>(`/api${path}`, init, session.tenant.id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) await logout(); // the session ended: back to the login page
    throw e;
  }
}

export async function logout() {
  await signOut();
  location.reload();
}

/** GET a path; `reload` refetches. pollMs keeps it fresh (inbox). */
export function useApi<T>(path: string | null, pollMs?: number) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const reload = useCallback(() => {
    if (!path) return Promise.resolve();
    return api<T>(path).then((d) => { setData(d); setError(undefined); }, (e: Error) => setError(e.message));
  }, [path]);
  useEffect(() => {
    setData(undefined);
    reload();
    if (!pollMs) return;
    const t = setInterval(reload, pollMs);
    return () => clearInterval(t);
  }, [reload, pollMs]);
  return { data, error, reload, loading: !data && !error };
}

/** A paginated list endpoint ({next, previous, results}); first page only. Pass ?limit= (max 500) for more. */
export function useList<T>(path: string | null, pollMs?: number) {
  const q = useApi<{ results: T[] }>(path, pollMs);
  return { ...q, data: q.data?.results };
}

export type DailyPoint = { day: string; value: number };
export type ResultEntry = {
  id: string; module: string; metric: string; value: number; unit: string; status: string; occurred_at: string;
  contact: string | null; contact_name: string | null; source: { type: string; payload: Record<string, string> };
};
export type Member = { id: string; user_id: string; display_name: string; email: string; role: string; status: string };
export type Activity = TimelineEvent & { contact: string | null; contact_name: string | null };

/** GET /marketing/summary: numbers for ?from=&to= (default this month). Rates are percent; null when nothing was sent. */
export type MarketingSummary = {
  from: string; to: string;
  leads: { total: number; by_channel: Record<string, number> };
  qualified: { total: number; by_channel: Record<string, number> };
  spend_paise: { total: number; by_channel: Record<string, number> };
  cost_per_lead_paise: number | null;
  revenue_paise?: { total: number; by_channel: Record<string, number> };
  website: { enquiries: number };
  calls: { made: number; received: number; connected: number; meetings: number; minutes: number };
  email: { sent: number; open_rate: number | null; reply_rate: number | null };
  social: { posts: Record<string, number> };
  reviews: { count: number; avg_rating: number | null; unreplied: number };
  waiting_approval: { campaigns: number; posts: number; reviews: number; ads: number };
  needs_you: number;
};
export type ChannelAccount = { id: string; channel: string; display_name: string; display_phone: string; status: string };
export type Campaign = {
  id: string; kind: string; name: string; channel_account: string; channel: string; template: string | null; subject: string;
  body: string; segment: string | null; status: 'draft' | 'scheduled' | 'sending' | 'done' | 'cancelled'; scheduled_at: string | null;
  counts: { recipients?: number; skipped_no_consent?: number; opted_out?: number; demo?: boolean }; created_at: string;
};
export type SegmentFilter = { lifecycle_stage?: string[]; source?: string[]; tags?: string[]; language?: string };
export type Segment = { id: string; name: string; filter: SegmentFilter };
export type Audience = { contacts: number; agreed: number; opted_out: number };
export type Template = {
  id: string; channel_account: string; name: string; language: string; category: string; body: string; variables: string[];
  provider_status: 'draft' | 'pending' | 'approved' | 'rejected'; dlt_template_id: string;
};
export type Agent = {
  id: string; kind: 'chat' | 'voice'; channel_account: string | null; name: string; instructions: string; knowledge: string;
  tone: string; language: string; handover_rules: Record<string, unknown>; enabled: boolean;
};
/** Save an agent's changes; with no agent yet, make one from `create` plus the changes. */
export const saveAgent = (agent: Agent | undefined, patch: Partial<Agent>, create: Partial<Agent>) => (agent
  ? api<Agent>(`/marketing/agents/${agent.id}`, { method: 'PATCH', body: patch })
  : api<Agent>('/marketing/agents', { method: 'POST', body: { ...create, ...patch } }));
/** A lead or contact source -> its channel, as the server's source_channel: marketing:whatsapp -> whatsapp, site:x -> website. */
export const sourceChannel = (source?: string) => {
  const [kind, rest] = (source || 'unknown').split(':', 2);
  return kind === 'marketing' ? rest : kind === 'site' ? 'website' : kind;
};
