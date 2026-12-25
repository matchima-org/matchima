import type { BoardTagInput } from '@matchima/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { findSuttas, resolveTags, suttaTitle, tagFor } from './suttas';
import { withCheckedTags, writesTags } from './write-check';

/** The sample corpus of the reading room (CORPUS_PROVIDER empty). */
const PATH = 'sutta/s1/s1-2';
const TAG: BoardTagInput = {
  label: '[เรื่องตัวอย่าง ๑.๒] ๙/๒',
  path: PATH,
  edition: 'main',
  n: 2,
  title: '[เรื่องตัวอย่าง ๑.๒]',
  ref: '๙/๒',
  pitaka: 'พระสุตตันตปิฎก',
  editionName: '[ฉบับหลัก]',
};
afterEach(() => vi.unstubAllEnvs());

describe('@ search (owner decision 9)', () => {
  it('finds a text by name and by volume and item, in the editions the reading room opens', async () => {
    const byName = await findSuttas('ตัวอย่าง ๑.๒');
    expect(byName).toContainEqual({ ...TAG, n: 1, ref: '๙/๑', label: '[เรื่องตัวอย่าง ๑.๒] ๙/๑' });
    const byPlace = await findSuttas('เล่ม ๙ ข้อ ๒');
    if (byPlace === 'unavailable') throw new Error('the sample corpus is up');
    expect(byPlace.length).toBeGreaterThan(0);
    for (const x of byPlace) expect(x.ref).toBe('๙/๒');
  });
  it('finds nothing for nothing, and says so when the corpus is away', async () => {
    expect(await findSuttas('  ')).toEqual([]);
    expect(await findSuttas('ไม่มีชื่อนี้ในคลัง')).toEqual([]);
    vi.stubEnv('FAKE_CORPUS_DOWN', '1');
    expect(await findSuttas('ตัวอย่าง')).toBe('unavailable');
  });
});

describe('tags on their way to the api', () => {
  it('keeps a tag that opens, with the names the corpus gives', async () => {
    const [x] = (await resolveTags([
      { ...TAG, title: '[ชื่ออื่น]', pitaka: '[ปิฎกอื่น]', editionName: '[ฉบับอื่น]' },
    ])) as BoardTagInput[];
    expect(x).toEqual(TAG);
    const named = { ...TAG, label: `${TAG.label} (${TAG.editionName})` };
    expect(await resolveTags([named])).toEqual([named]);
  });
  it('refuses a text, item, edition or label the reading room does not have', async () => {
    const wrong: Partial<BoardTagInput>[] = [
      { path: 'sutta/s9/s9-9' },
      { n: 999 },
      { n: null },
      { edition: 'nowhere' },
      { label: '[คำที่ไม่ใช่ชื่อพระสูตร]' },
    ];
    for (const w of wrong)
      expect(await resolveTags([{ ...TAG, ...w }]), JSON.stringify(w)).toBe('invalid');
  });
  it('stores nothing unchecked while the corpus is away', async () => {
    vi.stubEnv('FAKE_CORPUS_DOWN', '1');
    expect(await resolveTags([TAG])).toBe('unavailable');
  });
  it('ตั้งกระทู้อ้างข้อนี้ starts with the item being read, or the first one', async () => {
    expect(await tagFor(PATH, 'main', 2)).toEqual(TAG);
    expect((await tagFor(PATH))?.n).toBe(1);
    expect((await tagFor(PATH, 'main', 999))?.n).toBe(1);
    expect(await tagFor('sutta/s9/s9-9')).toBeNull();
    expect(await suttaTitle(PATH)).toBe(TAG.title);
    expect(await suttaTitle('sutta/s9/s9-9')).toBeNull();
  });
});

describe('the proxy checks tags before the api sees them', () => {
  const buf = (v: unknown) =>
    new TextEncoder().encode(typeof v === 'string' ? v : JSON.stringify(v)).buffer as ArrayBuffer;
  const read = (r: Awaited<ReturnType<typeof withCheckedTags>>) =>
    'body' in r ? (JSON.parse(new TextDecoder().decode(r.body)) as object) : r.refusal;

  it('only on the writes that carry tags, and only while the board is on', () => {
    expect(writesTags('POST', ['board', 'threads'])).toBe(false);
    vi.stubEnv('BOARD_ENABLED', 'true');
    expect(writesTags('POST', ['board', 'threads'])).toBe(true);
    expect(writesTags('PATCH', ['board', 'replies', 'x'])).toBe(true);
    expect(writesTags('GET', ['board', 'threads'])).toBe(false);
    expect(writesTags('POST', ['board', 'posts', 'x', 'report'])).toBe(false);
    expect(writesTags('POST', ['needs'])).toBe(false);
  });
  it('a write of the live schedule that sends nothing has no tag to check', async () => {
    vi.stubEnv('LIVE_ENABLED', 'true');
    // ยกเลิกห้อง: the same part of the api as the form that carries tags, so it comes through here
    expect(writesTags('POST', ['admin', 'live', 'rooms', 'r1', 'cancel'])).toBe(true);
    const empty = new ArrayBuffer(0);
    expect(await withCheckedTags(empty)).toEqual({ body: empty });
  });
  it('writes the corpus’s names over the browser’s and leaves the rest alone', async () => {
    const sent = { title: '[หัวข้อกระทู้]', body: '[ข้อความ]', tags: [{ ...TAG, title: 'x' }] };
    expect(read(await withCheckedTags(buf(sent)))).toEqual({ ...sent, tags: [TAG] });
    const plain = { title: '[หัวข้อกระทู้]' };
    expect(read(await withCheckedTags(buf(plain)))).toEqual(plain);
  });
  it('answers 400 for a bad tag or body, 413 for a huge one, 503 without the corpus', async () => {
    const status = async (v: unknown) =>
      (read(await withCheckedTags(buf(v))) as { status?: number }).status;
    expect(await status('not json')).toBe(400);
    expect(await status({ tags: 'x' })).toBe(400);
    expect(await status({ tags: [{ ...TAG, n: 999 }] })).toBe(400);
    expect(await status({ tags: Array.from({ length: 21 }, () => TAG) })).toBe(400);
    expect(await status('x'.repeat(600 * 1024))).toBe(413);
    vi.stubEnv('FAKE_CORPUS_DOWN', '1');
    expect(await status({ tags: [TAG] })).toBe(503);
  });
});
