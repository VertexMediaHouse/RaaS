/**
 * Makes the generated design screens usable while they still show the designs' sample data.
 *
 * One click handler per page reads what was clicked from the markup: tabs (aria-pressed / role=tab), switches
 * (role=switch), filter chips, table rows, cards and button labels. It changes only that page's DOM. React leaves
 * those changes alone because the generated pages have no state of their own. Nothing is saved: a reload brings the
 * sample data back. When a page is rewritten on the API (like Tasks), this layer goes with it.
 */
import { type FormEvent, type MouseEvent as ReactMouseEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { initials } from './format';
import { DemoStrip, Field, Modal, btn, inputCls } from './ui';

type Kind = 'text' | 'date' | 'number' | 'tel' | 'email' | 'textarea' | 'select';
export type Spec = { label: string; type?: Kind; options?: string[]; value?: string; required?: boolean };
type Form = {
  title: string; fields: Spec[]; submit?: string; body?: ReactNode;
  save: (v: string[]) => void; danger?: { label: string; run: () => void };
};
type Pop = { x: number; y: number; title: string; type: 'list' | 'date' | 'month' | 'text'; options?: string[]; pick: (v: string | null) => void };
type Slot = { node: Text; col: number; label: string; options: string[]; pill: boolean; date: boolean };

/** What was done on the demo screens this session; Settings > Audit log shows it. */
export const activity: { at: Date; page: string; what: string }[] = [];

const TONES = {
  good: ['#E4F2EA', '#1B6B43'], bad: ['#FDE7E2', '#A42C16'], plain: ['#EFEDEA', '#4A4641'],
} as const;
const GOOD = /approved|paid|done|present|connected|live|won|sent|registered|delivered|received|active/i;
const BAD = /rejected|overdue|absent|lost|cancel|failed|disconnected|not connected/i;

export const clean = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim();
const labelOf = (b: Element) => clean(b.getAttribute('aria-label') || b.textContent);
const DAY = /^\d{1,2} [A-Z][a-z]{2,3}$/;
/** "16 Dec" <-> "2026-12-16" for native date inputs. */
export const toIso = (dayMonth: string, year = new Date().getFullYear()) => {
  const d = new Date(`${dayMonth} ${year}`);
  return Number.isNaN(d.getTime()) ? '' : `${year}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fromIso = (iso: string) => (iso ? new Date(`${iso}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');

/** Visible text nodes of an element, outside buttons and icons. */
export function texts(el: Element): Text[] {
  const out: Text[] = [];
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (clean(n.nodeValue) && !n.parentElement?.closest('button, svg, select, option') ? 1 : 2),
  });
  while (walk.nextNode()) out.push(walk.currentNode as Text);
  return out;
}
const isAvatar = (t: Text) => /^[A-Z]{1,3}$/.test(clean(t.nodeValue)) && !!t.parentElement?.style.width;
const isPill = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLElement && el.tagName === 'SPAN' && el.style.borderRadius === '999px' && !!el.style.padding;
const tone = (el: HTMLElement, t: keyof typeof TONES) => { [el.style.background, el.style.color] = TONES[t]; };

const headers = (t: HTMLTableElement) => Array.from(t.tHead?.rows[0]?.cells ?? [], (c) => clean(c.textContent));
const bodyRows = (t: HTMLTableElement) => Array.from(t.tBodies[0]?.rows ?? []);
const mainText = (cell?: Element) => (cell ? clean(texts(cell).find((n) => !isAvatar(n))?.nodeValue) : '');
const visible = (el: Element) => (el as HTMLElement).style.display !== 'none';

/** The table a button works on: the one in its section, else the biggest on the page. */
function tableFor(b: Element, root: Element) {
  const near = b.closest('section')?.querySelector('table');
  if (near) return near;
  return Array.from(root.querySelectorAll('table')).sort((a, z) => bodyRows(z).length - bodyRows(a).length)[0] ?? null;
}
/** The biggest list of look-alike cards (same tag, same style) under an element, for pages without a table. */
function cardList(scope: Element): Element | null {
  let best: Element | null = null;
  let score = 0;
  for (const el of Array.from(scope.querySelectorAll('*'))) {
    const kids = Array.from(el.children);
    const style = kids[0]?.getAttribute('style');
    const same = kids.filter((k) => k.tagName === kids[0].tagName && k.getAttribute('style') === style).length;
    const size = clean(el.textContent).length;
    if (same >= 3 && same * 2 >= kids.length && size > score && el.querySelector('button, input')) { best = el; score = size; }
  }
  return best;
}
const itemsOf = (scope: Element) => (scope instanceof HTMLTableElement ? bodyRows(scope) : Array.from(scope.children));

