import { describe, expect, it } from 'vitest';
import { LEGACY_REDIRECTS } from './legacy-redirects';

/** Every root giving route that existed before Matchima.org (step 0) must point under /giving or /admin/giving. */
const OLD_ROUTES = [
  '/needs',
  '/needs/:id',
  '/needs/:id/give',
  '/temples',
  '/temples/:id',
  '/report',
  '/admin/identities',
  '/admin/slips',
  '/admin/overdue',
  '/admin/reports',
  '/admin/stats',
];

describe('legacy giving redirects', () => {
  it('covers every old giving route', () => {
    expect(LEGACY_REDIRECTS.map((r) => r.source).sort()).toEqual([...OLD_ROUTES].sort());
  });
  it('is permanent and lands under /giving or /admin/giving', () => {
    for (const r of LEGACY_REDIRECTS) {
      expect(r.permanent).toBe(true);
      expect(r.destination).toMatch(/^\/(giving|admin\/giving)\//);
    }
  });
  it('keeps path parameters', () => {
    for (const r of LEGACY_REDIRECTS.filter((x) => x.source.includes(':id'))) {
      expect(r.destination).toContain(':id');
    }
  });
});
