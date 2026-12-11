import { FakeInProductionError } from '@matchima/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { findForbidden } from '../forbidden-words';
import { FakeCorpusConnector, SAMPLE_NOTE } from './fake';
import { IDENTITY_ORIGIN, permalink } from './types';

const c = new FakeCorpusConnector({ now: () => new Date('2026-12-11T00:00:00Z') });

describe('FakeCorpusConnector', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('every text carries source and edition, and a permalink on arnon.in.th/id/', async () => {
    const r = await c.read('sutta/s1/s1-2');
    if (!r.ok) throw new Error('expected a document');
    expect(r.value.source.corpus).toBe('arnon.online');
    expect(r.value.source.edition).toMatchObject({ id: 'main', name: expect.any(String) });
    expect(r.value.permalink).toBe(`${IDENTITY_ORIGIN}/id/tipitaka/sutta.s1.2`);
    expect(r.value.prev?.path).toBe('sutta/s1/s1-1');
    expect(r.value.next?.path).toBe('sutta/s1/s1-3');
    const d = await c.document('notes', 'n-1');
    expect(d.ok && d.value.source.edition.license).toBeTruthy();
  });

  it('keeps the arnon.in.th identifier scheme', () => {
    expect(IDENTITY_ORIGIN).toBe('https://arnon.in.th');
    expect(permalink('pariyatti', 'sn56.11')).toBe('https://arnon.in.th/id/pariyatti/sn56.11');
  });

  it('sample text is plainly marked as not scripture, and names are placeholders', async () => {
    const r = await c.read('vinaya/s2/s2-1');
    if (!r.ok) throw new Error('expected a document');
    for (const p of r.value.paragraphs) expect(p.text).toContain(SAMPLE_NOTE);
    const t = await c.tree('abhidhamma');
    expect(t.ok && t.value.every((n) => n.label.startsWith('['))).toBe(true);
    const v = await c.volumes();
    expect(v.ok && v.value).toHaveLength(45);
    expect(findForbidden(JSON.stringify([r, t, v]))).toEqual([]);
  });

  it('unknown paths are not found; the corpus can be unreachable', async () => {
    expect(await c.read('sutta/s9/s9-1')).toEqual({ ok: false, reason: 'not_found' });
    expect(await c.read('../etc')).toEqual({ ok: false, reason: 'not_found' });
    expect(await c.document('notes', 'missing')).toEqual({ ok: false, reason: 'not_found' });
    expect(await c.document('unavailable', 'x')).toEqual({ ok: false, reason: 'unavailable' });
    expect(await new FakeCorpusConnector({ down: true }).volumes()).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    vi.stubEnv('FAKE_CORPUS_DOWN', '1');
    expect(await c.editions()).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('refuses to run in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    await expect(c.volumes()).rejects.toBeInstanceOf(FakeInProductionError);
  });
});
