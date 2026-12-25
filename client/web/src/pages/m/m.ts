/** Clinic phone app (#/m/...): routes and the pure rules its screens share. Plan: docs/plans/2026-12-23-clinic-mobile.md */
import type { Deal } from '../../api';

/** "#/m/patient/abc?tab=bills" -> { parts: ['patient', 'abc'], q: URLSearchParams }. Home is parts = []. */
export function parse(hash: string) {
  const [path, query = ''] = hash.replace(/^#\/?m\/?/, '').split('?');
  return { parts: path.split('/').filter(Boolean), q: new URLSearchParams(query) };
}
export const isMobileHash = (hash: string) => /^#\/m(\/|\?|$)/.test(hash);
export const go = (to: string) => { location.hash = `#/m${to ? `/${to}` : ''}`; };

/** Lead heat: the AI score when set, else how recent: today hot, within 3 days warm, older cold. */
export function heat(d: Pick<Deal, 'updated_at'> & { score?: string }, now = Date.now()): 'hot' | 'warm' | 'cold' {
  if (d.score === 'hot' || d.score === 'warm' || d.score === 'cold') return d.score;
  const days = (now - new Date(d.updated_at).getTime()) / 86_400_000;
  return days < 1 ? 'hot' : days < 3 ? 'warm' : 'cold';
}

const CHANNEL: Record<string, string> = {
  whatsapp: 'WhatsApp', google_ads: 'Google', google_business: 'Google', google: 'Google', instagram: 'Instagram',
  facebook: 'Facebook', walk_in: 'Walk-in', call: 'Call', website: 'Website', front_desk: 'Front desk',
};
/** "marketing:google_ads" -> "Google"; "clinic:walk_in" -> "Walk-in". */
export const channelOf = (source: string) => CHANNEL[source.split(':').at(-1) ?? ''] ?? 'Other';

/** One bill line: rate x qty, GST on top. GST in basis points (1800 = 18%). Rounded per line, as sales does. */
export type BillLine = { item: string; name: string; rate_paise: number; qty: number; gst_rate_bp: number };
export function billTotals(lines: BillLine[]) {
  const taxable = lines.reduce((s, l) => s + l.rate_paise * l.qty, 0);
  const tax = lines.reduce((s, l) => s + Math.round((l.rate_paise * l.qty * l.gst_rate_bp) / 10000), 0);
  return { taxable, tax, total: taxable + tax };
}

export const MIN_BUDGET: Record<string, number> = { google_ads: 6_000_00, instagram: 10_000_00 };
export const BUDGETS: Record<string, number[]> = { google_ads: [6_000_00, 10_000_00, 15_000_00], instagram: [10_000_00, 15_000_00, 25_000_00] };
export const FEE_BP = 1500; // RaaS fee: 15% of the ad budget
/**
 * Rough enquiries a month for a budget. ponytail: fixed guess of ₹300 to ₹600 per enquiry, shown as a guess; swap for the
 * clinic's own cost per lead once an ad has run a month.
 */
export const forecast = (budget: number) => ({ low: Math.floor(budget / 600_00), high: Math.floor(budget / 300_00) });

/** The 8 steps of clinic setup, each done or not, from what the API already holds. */
export type SetupFacts = {
  address: boolean; doctors: number; timings: number; fees: number; whatsapp: boolean; google: boolean; patients: number; followUps: number;
};
export const setupSteps = (f: SetupFacts) => [
  { key: 'clinic', label: 'Clinic name and address', done: f.address, to: '#/settings' },
  { key: 'doctors', label: 'Add your doctors', done: f.doctors > 0, to: '#/clinic/doctors' },
  { key: 'timings', label: 'Set OPD timings', done: f.timings > 0, to: '#/clinic/doctors' },
  { key: 'fees', label: 'Consultation fees', done: f.fees > 0, to: '#/clinic/doctors' },
  { key: 'whatsapp', label: 'Connect WhatsApp', done: f.whatsapp, to: '#/whatsapp' },
  { key: 'google', label: 'Connect Google profile', done: f.google, to: '#/google' },
  { key: 'patients', label: 'Add your patients', done: f.patients > 0, to: '#/m/patients' },
  { key: 'followups', label: 'Switch on follow-ups', done: f.followUps > 0, to: '#/m/followups' },
];

/** Words that stopped the AI on a chat, as found in the patient's messages (same lists as the server). */
export const URGENT_WORDS = ['swelling', 'bleeding', 'severe pain', 'breathing', 'accident', 'faint', 'unconscious', 'chest pain'];
export const foundUrgent = (texts: string[]) => URGENT_WORDS.filter((w) => texts.some((t) => t.toLowerCase().includes(w)));
