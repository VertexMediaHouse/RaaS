import { describe, expect, it } from 'vitest';
import { initials, inr } from './format';

describe('format', () => {
  it('formats paise as Indian rupees with lakh grouping', () => {
    expect(inr(12345678900)).toBe('₹12,34,56,789');
  });
  it('makes initials from names', () => {
    expect(initials('Ravi Kumar')).toBe('RK');
    expect(initials('+919812345678')).toBe('#');
  });
});
