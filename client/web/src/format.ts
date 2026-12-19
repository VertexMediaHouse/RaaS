const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrCompactFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 });
const dateFmt = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const shortDateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

/** Money is stored as integer paise. */
export const inr = (paise: number) => inrFmt.format(paise / 100);
/** ₹1.8L style, for summaries. */
export const inrCompact = (paise: number) => inrCompactFmt.format(paise / 100);
export const date = (iso: string) => dateFmt.format(new Date(iso));
export const shortDate = (iso: string) => shortDateFmt.format(new Date(iso));
export const time = (iso: string) => timeFmt.format(new Date(iso));

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
/** Time for today, date otherwise. */
export const when = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return sameDay(d, new Date()) ? timeFmt.format(d) : shortDateFmt.format(d);
};
/** "Today", "Yesterday" or a date: chat separators. */
export const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const y = new Date(); y.setDate(y.getDate() - 1);
  return sameDay(d, new Date()) ? 'Today' : sameDay(d, y) ? 'Yesterday' : dateFmt.format(d);
};
/** How long ago, short: 5m, 3h, 2d. */
export const ago = (iso?: string | null) => {
  if (!iso) return '';
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
};
export const initials = (name: string) =>
  name.replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '#';
