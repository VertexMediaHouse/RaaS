import { describe, expect, it } from 'vitest';
import { billTotals, channelOf, forecast, foundUrgent, heat, isMobileHash, parse, setupSteps } from './m';

describe('clinic phone app rules', () => {
  it('parses #/m routes', () => {
    expect(parse('#/m').parts).toEqual([]);
    const r = parse('#/m/ad/new?platform=instagram');
    expect(r.parts).toEqual(['ad', 'new']);
    expect(r.q.get('platform')).toBe('instagram');
    expect([isMobileHash('#/m'), isMobileHash('#/m/today'), isMobileHash('#/mobile'), isMobileHash('#/marketing')]).toEqual([true, true, false, false]);
  });

  it('scores leads by AI score, else recency', () => {
    const now = Date.parse('2026-12-23T12:00:00Z');
    expect(heat({ updated_at: '2026-12-23T08:00:00Z' }, now)).toBe('hot');
    expect(heat({ updated_at: '2026-12-21T08:00:00Z' }, now)).toBe('warm');
    expect(heat({ updated_at: '2026-12-01T08:00:00Z', score: '' }, now)).toBe('cold');
    expect(heat({ updated_at: '2026-12-01T08:00:00Z', score: 'hot' }, now)).toBe('hot');
  });

  it('names channels', () => {
    expect(['marketing:google_ads', 'marketing:whatsapp', 'clinic:walk_in', ''].map(channelOf)).toEqual(['Google', 'WhatsApp', 'Walk-in', 'Other']);
  });

  it('adds GST per line', () => {
    const t = billTotals([
      { item: 'a', name: 'Consultation', rate_paise: 500_00, qty: 1, gst_rate_bp: 0 },
      { item: 'b', name: 'Whitening', rate_paise: 1000_00, qty: 2, gst_rate_bp: 1800 },
    ]);
    expect(t).toEqual({ taxable: 2500_00, tax: 360_00, total: 2860_00 });
  });

  it('forecasts and checks setup and urgent words', () => {
    expect(forecast(6_000_00)).toEqual({ low: 10, high: 20 });
    const steps = setupSteps({ address: true, doctors: 2, timings: 0, fees: 1, whatsapp: true, google: false, patients: 0, followUps: 1 });
    expect(steps.filter((s) => s.done).map((s) => s.key)).toEqual(['clinic', 'doctors', 'fees', 'whatsapp', 'followups']);
    expect(foundUrgent(['My son has Swelling on his face', 'ok'])).toEqual(['swelling']);
  });
});
