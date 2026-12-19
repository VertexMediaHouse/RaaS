import { useCallback, useEffect, useState } from 'react';

export type Tenant = { id: string; name: string; role: string };
export type Contact = { id: string; name: string; phone: string; email: string; lifecycle_stage: string; tags: string[]; created_at: string };
export type Conversation = {
  id: string; contact: string; contact_name: string; contact_phone: string; channel: string;
  status: string; last_message_at: string | null; last_preview: string; unread_count: number;
};
export type Message = { id: string; direction: 'in' | 'out'; body: string; status: string; created_at: string };
export type Stage = 'new' | 'contacted' | 'qualified' | 'won' | 'lost';
export type Deal = {
  id: string; contact: string; contact_name: string; contact_phone: string; title: string; stage: Stage;
  source: string; value_paise: number; qualified_at: string | null; updated_at: string;
};
export type TimelineEvent = { id: string; module: string; type: string; payload: Record<string, string>; occurred_at: string };
export type ResultRow = { module: string; metric: string; unit: string; total: number; last_30d: number; events: number };

let session: { token: string; tenant: Tenant; userId?: string; offline?: boolean } | null = null;
export const currentTenant = () => session?.tenant;
export const currentUserId = () => session?.userId;
export const isOfflineDemo = () => Boolean(session?.offline);

/** Local dev: get a token for the seeded demo user, or fall back to offline demo mode if API is unreachable. */
export async function devLogin(): Promise<Tenant> {
  try {
    const res = await fetch('/api/dev/token', { method: 'POST' });
    if (res.ok) {
      const { access_token } = await res.json();
      const me = await fetch('/api/me', { headers: { Authorization: `Bearer ${access_token}` } }).then((r) => r.json());
      if (me.tenants?.length) {
        session = { token: access_token, tenant: me.tenants[0], userId: me.user_id };
        return session.tenant;
      }
    }
  } catch {
    // Backend not running; fall back to demo tenant so UI remains interactive.
  }
  session = { token: 'demo', tenant: { id: 'demo-nova', name: 'Nova Enterprises', role: 'owner' }, offline: true };
  return session.tenant;
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  if (!session) throw new Error('Not signed in');
  if (session.offline) throw new Error('Offline demo mode');
  const res = await fetch(`/api${path}`, {
    method: init?.method ?? 'GET',
    headers: { Authorization: `Bearer ${session.token}`, 'X-Tenant-ID': session.tenant.id, 'Content-Type': 'application/json' },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) throw new Error(`Request failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return (res.status === 204 ? undefined : await res.json()) as T;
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
  website: { enquiries: number };
  calls: { made: number; received: number; connected: number; meetings: number; minutes: number };
  email: { sent: number; open_rate: number | null; reply_rate: number | null };
  social: { posts: Record<string, number> };
  reviews: { count: number; avg_rating: number | null; unreplied: number };
  waiting_approval: { campaigns: number; posts: number; reviews: number };
};
export type ChannelAccount = { id: string; channel: string; display_name: string; display_phone: string; status: string };
