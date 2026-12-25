/** Clinics: the shapes and pure rules the clinic screens share. Plan: docs/plans/2026-12-23-clinics.md */
import { date, inr, time } from '../../format';

export type VisitStatus = 'booked' | 'confirmed' | 'checked_in' | 'in_progress' | 'completed' | 'no_show' | 'cancelled';
/** A booking.attendee: one patient's visit. `resource` is the doctor. */
export type Visit = {
  id: string; contact: string; contact_name: string; contact_phone: string; status: VisitStatus;
  starts_at: string; service: string; resource: string; source: string; notes: string;
};
/** A sales order made for a visit (ref_type booking.attendee, ref_id = visit id). */
export type Bill = {
  id: string; number: string; contact: string | null; contact_name: string | null; ref_id: string | null; status: string;
  payment_status: 'unpaid' | 'partial' | 'paid'; total_paise: number; paid_paise: number; created_at: string;
};
export type Consent = { id: string; contact: string; channel: string; status: 'opted_in' | 'opted_out'; captured_at: string };
export type Hours = { id: string; resource: string; weekday: number; start_time: string; end_time: string };
export type Doctor = {
  id: string; name: string; user_id: string | null;
  service?: { id: string; item: string; duration_min: number; resource_ids: string[] };
  item?: { id: string; name: string; sale_price_paise: number };
  hours: Hours[];
};
export type Patient = { id: string; name: string; phone: string; custom?: { dob?: string; gender?: string } };

export const STATUS_LABEL: Record<VisitStatus, string> = {
  booked: 'Booked', confirmed: 'Confirmed', checked_in: 'Waiting', in_progress: 'With doctor',
  completed: 'Done', no_show: 'No-show', cancelled: 'Cancelled',
};
export const LIVE: VisitStatus[] = ['booked', 'confirmed', 'checked_in', 'in_progress', 'completed'];

const byTime = (a: Visit, b: Visit) => a.starts_at.localeCompare(b.starts_at);

/** The front desk's board: who is coming, waiting, with the doctor, done, missed. Each in appointment order. */
export function queue(visits: Visit[]) {
  const of = (...s: VisitStatus[]) => visits.filter((v) => s.includes(v.status)).sort(byTime);
  return { coming: of('booked', 'confirmed'), waiting: of('checked_in'), withDoctor: of('in_progress'), done: of('completed'), missed: of('no_show') };
}

/** Token numbers: each doctor's visits of the day, in appointment order, cancelled ones left out. */
export function tokens(visits: Visit[]): Record<string, number> {
  const out: Record<string, number> = {};
  const next: Record<string, number> = {};
  for (const v of visits.filter((x) => x.status !== 'cancelled').sort(byTime)) out[v.id] = next[v.resource] = (next[v.resource] ?? 0) + 1;
  return out;
}

/** The current WhatsApp answer per patient. Rows come latest first, so the first row seen wins. */
export function latestConsent(rows: Consent[]): Record<string, Consent['status']> {
  const out: Record<string, Consent['status']> = {};
  for (const r of rows) out[r.contact] ??= r.status;
  return out;
}

/** WhatsApp click-to-chat: opens the chat with the text filled in; staff press send. Number: digits only, with country code. */
export const waLink = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

export function age(dob?: string, now = new Date()): number | null {
  const m = dob && /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const before = now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d);
  return now.getFullYear() - y - (before ? 1 : 0);
}

/** YYYY-MM-DD in the browser's time zone (the API's ?from=&to= and ?date= are local days). */
export const localDay = (d = new Date()) => {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
};
export const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00`);
  d.setDate(d.getDate() + n);
  return localDay(d);
};

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** "Mon–Sat · 10:00–13:00, 17:00–20:00"; days with other hours are listed apart. */
export function hoursLabel(hours: Hours[]) {
  if (!hours.length) return 'No timings yet';
  const byDay = new Map<string, number[]>();
  for (let d = 0; d < 7; d++) {
    const spans = hours.filter((h) => h.weekday === d).sort((a, b) => a.start_time.localeCompare(b.start_time))
      .map((h) => `${h.start_time.slice(0, 5)}–${h.end_time.slice(0, 5)}`).join(', ');
    if (spans) byDay.set(spans, [...(byDay.get(spans) ?? []), d]);
  }
  const days = (ds: number[]) => {
    const run = ds.every((d, i) => i === 0 || d === ds[i - 1] + 1);
    return run && ds.length > 2 ? `${WEEKDAYS[ds[0]]}–${WEEKDAYS[ds.at(-1)!]}` : ds.map((d) => WEEKDAYS[d]).join(', ');
  };
  return [...byDay].map(([spans, ds]) => `${days(ds)} · ${spans}`).join('; ');
}

/** Ready messages. No offers or discounts: clinics may not advertise them (board, "Clinics: how it works"). */
export const MESSAGES = {
  reminder: (clinic: string, v: Visit, doctor: string) =>
    `Namaste ${v.contact_name}, a reminder of your visit with ${doctor} at ${clinic} on ${date(v.starts_at)} at ${time(v.starts_at)}. Reply here if you need to change it.`,
  receipt: (clinic: string, name: string, bill: Bill, mode: string) =>
    `${clinic}\nReceipt ${bill.number}\n${name}: ${inr(bill.paid_paise)} received${mode ? ` by ${mode.toUpperCase()}` : ''} on ${date(bill.created_at)}. Thank you.`,
  due: (clinic: string, name: string, bill: Bill) =>
    `Namaste ${name}, ${inr(bill.total_paise - bill.paid_paise)} is due at ${clinic} for bill ${bill.number}. You can pay at the front desk on your next visit.`,
  followUp: (clinic: string, name: string, doctor: string) =>
    `Namaste ${name}, ${doctor} asked us to book your follow-up visit at ${clinic}. Reply with a day and time that suits you.`,
};