/** The row or card a button or checkbox belongs to. */
function itemOf(el: Element, root: Element): Element | null {
  const tagged = el.closest('tr, article, li');
  if (tagged && root.contains(tagged)) return tagged;
  for (let a = el.parentElement; a && a !== root && a.parentElement; a = a.parentElement) {
    const style = a.getAttribute('style');
    if (Array.from(a.parentElement.children).some((s) => s !== a && s.tagName === a.tagName && s.getAttribute('style') === style)) return a;
  }
  return null;
}

/** One editable field per visible text of a row (labelled by its column) or card. */
function slotsOf(item: Element, table: HTMLTableElement | null): Slot[] {
  const slot = (node: Text, col: number, label: string, options: string[]): Slot =>
    ({ node, col, label, options, pill: isPill(node.parentElement), date: DAY.test(clean(node.nodeValue)) });
  if (!table || !(item instanceof HTMLTableRowElement)) {
    return texts(item).filter((n) => !isAvatar(n)).map((n, i) => slot(n, i, i ? `Line ${i + 1}` : 'Title', []));
  }
  const heads = headers(table);
  return Array.from(item.cells).flatMap((cell, col) => {
    const head = heads[col] || `Column ${col + 1}`;
    return texts(cell).filter((n) => !isAvatar(n)).map((n, k) => {
      const seen = bodyRows(table).map((r) => clean(texts(r.cells[col] ?? r).filter((x) => !isAvatar(x))[k]?.nodeValue));
      return slot(n, col, k ? `${head} · detail${k > 1 ? ` ${k}` : ''}` : head, [...new Set(seen.filter(Boolean))].slice(0, 30));
    });
  });
}
const specOf = (s: Slot, blank: boolean): Spec => {
  const v = blank ? '' : clean(s.node.nodeValue);
  return s.date ? { label: s.label, type: 'date', value: blank ? '' : toIso(v) } : { label: s.label, value: v, options: s.options };
};
/** Write form values into a row or card; pills take the colour of a same-named pill in the table. */
function fill(item: Element, slots: Slot[], values: string[], table: HTMLTableElement | null) {
  slots.forEach((s, i) => {
    const v = s.date ? fromIso(values[i]) : values[i];
    s.node.nodeValue = v;
    const pill = s.node.parentElement;
    if (!s.pill || !isPill(pill)) return;
    const twin = table && Array.from(table.querySelectorAll('span')).find((p) => p !== pill && isPill(p) && clean(p.textContent) === v);
    if (twin) pill.setAttribute('style', twin.getAttribute('style') ?? '');
    else tone(pill, GOOD.test(v) ? 'good' : BAD.test(v) ? 'bad' : 'plain');
  });
  const all = texts(item);
  all.forEach((n, i) => {
    const next = all.slice(i + 1).find((x) => !isAvatar(x));
    if (isAvatar(n) && next) n.nodeValue = initials(clean(next.nodeValue));
  });
}
/** A row or card's name: its first bold text that is not a pill or avatar, else its first text. */
export function nameOf(item: Element | null) {
  const list = item ? texts(item).filter((n) => !isAvatar(n) && !isPill(n.parentElement)) : [];
  const bold = list.find((n) => Number(n.parentElement?.style.fontWeight) >= 600 || /^H\d$|^TH$/.test(n.parentElement?.tagName ?? ''));
  return clean((bold ?? list[0])?.nodeValue);
}
/** Set a row or card's status pill, if it has one. */
function setStatus(item: Element | null, text: string) {
  const pill = item && Array.from(item.querySelectorAll('span')).find(isPill);
  if (!pill) return;
  texts(pill).forEach((n, i) => { n.nodeValue = i ? '' : text; });
  if (!texts(pill).length) pill.textContent = text;
  tone(pill, GOOD.test(text) ? 'good' : BAD.test(text) ? 'bad' : 'plain');
}
/** Show a button as done: new label, no longer clickable. */
function settle(b: HTMLButtonElement, text: string) {
  b.textContent = text;
  b.disabled = true;
  b.style.opacity = '0.6';
  b.style.cursor = 'default';
}
function flash(el: Element) {
  const h = el as HTMLElement;
  h.style.transition = 'background-color 1.2s';
  h.style.backgroundColor = '#FFF3D6';
  setTimeout(() => { h.style.backgroundColor = ''; }, 1200);
}
function download(name: string, csv: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv' }));
  a.download = `${name}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
export const csvOf = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
export function parseCsv(text: string) {
  return text.split(/\r?\n/).filter((l) => l.trim()).map((l) =>
    Array.from(l.matchAll(/("([^"]|"")*"|[^,]*)(,|$)/g), (m) => m[1].replace(/^"|"$/g, '').replace(/""/g, '"').trim()).slice(0, -1));
}

/** Toast text for buttons that only need to say what happened. Outside channels are not connected: say so. */
const SAY: Record<string, string> = {
  'make live': 'Your website is live (demo: nothing was published).',
  'open site': 'The site opens on your domain once it is published.',
  preview: 'Preview opens once the site is published.',
  post: 'Posted to Google Business Profile (demo: nothing was posted).',
  'payroll sync': 'Payroll synced with attendance for this month.',
  'check details': 'Details look complete.',
  'connect with godaddy': 'GoDaddy connection is not set up yet (to verify).',
  compare: 'Comparing the quotes you received.',
  'price list': 'Price list: open Inventory > Items to change prices.',
  'mark all read': 'All alerts marked read.',
  account: 'Signed in as the owner.',
  rp: 'Signed in as the owner.',
  'my events': 'Events you registered for are marked Registered.',
  'edit website': 'Opening the editor.',
};

type Ctx = { b: HTMLButtonElement; label: string; item: Element | null; root: HTMLElement; table: HTMLTableElement | null };

/** `note`: say on the page that it shows the design's sample data (off inside the phone frames of the mobile preview). */
export function Mock({ className, children, note = true }: { className: string; children: ReactNode; note?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<(Form & { key: number }) | null>(null);
  const [pop, setPop] = useState<Pop | null>(null);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const undo = useRef<(() => void)[]>([]);
  const filters = useRef(new WeakMap<Element, Map<string, (row: Element) => boolean>>());

  const page = () => clean(ref.current?.querySelector('h1')?.textContent) || document.title;
  const say = (text: string) => {
    activity.unshift({ at: new Date(), page: page(), what: text });
    setToast({ text, key: Date.now() });
  };
  const open = (f: Form) => setForm({ ...f, key: Date.now() });
  const pickFiles = (accept: string, then: (files: File[]) => void) => {
    const input = file.current!;
    input.accept = accept;
    input.value = '';
    input.onchange = () => then(Array.from(input.files ?? []));
    input.click();
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  // Divs drawn as text boxes become typeable.
  useEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>('div').forEach((d) => {
      if (!d.children.length && d.style.minHeight && d.style.border.startsWith('1px') && clean(d.textContent)) d.contentEditable = 'true';
    });
  }, []);

  function applyFilters(scope: Element) {
    const tests = [...(filters.current.get(scope)?.values() ?? [])];
    itemsOf(scope).forEach((row) => { (row as HTMLElement).style.display = tests.every((t) => t(row)) ? '' : 'none'; });
  }

  function chip(b: HTMLButtonElement, root: HTMLElement) {
    const name = clean(b.querySelector('span')?.textContent);
    const valueNode = Array.from(b.childNodes).find((n): n is Text => n.nodeType === 3 && !!clean(n.nodeValue));
    const table = tableFor(b, root);
    const col = table ? headers(table).findIndex((h) => h.toLowerCase().startsWith(name.toLowerCase())) : -1;
    const scope = table ?? cardList(root);
    if (!scope) return say(`Nothing to filter by ${name.toLowerCase()} on this screen.`);
    const type = col >= 0 ? 'list' : /month/i.test(name) ? 'month' : /date|created|when|due|day/i.test(name) ? 'date' : 'text';
    const options = col >= 0 ? [...new Set(bodyRows(table!).map((r) => mainText(r.cells[col])).filter(Boolean))] : undefined;
    const r = b.getBoundingClientRect();
    setPop({
      x: Math.min(r.left, window.innerWidth - 280), y: r.bottom + 6, title: name, type, options,
      pick: (v) => {
        setPop(null);
        const map = filters.current.get(scope) ?? new Map<string, (row: Element) => boolean>();
        filters.current.set(scope, map);
        if (v === null) map.delete(name);
        else {
          const shown = type === 'date' ? fromIso(v) : type === 'month' ? new Date(`${v}-01T00:00`).toLocaleDateString('en-GB', { month: 'short' }) : v;
          map.set(name, col >= 0 ? (row) => mainText((row as HTMLTableRowElement).cells[col]) === v
            : (row) => clean(row.textContent).toLowerCase().includes(shown.toLowerCase()));
          v = shown;
        }
        if (valueNode) valueNode.nodeValue = ` ${v ?? 'All'}`;
        applyFilters(scope);
        const left = itemsOf(scope).filter(visible).length;
        say(v === null ? `${name}: showing all.` : `${name}: ${v}. ${left} shown.`);
      },
    });
  }

  function editItem({ b, item: found, table, label }: Ctx) {
    const item = found ?? b.closest('section');
    if (!item) return say(`${label}: nothing to open here.`);
    const t = item instanceof HTMLTableRowElement ? table : null;
    const slots = slotsOf(item, t);
    const before = slots.map((s) => s.node.nodeValue ?? '');
    const title = nameOf(item) || label;
    open({
      title, fields: slots.map((s, i) => ({ ...specOf(s, false), required: i === 0 })),
      save: (v) => {
        fill(item, slots, v, t);
        undo.current.push(() => slots.forEach((s, i) => { s.node.nodeValue = before[i]; }));
        flash(item);
        say(`${clean(slots[0]?.node.nodeValue) || 'Item'} saved.`);
      },
      danger: {
        label: 'Delete', run: () => {
          const parent = item.parentElement;
          const next = item.nextSibling;
          item.remove();
          undo.current.push(() => parent?.insertBefore(item, next));
          say(`${title} deleted.`);
        },
      },
    });
  }

  /** Clone the table's first row as a new one and fill it from a form. */
  function addRow(c: Ctx, values?: string[]) {
    const table = c.table;
    const template = table && bodyRows(table)[0];
    if (!table || !template) return false;
    const row = template.cloneNode(true) as HTMLTableRowElement;
    row.style.display = '';
    row.querySelectorAll('button').forEach((x) => { x.disabled = false; x.style.opacity = ''; });
    const slots = slotsOf(row, table);
    const commit = (v: string[]) => {
      table.tBodies[0].prepend(row);
      fill(row, slots, v, table);
      flash(row);
    };
    if (values) {
      const firsts = slots.filter((s, i) => i === 0 || s.col !== slots[i - 1].col);
      commit(slots.map((s) => (firsts.includes(s) ? values[firsts.indexOf(s)] ?? '' : '')));
      return true;
    }
    const noun = c.label.replace(/^(add|new|create|invite|connect)\s+(a\s+)?/i, '');
    open({
      title: c.label, submit: c.label, fields: slots.map((s, i) => ({ ...specOf(s, true), required: i === 0 })),
      save: (v) => { commit(v); undo.current.push(() => row.remove()); say(`${noun[0].toUpperCase()}${noun.slice(1)} added: ${v[0]}.`); },
    });
    return true;
  }

  function create(c: Ctx) {
    const { b, root, label } = c;
    const box = b.closest('section, form, article');
    const inputs = Array.from(box?.querySelectorAll<HTMLInputElement>('input[type=text], textarea') ?? []);
    if (inputs.length) {
      const empty = inputs.find((i) => !i.value.trim());
      if (empty) { empty.focus(); return say('Fill in every box first.'); }
      inputs.forEach((i) => { i.value = ''; });
      return say(`${label.replace(/^post /i, '')} posted. Suppliers who match will reply here.`);
    }
    const inline = root.querySelector<HTMLInputElement>('input[type=text]');
    if (inline) { inline.scrollIntoView({ block: 'center', behavior: 'smooth' }); inline.focus(); return; }
    const own = FORMS[label.toLowerCase()];
    if (own) return open({ title: label, submit: label, fields: own.fields, save: (v) => say(own.done(v)) });
    if (!addRow(c)) say(SAY[label.toLowerCase()] ?? `${label}: done.`);
  }

  const actions: [RegExp, (c: Ctx) => void][] = [
    [/^(export|download month)/, ({ table, root, b }) => {
      const t = table ?? tableFor(b, root);
      if (!t) return say('Nothing to export on this screen.');
      const keep = headers(t).map((h, i) => (h || bodyRows(t).some((r) => mainText(r.cells[i])) ? i : -1)).filter((i) => i >= 0);
      const rows = [headers(t), ...bodyRows(t).filter(visible).map((r) => Array.from(r.cells, (cell) => texts(cell).map((n) => clean(n.nodeValue)).join(' ')))];
      download(page(), csvOf(rows.map((r) => keep.map((i) => r[i] ?? ''))));
      say(`Exported ${rows.length - 1} rows.`);
    }],
    [/^(download pdf|print)/, () => window.print()],
    [/^approve/, ({ b, item, root, label }) => {
      if (item) { setStatus(item, 'Approved'); settle(b, 'Approved ✓'); hideSiblings(b, /^reject/i); return say(`${nameOf(item) || 'Item'}: approved.`); }
      const ticked = Array.from(root.querySelectorAll<HTMLInputElement>('input[type=checkbox]:checked'));
      if (!ticked.length && root.querySelector('input[type=checkbox]')) return say('Tick what to approve first.');
      if (!ticked.length) {
        setStatus(b.closest('section'), 'Approved');
        settle(b, 'Approved ✓');
        return say(`${label.replace(/^approve( and)?/i, 'Approved and')}${/whatsapp|send/i.test(label) ? ' (demo: nothing was sent)' : ''}.`);
      }
      ticked.forEach((cb) => { setStatus(itemOf(cb, root), 'Approved'); cb.disabled = true; });
      settle(b, `Approved ${ticked.length} ✓`);
      say(`${ticked.length} approved${/tally/i.test(label) ? ' and queued for Tally (demo: Tally is not connected)' : ''}.`);
    }],
    [/^reject/, ({ b, item }) => { setStatus(item, 'Rejected'); settle(b, 'Rejected'); hideSiblings(b, /^approve/i); say('Rejected. The employee is told on WhatsApp (demo: nothing sent).'); }],
    [/^send quote/, ({ b, item }) => open({
      title: `Quote for ${nameOf(item) || 'this requirement'}`, submit: 'Send quote',
      fields: [{ label: 'Price (₹)', type: 'number', required: true }, { label: 'Delivery by', type: 'date' }, { label: 'Note', type: 'textarea' }],
      save: (v) => { settle(b, 'Quote sent ✓'); say(`Quote of ₹${Number(v[0]).toLocaleString('en-IN')} sent.`); },
    })],
    [/^(remind|send|share)/, ({ b, label }) => {
      if (/share/i.test(label)) navigator.clipboard?.writeText(`${location.origin}/track/demo`).catch(() => {});
      settle(b, /share/i.test(label) ? 'Link copied ✓' : 'Sent ✓');
      say(/share/i.test(label) ? 'Tracking link copied.' : `${label} done (demo: no WhatsApp message was sent).`);
    }],
    [/^register/, ({ b, item }) => { settle(b, 'Registered ✓'); say(`Registered for ${nameOf(item) || 'the event'}.`); }],
    [/^connect$/, ({ b, item }) => {
      setStatus(item, 'Connected');
      b.textContent = 'Manage';
      say(`${nameOf(item) || 'App'} connected (demo: no real connection is made).`);
    }],
    [/^manage$/, ({ b, item }) => {
      const name = nameOf(item) || 'Integration';
      open({
        title: name, submit: 'Sync now', fields: [],
        body: <p className="text-[13.5px] text-ink-soft">{item ? texts(item).slice(1).map((n) => clean(n.nodeValue)).join(' · ') : ''}</p>,
        save: () => say(`${name} synced.`),
        danger: { label: 'Disconnect', run: () => { setStatus(item, 'Not connected'); b.textContent = 'Connect'; say(`${name} disconnected.`); } },
      });
    }],
    [/^change it$/, ({ b }) => {
      const prompt = b.parentElement?.querySelector<HTMLElement>('[contenteditable=true]');
      say(prompt ? `Your agent will: "${clean(prompt.textContent)}" (demo: the site is not changed).` : 'Tell your agent what to change.');
    }],
    [/^(view|edit|change|review|see it)$/, (c) => editItem(c)],
    [/^call/, ({ item, root, label }) => {
      const phone = [item, item?.closest('section'), root].map((el) => /\+?\d[\d ]{8,}\d/.exec(clean(el?.textContent))?.[0]).find(Boolean);
      if (/call me/i.test(label)) return open({ title: 'Call me back', submit: 'Request call', fields: [{ label: 'Your phone', type: 'tel', required: true }], save: (v) => say(`We will call ${v[0]} within a working day.`) });
      if (phone) location.href = `tel:${phone.replace(/ /g, '')}`;
      say(phone ? `Calling ${phone}.` : `${label}: no phone number on this card.`);
    }],
    [/^open chat/, () => { location.hash = '#/inbox'; }],
    [/^settings$/, () => { location.hash = '#/settings'; }],
    [/^give to /, ({ b, label }) => { settle(b, `${label.replace(/^give/i, 'Given')} ✓`); say(`${label.replace(/^give/i, 'Given')}.`); }],
    [/^assign/, ({ table, root, b }) => {
      const t = table ?? tableFor(b, root);
      const col = t ? headers(t).findIndex((h) => /owner|assigned/i.test(h)) : -1;
      if (!t || col < 0) return say('Nothing to assign here.');
      const rows = bodyRows(t).filter(visible);
      open({
        title: `Assign ${rows.length} shown`, submit: 'Assign',
        fields: [{ label: 'Owner', required: true, options: [...new Set(bodyRows(t).map((r) => mainText(r.cells[col])))] }],
        save: ([who]) => {
          rows.forEach((r) => { const n = texts(r.cells[col]).find((x) => !isAvatar(x)); if (n) n.nodeValue = who; flash(r); });
          say(`${rows.length} assigned to ${who}.`);
        },
      });
    }],
    [/^import/, (c) => pickFiles('.csv,text/csv', async ([f]) => {
      if (!f) return;
      const rows = parseCsv(await f.text()).slice(1);
      rows.reverse().forEach((r) => addRow(c, r));
      say(`Imported ${rows.length} rows from ${f.name}.`);
    })],
    [/^upload/, () => pickFiles('image/*,application/pdf', (files) => files.length && say(`${files.length} file${files.length > 1 ? 's' : ''} added. RaaS reads them and adds the bills for review.`))],
    [/^audit log/, () => open({
      title: 'Audit log', submit: '', fields: [], save: () => {},
      body: activity.length ? (
        <ul className="flex flex-col gap-2 text-[13px]">
          {activity.slice(0, 100).map((a, i) => (
            <li key={i} className="flex justify-between gap-3 border-b border-line pb-2"><span>{a.what}<span className="block text-ink-soft">{a.page}</span></span>
              <span className="shrink-0 text-ink-soft">{a.at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span></li>
          ))}
        </ul>
      ) : <p className="text-[13px] text-ink-soft">Nothing done in this session yet.</p>,
    })],
    [/^set targets/, ({ table, root, b }) => {
      const t = table ?? tableFor(b, root);
      const heads = t ? headers(t) : [];
      const goals = t ? bodyRows(t).flatMap((r) => Array.from(r.cells).flatMap((cell, col) => texts(cell)
        .filter((n) => /( of |target )/.test(n.nodeValue ?? ''))
        .map((node) => ({ node, label: `${mainText(r.cells[0])} · ${heads[col]}`, value: /(?: of |target )(.+)$/.exec(clean(node.nodeValue))![1] })))) : [];
      if (!goals.length) return say('No targets on this screen.');
      open({
        title: 'Set targets', submit: 'Save targets', fields: goals.map(({ label, value }) => ({ label, value, required: true })),
        save: (v) => {
          goals.forEach((g, i) => { g.node.nodeValue = (g.node.nodeValue ?? '').replace(/( of |target ).+$/, `$1${v[i]}`); });
          say('Targets saved.');
        },
      });
    }],
    [/^(stock in|stock count)/, ({ table, root, b, label }) => {
      const t = table ?? tableFor(b, root);
      const col = t ? headers(t).findIndex((h) => /stock|on hand|qty|quantity/i.test(h)) : -1;
      if (!t || col < 0) return say('No stock table on this screen.');
      const counting = /count/i.test(label);
      open({
        title: label, submit: 'Save',
        fields: [
          { label: 'Item', required: true, options: bodyRows(t).map((r) => mainText(r.cells[0])) },
          ...(counting ? [] : [{ label: 'Direction', type: 'select' as const, options: ['In', 'Out'] }]),
          { label: counting ? 'Counted quantity' : 'Quantity', type: 'number', required: true },
        ],
        save: (v) => {
          const row = bodyRows(t).find((r) => mainText(r.cells[0]).toLowerCase() === v[0].toLowerCase());
          const n = row && texts(row.cells[col]).find((x) => /\d/.test(x.nodeValue ?? ''));
          if (!row || !n) return say(`${v[0]} is not in the list.`);
          const old = Number(/[\d,]+/.exec(n.nodeValue ?? '')?.[0].replace(/,/g, '') ?? 0);
          const qty = Number(v.at(-1));
          const now = counting ? qty : v[1] === 'Out' ? Math.max(0, old - qty) : old + qty;
          n.nodeValue = (n.nodeValue ?? '').replace(/[\d,]+/, now.toLocaleString('en-IN'));
          flash(row);
          say(`${v[0]}: ${old.toLocaleString('en-IN')} → ${now.toLocaleString('en-IN')}.`);
        },
      });
    }],
    [/^record payment/, ({ table, root, b }) => {
      const t = table ?? tableFor(b, root);
      open({
        title: 'Record payment', submit: 'Record payment',
        fields: [
          { label: 'From', required: true, options: t ? [...new Set(bodyRows(t).map((r) => mainText(r.cells[0])))] : [] },
          { label: 'Amount (₹)', type: 'number', required: true },
          { label: 'Mode', type: 'select', options: ['UPI', 'Bank transfer', 'Cash', 'Cheque'] },
          { label: 'Received on', type: 'date', value: new Date().toISOString().slice(0, 10) },
        ],
        save: ([from, amount, mode]) => {
          const row = t && bodyRows(t).find((r) => mainText(r.cells[0]) === from);
          if (row) { setStatus(row, 'Paid'); flash(row); row.querySelectorAll('button').forEach((x) => settle(x, 'Paid ✓')); }
          say(`₹${Number(amount).toLocaleString('en-IN')} from ${from} recorded (${mode}).`);
        },
      });
    }],
    [/^add a section/, ({ root }) => open({
      title: 'Add a section', submit: 'Add section',
      fields: [{ label: 'Section', required: true, options: ['Testimonials', 'Photo gallery', 'FAQ', 'Offers', 'Contact and map'] }],
      save: ([name]) => {
        const row = root.querySelector('[role=switch]')?.parentElement;
        if (row?.parentElement) {
          const copy = row.cloneNode(true) as HTMLElement;
          const t = texts(copy)[0];
          if (t) t.nodeValue = name;
          copy.querySelector('[role=switch]')?.setAttribute('aria-label', name);
          row.parentElement.append(copy);
          flash(copy);
        }
        say(`${name} section added.`);
      },
    })],
    [/^open event lead capture/, () => open({
      title: 'Capture a lead at the event', submit: 'Save lead',
      fields: [{ label: 'Name', required: true }, { label: 'Phone', type: 'tel', required: true }, { label: 'Company' }, { label: 'Interested in', type: 'textarea' }],
      save: ([name]) => say(`${name} saved as a lead from the event.`),
    })],
    [/^(add|new|create|invite|book|post|list your|connect a|request|check$|edit rules)/, create],
    [/^undo/, () => { const last = undo.current.pop(); if (last) { last(); say('Undone.'); } else say('Nothing to undo.'); }],
  ];

  function hideSiblings(b: HTMLElement, pattern: RegExp) {
    b.parentElement?.querySelectorAll('button').forEach((x) => { if (x !== b && pattern.test(labelOf(x))) x.style.display = 'none'; });
  }

  function onClick(e: ReactMouseEvent<HTMLDivElement>) {
    const root = ref.current;
    const b = (e.target as Element).closest('button');
    if (!root || !b || !root.contains(b) || b.disabled) return;
    const label = labelOf(b);
    if (b.dataset.go) { location.hash = `#/${b.dataset.go}`; return; }
    if (b.getAttribute('role') === 'switch') {
      const flip = () => {
        const on = b.getAttribute('aria-checked') !== 'true';
        b.setAttribute('aria-checked', String(on));
        b.style.background = on ? '#141414' : '#D9D4CC';
        const knob = b.firstElementChild as HTMLElement | null;
        if (knob) { knob.style.left = on ? '' : '3px'; knob.style.right = on ? '3px' : ''; }
        return on;
      };
      const on = flip();
      undo.current.push(flip);
      return say(`${label} ${on ? 'on' : 'off'}.`);
    }
    const group = Array.from(b.parentElement?.children ?? []).filter((k): k is HTMLButtonElement => k.tagName === 'BUTTON');
    const active = group.find((k) => k.getAttribute('aria-pressed') === 'true' || k.getAttribute('aria-selected') === 'true');
    if (active) {
      if (active === b) return;
      const style = active.getAttribute('style') ?? '';
      active.setAttribute('style', b.getAttribute('style') ?? '');
      b.setAttribute('style', style);
      for (const attr of ['aria-pressed', 'aria-selected']) {
        if (active.hasAttribute(attr)) { active.setAttribute(attr, 'false'); b.setAttribute(attr, 'true'); }
      }
      return;
    }
    if (b.firstElementChild?.tagName === 'SPAN' && b.lastElementChild?.tagName.toLowerCase() === 'svg' && b.style.borderRadius === '999px') return chip(b, root);
    const c: Ctx = { b, label, item: itemOf(b, root), root, table: tableFor(b, root) };
    if (!label) {
      const prompt = b.previousElementSibling as HTMLElement | null;
      return say(prompt?.isContentEditable ? `Your agent will: "${clean(prompt.textContent)}" (demo: the site is not changed).` : 'Done.');
    }
    const hit = actions.find(([re]) => re.test(label.toLowerCase()));
    if (hit) return hit[1](c);
    say(SAY[label.toLowerCase()] ?? `${label}: done.`);
  }

  return (
    <>
      <div ref={ref} className={className} onClick={onClick}>
        {note && (
          <div className="pt-5">
            <DemoStrip>Sample data from the design. This screen is not connected to your business yet, so changes here are not saved.</DemoStrip>
          </div>
        )}
        {children}
      </div>
      <input ref={file} type="file" multiple hidden />
      {form && <FormView key={form.key} form={form} close={() => setForm(null)} />}
      {pop && <Popover pop={pop} close={() => setPop(null)} />}
      {toast && (
        <div key={toast.key} role="status" className="fixed bottom-6 left-1/2 z-50 max-w-[min(520px,calc(100vw-32px))] -translate-x-1/2 rounded-[12px] bg-ink px-4 py-3 text-[13.5px] text-white shadow-xl">
          {toast.text}
        </div>
      )}
    </>
  );
}

