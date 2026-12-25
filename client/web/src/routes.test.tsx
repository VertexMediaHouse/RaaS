import { render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { describe, expect, it } from 'vitest';
import { CLINIC_NAV, NAV, ROUTES } from './routes';

describe('routes', () => {
  it('every sidebar link has a page', () => {
    for (const g of [...NAV, ...CLINIC_NAV]) for (const i of g.items) expect(ROUTES, i.to).toHaveProperty([i.to]);
  });

  it.each(Object.keys(ROUTES))('%s renders a heading', async (path) => {
    const Page = ROUTES[path];
    render(<Suspense fallback="loading"><Page q="" /></Suspense>);
    expect((await screen.findAllByRole('heading', {}, { timeout: 5000 })).length).toBeGreaterThan(0);
  });
});
