// Who is signed in. Phone: Supabase Auth sends the code and keeps the session; Django verifies its JWT.
// Google: Django runs the whole flow and keeps the session in an httpOnly cookie, which this code cannot see.
// Docs: https://supabase.com/docs/guides/auth/phone-login
import { AuthClient, type AuthError } from '@supabase/auth-js';

/** Empty in dev: Vite proxies /api and /auth. */
export const BACKEND = import.meta.env.VITE_BACKEND_URL ?? '';
export const GOOGLE_LOGIN = `${BACKEND}/auth/google`;

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const supabase = url && key
  ? new AuthClient({ url: `${url}/auth/v1`, headers: { apikey: key }, storageKey: 'raas.auth', autoRefreshToken: true, persistSession: true, detectSessionInUrl: false })
  : null;

/** No Supabase project configured: no message is sent, the dev server accepts TEST_CODE, and the demo can be opened. */
export const testMode = !supabase;
export const TEST_CODE = '123456';
export const DEMO = 'demo';
const DEV_KEY = 'raas.dev-token'; // test mode only: a token from /api/dev/token, or DEMO

export type AuthProblem = 'badPhone' | 'wrongCode' | 'tooMany' | 'sendFailed' | 'googleFailed' | 'noServer';
export class AuthFailure extends Error {
  problem: AuthProblem;
  constructor(problem: AuthProblem) {
    super(problem);
    this.problem = problem;
  }
}

const failure = (e: AuthError, otherwise: AuthProblem) =>
  new AuthFailure(e.status === 429 ? 'tooMany' : !e.status || e.status >= 500 ? 'noServer' : otherwise);

/** E.164 for an Indian mobile typed in any usual way, else null. */
export function indianMobile(raw: string) {
  const digits = raw.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}
export const showPhone = (e164: string) => e164.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2');

export async function sendCode(phone: string, channel: 'whatsapp' | 'sms') {
  if (!supabase) return;
  const { error } = await supabase.signInWithOtp({ phone, options: { channel } });
  if (error) throw failure(error, 'sendFailed');
}

export async function verifyCode(phone: string, code: string) {
  if (supabase) {
    const { error } = await supabase.verifyOtp({ phone, token: code, type: 'sms' }); // 'sms' covers WhatsApp codes too
    if (error) throw failure(error, 'wrongCode');
    return;
  }
  const res = await fetch(`${BACKEND}/api/dev/token`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, code }) });
  if (!res.ok) throw new AuthFailure(res.status === 400 ? 'wrongCode' : 'noServer');
  setDevToken((await res.json()).access_token);
}

export const setDevToken = (token: string) => localStorage.setItem(DEV_KEY, token);

/** A current access token (refreshed when needed), or null when signed out or signed in with Google. */
export async function getToken(): Promise<string | null> {
  if (!supabase) return localStorage.getItem(DEV_KEY);
  return (await supabase.getSession()).data.session?.access_token ?? null;
}

export async function signOut() {
  localStorage.removeItem(DEV_KEY);
  await supabase?.signOut({ scope: 'local' }); // this device only
  // Server down: the cookie stays, and the page shows that instead of a false "logged out".
  await fetch(`${BACKEND}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
}