/** Create forms for screens without a table to add a row to. */
const FORMS: Record<string, { fields: Spec[]; done: (v: string[]) => string }> = {
  'list your event': {
    fields: [{ label: 'Event name', required: true }, { label: 'City', required: true }, { label: 'Date', type: 'date', required: true }, { label: 'Venue' }, { label: 'Industry' }],
    done: ([name, city, date]) => `${name} listed for ${city} on ${fromIso(date)}. The RaaS team reviews it within a day.`,
  },
  'add deal': {
    fields: [{ label: 'Client', required: true }, { label: 'Value (₹)', type: 'number' }, { label: 'Stage', type: 'select', options: ['New', 'Contacted', 'Qualified', 'Won', 'Lost'] }, { label: 'Expected close', type: 'date' }],
    done: ([client]) => `Deal with ${client} added. Open Pipeline to move it along.`,
  },
  'new role': {
    fields: [{ label: 'Role name', required: true }, { label: 'Can see', type: 'select', options: ['Own records', 'Team records', 'Everything'] }],
    done: ([role]) => `Role ${role} created.`,
  },
  'edit rules': {
    fields: [{ label: 'Send new leads to', type: 'select', options: ['Round robin', 'Priya S.', 'Mehul J.', 'Rakesh P.'] }, { label: 'Call within (minutes)', type: 'number', value: '15' }],
    done: ([to, mins]) => `Rules saved: new leads go to ${to}, call within ${mins} minutes.`,
  },
  'request an integration': {
    fields: [{ label: 'App', required: true }, { label: 'What should it do?', type: 'textarea' }],
    done: ([app]) => `Request for ${app} sent to the RaaS team.`,
  },


  check: {
    fields: [{ label: 'Domain', required: true, value: 'novaenterprises.in' }],
    done: ([d]) => `${d}: availability check needs a domain registrar API (to verify).`,
  },

};

