import { describe, expect, it } from 'vitest';
import { type Consent, type Hours, type Visit, age, hoursLabel, latestConsent, queue, tokens, waLink } from './clinic';

const v = (id: string, status: Visit['status'], at: string, resource = 'drA'): Visit =>
  ({ id, status, starts_at: `2026-12-23T${at}:00+05:30`, resource, contact: id, contact_name: id, contact_phone: '', service: 's', source: 'staff', notes: '' });

describe('clinic', () => {
  it('sorts the waiting room by appointment time and numbers tokens per doctor', () => {
    const day = [v('c', 'checked_in', '10:30'), v('a', 'checked_in', '10:00'), v('x', 'cancelled', '09:45'), v('b', 'in_progress', '10:15', 'drB'), v('d', 'no_show', '09:30')];
    const q = queue(day);
    expect(q.waiting.map((x) => x.id)).toEqual(['a', 'c']);
    expect(q.withDoctor.map((x) => x.id)).toEqual(['b']);
    expect(q.missed.map((x) => x.id)).toEqual(['d']);
    expect(tokens(day)).toEqual({ d: 1, a: 2, c: 3, b: 1 }); // cancelled gets none; Dr B counts on their own
  });

  it('takes the latest consent row as the answer', () => {
    const rows = [{ contact: 'p1', status: 'opted_out' }, { contact: 'p1', status: 'opted_in' }, { contact: 'p2', status: 'opted_in' }] as Consent[];
    expect(latestConsent(rows)).toEqual({ p1: 'opted_out', p2: 'opted_in' });
  });

  it('builds a click-to-chat link with digits only', () => {
    expect(waLink('+91 98250 12345', 'Hi & bye')).toBe('https://wa.me/919825012345?text=Hi%20%26%20bye');
  });

  it('counts age from the birthday', () => {
    expect(age('1990-12-24', new Date(2026, 11, 23))).toBe(35);
    expect(age('1990-12-23', new Date(2026, 11, 23))).toBe(36);
    expect(age('')).toBeNull();
  });

  it('labels timings', () => {
    const h = (weekday: number, start_time: string, end_time: string) => ({ id: `${weekday}${start_time}`, resource: 'r', weekday, start_time, end_time }) as Hours;
    const week = [0, 1, 2, 3, 4, 5].flatMap((d) => [h(d, '17:00:00', '20:00:00'), h(d, '10:00:00', '13:00:00')]);
    expect(hoursLabel(week)).toBe('Mon–Sat · 10:00–13:00, 17:00–20:00');
    expect(hoursLabel([...week, h(6, '10:00:00', '12:00:00')])).toBe('Mon–Sat · 10:00–13:00, 17:00–20:00; Sun · 10:00–12:00');
    expect(hoursLabel([])).toBe('No timings yet');
  });
});
