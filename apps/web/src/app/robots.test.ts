import { afterEach, describe, expect, it, vi } from 'vitest';
import robots from './robots';

describe('robots.txt', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('closes the whole site in preview mode, without a sitemap', () => {
    vi.stubEnv('SITE_MODE', 'preview');
    const r = robots();
    expect(r.rules).toEqual([{ userAgent: '*', disallow: '/' }]);
    expect(r.sitemap).toBeUndefined();
  });
  it('keeps the normal rules in live mode', () => {
    vi.stubEnv('SITE_MODE', 'live');
    const r = robots();
    expect(JSON.stringify(r.rules)).toContain('"allow":"/"');
    expect(r.sitemap).toMatch(/sitemap\.xml$/);
  });
});