function FormView({ form, close }: { form: Form; close: () => void }) {
  const id = useId();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    form.save(form.fields.map((_, i) => String(data.get(`f${i}`) ?? '').trim()));
    close();
  };
  return (
    <Modal title={form.title} onClose={close}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        {form.body}
        {form.fields.map((s, i) => {
          const p = { name: `f${i}`, defaultValue: s.value, required: s.required, className: inputCls, autoFocus: i === 0 };
          return (
            <Field key={i} label={s.label}>
              {s.type === 'textarea' ? <textarea rows={3} {...p} />
                : s.type === 'select' ? <select {...p}>{s.options?.map((o) => <option key={o}>{o}</option>)}</select>
                : <input type={s.type ?? 'text'} list={s.options?.length ? `${id}${i}` : undefined} {...p} />}
              {s.type !== 'select' && !!s.options?.length && <datalist id={`${id}${i}`}>{s.options.map((o) => <option key={o} value={o} />)}</datalist>}
            </Field>
          );
        })}
        <div className="flex items-center justify-between gap-2 pt-1">
          {form.danger
            ? <button type="button" className={btn.danger} onClick={() => { form.danger!.run(); close(); }}>{form.danger.label}</button>
            : <span />}
          <div className="flex gap-2">
            <button type="button" className={btn.ghost} onClick={close}>{form.submit === '' ? 'Close' : 'Cancel'}</button>
            {form.submit !== '' && <button type="submit" className={btn.dark}>{form.submit ?? 'Save'}</button>}
          </div>
        </div>
      </form>
    </Modal>
  );
}

