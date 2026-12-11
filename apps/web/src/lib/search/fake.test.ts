import { FakeInProductionError } from '@matchima/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FakeSearchProvider } from './fake';

describe('FakeSearchProvider', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('finds sample texts with edition and reader path; nothing for other words', async () => {
    const s = new FakeSearchProvider();
    const r = await s.search('เรื่องตัวอย่าง ๑.๒');
    expect(r.ok && r.hits.map((h) => h.path)).toEqual([
      'vinaya/s1/s1-2',
      'sutta/s1/s1-2',
      'abhidhamma/s1/s1-2',
    ]);
    expect(r.ok && r.hits[0]!.edition).toBe('[ฉบับหลัก]');
    expect(await s.search('อนัตตา')).toEqual({ ok: true, hits: [] });
    expect(await s.search('   ')).toEqual({ ok: true, hits: [] });
  });
  it('refuses in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    await expect(new FakeSearchProvider().search('x')).rejects.toBeInstanceOf(
      FakeInProductionError,
    );
  });
});