function Popover({ pop, close }: { pop: Pop; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState('');
  useEffect(() => {
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', away); // the click that opened it is over, so no timeout
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [close]);
  const item = 'block w-full rounded-[8px] px-2.5 py-1.5 text-left text-[13px] hover:bg-paper';
  return (
    <div ref={ref} role="dialog" aria-label={`Filter by ${pop.title}`} style={{ left: pop.x, top: pop.y }}
      className="fixed z-50 flex max-h-[320px] w-[260px] flex-col gap-1 overflow-y-auto rounded-[12px] border border-line bg-surface p-2 shadow-xl">
      <span className="px-2.5 py-1 text-[12px] font-medium text-ink-soft">{pop.title}</span>
      {pop.type === 'list' ? (
        <>
          <button type="button" className={item} onClick={() => pop.pick(null)}>All</button>
          {pop.options?.map((o) => <button key={o} type="button" className={item} onClick={() => pop.pick(o)}>{o}</button>)}
        </>
      ) : (
        <form className="flex flex-col gap-2 p-1" onSubmit={(e) => { e.preventDefault(); if (value) pop.pick(value); }}>
          <input autoFocus aria-label={pop.title} type={pop.type} value={value} onChange={(e) => setValue(e.target.value)}
            placeholder={pop.type === 'text' ? 'Contains…' : undefined} className={inputCls} />
          <div className="flex justify-between gap-2">
            <button type="button" className={btn.ghost} onClick={() => pop.pick(null)}>Clear</button>
            <button type="submit" className={btn.dark} disabled={!value}>Apply</button>
          </div>
        </form>
      )}
    </div>
  );
}
