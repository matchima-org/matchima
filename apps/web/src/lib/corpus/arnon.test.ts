import { describe, expect, it, vi } from 'vitest';
import { FORBIDDEN_PATTERNS, findForbidden } from '../forbidden-words';
import { ArnonSearchProvider } from '../search/arnon';
import { ArnonCorpusConnector, KnowledgeApi, readerPathOf } from './arnon';
import { makeConnector } from './select';
import { IDENTITY_ORIGIN } from './types';

/** Fixtures in the shape of the knowledge API (v2), trimmed. No network: every test uses a fake fetch. */
const BASE = 'https://kapi.test/knowledge-api';
const ed = (label: string, extra: object = {}) => ({
  label,
  lang: 'th',
  license: 'Public domain (term expired)',
  status: 'unverified',
  canShipText: true,
  evidenceSource: 'https://84000.org/tipitaka/',
  ...extra,
});
const EDITIONS = {
  collection: 'religion',
  editions: {
    'th-chabab-luang': ed('พระไตรปิฎกภาษาไทย ฉบับหลวง'),
    'pli-ms': ed('Mahāsaṅgīti Tipiṭaka', { lang: 'pli', license: 'PDM-1.0', status: 'verified' }),
    'en-closed': ed('Not cleared', {
      lang: 'en',
      canShipText: false,
      evidenceSource: 'https://suttacentral.net',
    }),
    'en-kjv': ed('King James', { lang: 'en', evidenceSource: 'https://example.org/bible' }),
  },
};
const node = (
  ref: string,
  th: string,
  parent: string | null,
  children: string[] = [],
  extra = {},
) => ({
  ref,
  kind: children.length ? 'division' : 'text',
  labels: { th },
  acronym: null,
  parent,
  children,
  leaf: !children.length,
  ...extra,
});
const TREES: Record<string, object> = {
  'luang-vinaya': {
    nodes: [
      node('luang-vinaya', 'พระวินัยปิฎก', 'luang', ['luang-b1', 'luang-b2']),
      node('luang-b1', 'เล่ม ๑ · มหาวิภังค์ ภาค ๑', 'luang-vinaya', [], { summary: { units: 3 } }),
      node('luang-b2', 'เล่ม ๒ · มหาวิภังค์ ภาค ๒', 'luang-vinaya'),
    ],
  },
  'luang-sutta': {
    nodes: [
      node('luang-sutta', 'พระสุตตันตปิฎก', 'luang', ['luang-b9']),
      node('luang-b9', 'เล่ม ๙ · สีลขันธวรรค', 'luang-sutta'),
    ],
  },
  'luang-abhidhamma': {
    nodes: [
      node('luang-abhidhamma', 'พระอภิธรรมปิฎก', 'luang', ['luang-b34']),
      node('luang-b34', 'เล่ม ๓๔ · ธัมมสังคณี', 'luang-abhidhamma'),
    ],
  },
  'luang-b1': {
    nodes: [
      node('luang-b1', 'เล่ม ๑ · มหาวิภังค์ ภาค ๑', 'luang-vinaya', [
        'luang-b1-1',
        'luang-b1-2',
        'luang-b1-3',
      ]),
      node('luang-b1-1', 'เวรัญชกัณฑ์', 'luang-b1'),
      node('luang-b1-2', 'ปฐมปาราชิกสิกขาบท', 'luang-b1'),
      node('luang-b1-3', 'พระอนุบัญญัติ ๑', 'luang-b1'),
    ],
  },
};
const doc = (
  ref: string,
  segs: Record<string, { text: Record<string, string>; h?: boolean }>,
  eds: Record<string, ReturnType<typeof ed>> = EDITIONS.editions,
) => ({
  collection: 'religion',
  node: node(
    ref,
    ref === 'dn1' ? 'พรหมชาลสูตร' : 'ปฐมปาราชิกสิกขาบท',
    ref === 'dn1' ? 'dn-silakkhandhavagga' : 'luang-b1',
  ),
  doc: {
    ref,
    editions: Object.keys(eds),
    order: Object.keys(segs),
    segments: segs,
    x: { book: 1 },
  },
  editions: eds,
});
const DOCS: Record<string, object> = {
  'luang-b1-2': doc('luang-b1-2', {
    'luang-b1-2:h': { text: { 'th-chabab-luang': 'หัวเรื่อง' }, h: true },
    'luang-b1-2:i10': { text: { 'th-chabab-luang': 'บรรทัดแรก\nบรรทัดต่อ' } },
    'luang-b1-2:i11': { text: { 'th-chabab-luang': 'ข้อสอง' } },
  }),
  'luang-b1-1': doc('luang-b1-1', { 'luang-b1-1:i1': { text: { 'th-chabab-luang': 'ข้อหนึ่ง' } } }),
  dn1: doc('dn1', {
    'dn1:1.1': { text: { 'pli-ms': 'Evaṁ me sutaṁ', 'en-closed': 'closed' } },
    'dn1:th.2': { text: { 'th-chabab-luang': 'ข้าพเจ้าได้สดับมาอย่างนี้' } },
  }),
  'only-closed': doc(
    'only-closed',
    { 'x:1': { text: { 'en-closed': 'closed' } } },
    { 'en-closed': EDITIONS.editions['en-closed'] },
  ),
};
const SEARCH = {
  hits: [
    {
      ref: 'luang-b1-2',
      label: 'ปฐมปาราชิกสิกขาบท',
      readable: true,
      snippet: { edition: 'th-chabab-luang', text: 'สติ\nต่อ' },
      edition: { id: 'th-chabab-luang', label: 'ฉบับหลวง', canShipText: true },
    },
    {
      ref: 'an5.15',
      label: 'AN 5.15',
      readable: true,
      snippet: { edition: 'th-chabab-luang', text: 'x' },
      edition: { id: 'th-chabab-luang', label: 'ฉบับหลวง', canShipText: true },
    },
    {
      ref: 'luang-b9-1',
      label: 'closed',
      readable: true,
      snippet: { edition: 'en-closed', text: 'x' },
      edition: { id: 'en-closed', label: 'x', canShipText: false },
    },
  ],
};

function api(over: Partial<Record<string, () => Response | Promise<Response>>> = {}) {
  const calls: string[] = [];
  const json = (body: unknown, cc = 'public, max-age=86400, immutable') =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json', 'cache-control': cc },
    });
  const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    const path = url.pathname.replace('/knowledge-api', '');
    calls.push(path + url.search);
    if (over[path]) return over[path]!();
    if (path === '/v2/religion/editions') return json(EDITIONS);
    if (path === '/v2/religion/tree') {
      const t = TREES[url.searchParams.get('parent') ?? ''];
      return t ? json(t) : new Response('', { status: 404 });
    }
    const d = /^\/v2\/religion\/doc\/(.+)$/.exec(path);
    if (d)
      return DOCS[decodeURIComponent(d[1]!)]
        ? json(DOCS[decodeURIComponent(d[1]!)])
        : new Response('', { status: 404 });
    if (path === '/v2/search') return json(SEARCH, 'no-store');
    return new Response('', { status: 404 });
  }) as unknown as typeof fetch;
  const c = new ArnonCorpusConnector(BASE, {
    fetch: fetchImpl,
    now: () => new Date('2026-12-13T00:00:00Z'),
  });
  return { c, calls };
}

describe('ArnonCorpusConnector (read-only knowledge API, MO-4-1a)', () => {
  it('reads a royal-edition text: Thai paragraphs, item numbers, edition + source, permalink, prev/next', async () => {
    const { c } = api();
    const r = await c.read('vinaya/luang-b1/luang-b1-2');
    if (!r.ok) throw new Error(r.reason);
    const d = r.value;
    expect(d.title).toBe('ปฐมปาราชิกสิกขาบท');
    expect(d.volume).toBe(1);
    expect(d.crumbs).toEqual(['เล่ม ๑ · มหาวิภังค์ ภาค ๑']);
    expect(d.paragraphs).toEqual([
      { n: '', text: 'หัวเรื่อง' },
      { n: '๑๐', text: 'บรรทัดแรก บรรทัดต่อ' },
      { n: '๑๑', text: 'ข้อสอง' },
    ]);
    expect(d.source).toMatchObject({
      corpus: 'arnon.online',
      edition: { id: 'th-chabab-luang', name: 'พระไตรปิฎกภาษาไทย ฉบับหลวง', rightsLevel: 1 },
    });
    expect(d.permalink).toBe(`${IDENTITY_ORIGIN}/id/tipitaka/luang-b1-2`);
    expect(d.prev).toEqual({ path: 'vinaya/luang-b1/luang-b1-1', title: 'เวรัญชกัณฑ์' });
    expect(d.next).toEqual({ path: 'vinaya/luang-b1/luang-b1-3', title: 'พระอนุบัญญัติ ๑' });
  });

  it('a volume path opens its first text', async () => {
    const { c } = api();
    const r = await c.read('vinaya/luang-b1');
    expect(r.ok && r.value.ref).toBe('luang-b1-1');
    expect(r.ok && r.value.prev).toBeUndefined();
  });

  it('refuses paths that do not match: wrong pitaka for the volume, mismatched volume, junk, extra segments', async () => {
    const { c, calls } = api();
    for (const p of [
      'sutta/luang-b1/luang-b1-2',
      'vinaya/luang-b2/luang-b1-2',
      'vinaya/../luang-b1-2',
      'vinaya/luang-b1/luang-b1-2/x',
      'vinaya/luang-b1/..%2f..%2fadmin',
      'nope',
    ])
      expect(await c.read(p)).toEqual({ ok: false, reason: 'not_found' });
    expect(calls).toEqual([]);
  });

  it('an API 404 is not_found; 429, 5xx, timeouts and bad JSON are unavailable', async () => {
    expect(await api().c.read('vinaya/luang-b1/luang-b1-9')).toEqual({
      ok: false,
      reason: 'not_found',
    });
    const tree = '/v2/religion/tree';
    for (const fail of [
      () => new Response('', { status: 429 }),
      () => new Response('', { status: 502 }),
      () => Promise.reject(new Error('timeout')),
      () => new Response('not json', { status: 200 }),
    ])
      expect(await api({ [tree]: fail }).c.read('vinaya/luang-b1/luang-b1-2')).toEqual({
        ok: false,
        reason: 'unavailable',
      });
  });

  it('caches library answers by max-age, so a second read makes no request', async () => {
    const { c, calls } = api();
    await c.read('vinaya/luang-b1/luang-b1-2');
    const n = calls.length;
    await c.read('vinaya/luang-b1/luang-b1-2');
    expect(calls.length).toBe(n);
  });

  it('lists only shippable Tipitaka editions, the royal edition first', async () => {
    const r = await api().c.editions();
    if (!r.ok) throw new Error();
    expect(r.value.map((e) => e.id)).toEqual(['th-chabab-luang', 'pli-ms']);
    expect(r.value[0]).toMatchObject({
      primary: true,
      volumes: 45,
      publisher: '84000.org',
      year: '',
    });
    expect(r.value[1]).toMatchObject({ rightsLevel: 3, license: 'PDM-1.0' });
    expect(await api().c.edition('en-closed')).toEqual({ ok: false, reason: 'not_found' });
    expect(await api().c.edition('en-kjv')).toEqual({ ok: false, reason: 'not_found' });
  });

  it('leaves out an edition whose label names a listed teacher (work order §3)', async () => {
    const { isTipitakaEdition } = await import('./arnon');
    // A name from the list itself, so this file never spells one (the source scan would flag it).
    const name = FORBIDDEN_PATTERNS.find((p) => p.label === 'teacher name')!
      .re.source.split('|')[0]!
      .replace(/[\\^$()]/g, '');
    expect(findForbidden(name)).toContain('teacher name');
    expect(isTipitakaEdition('th-x', ed(`พระอาจารย์${name} (Thai)`))).toBe(false);
    expect(isTipitakaEdition('th-chabab-luang', ed('พระไตรปิฎกภาษาไทย ฉบับหลวง'))).toBe(true);
  });

  it('volumes come from the three pitaka divisions, titled after the "·"', async () => {
    const r = await api().c.volumes();
    if (!r.ok) throw new Error();
    expect(r.value).toEqual([
      { n: 1, pitaka: 'vinaya', title: 'มหาวิภังค์ ภาค ๑' },
      { n: 2, pitaka: 'vinaya', title: 'มหาวิภังค์ ภาค ๒' },
      { n: 9, pitaka: 'sutta', title: 'สีลขันธวรรค' },
      { n: 34, pitaka: 'abhidhamma', title: 'ธัมมสังคณี' },
    ]);
  });

  it('the tree lists volumes as links and expands only the open one', async () => {
    const { c, calls } = api();
    const closed = await c.tree('vinaya');
    if (!closed.ok) throw new Error();
    expect(closed.value.map((v) => [v.path, v.count, v.children])).toEqual([
      ['vinaya/luang-b1', '๓ เรื่อง', undefined],
      ['vinaya/luang-b2', undefined, undefined],
    ]);
    expect(calls).toEqual(['/v2/religion/tree?parent=luang-vinaya']);
    const open = await c.tree('vinaya', 'luang-b1');
    expect(open.ok && open.value[0]!.children!.map((x) => x.path)).toEqual([
      'vinaya/luang-b1/luang-b1-1',
      'vinaya/luang-b1/luang-b1-2',
      'vinaya/luang-b1/luang-b1-3',
    ]);
  });

  it('library documents: religion only, the Thai edition first, never a closed edition', async () => {
    const { c } = api();
    const r = await c.document('religion', 'dn1');
    if (!r.ok) throw new Error();
    expect(r.value.source.edition.id).toBe('th-chabab-luang');
    expect(r.value.paragraphs.map((p) => p.text)).toEqual(['ข้าพเจ้าได้สดับมาอย่างนี้']);
    expect(await c.document('law', 'x')).toEqual({ ok: false, reason: 'not_found' });
    expect(await c.document('religion', 'only-closed')).toEqual({ ok: false, reason: 'not_found' });
    expect(await c.document('religion', '../admin')).toEqual({ ok: false, reason: 'not_found' });
  });

  it('commentaries: an empty list, never sample text', async () => {
    expect(await api().c.commentaries('atthakatha')).toEqual({ ok: true, value: [] });
  });

  it('only an https base URL is accepted', () => {
    expect(() => new KnowledgeApi('http://example.org')).toThrow();
    expect(() => new KnowledgeApi('ftp://x')).toThrow();
    expect(() => new KnowledgeApi(BASE)).not.toThrow();
  });
});

describe('find(): the texts an @ tag can name (ลานสนทนา)', () => {
  const RANGE = (firstItem: number, lastItem: number) => ({ summary: { firstItem, lastItem } });
  const VOLUME_1 = {
    nodes: [
      node('luang-b1', 'เล่ม ๑ · มหาวิภังค์ ภาค ๑', 'luang-vinaya', ['luang-b1-1', 'luang-b1-2']),
      node('luang-b1-1', 'เวรัญชกัณฑ์', 'luang-b1', [], RANGE(1, 9)),
      node('luang-b1-2', 'ปฐมปาราชิกสิกขาบท', 'luang-b1', [], RANGE(10, 25)),
    ],
  };
  const EMPTY = { nodes: [] };
  /** Answers for the tree with depth=2: divisions, volumes and texts in one list, as the API sends them. */
  const finder = (over: Record<string, () => Response> = {}) => {
    const calls: string[] = [];
    const fetchImpl = vi.fn((input: RequestInfo | URL) => {
      const url = new URL(String(input));
      const path = url.pathname.replace('/knowledge-api', '');
      const parent = url.searchParams.get('parent') ?? '';
      calls.push(`${parent}${url.searchParams.get('depth') ?? ''}`);
      if (over[parent]) return Promise.resolve(over[parent]());
      const body =
        path === '/v2/religion/editions'
          ? EDITIONS
          : parent === 'luang-b1' || parent === 'luang-vinaya'
            ? VOLUME_1
            : EMPTY;
      return Promise.resolve(Response.json(body));
    }) as unknown as typeof fetch;
    return { c: new ArnonCorpusConnector(BASE, { fetch: fetchImpl }), calls };
  };
  const paths = (r: Awaited<ReturnType<ArnonCorpusConnector['find']>>) =>
    r.ok ? r.value.map((x) => [x.path, x.volume, x.item]) : r.reason;

  it('by name, in the edition the reading room opens, at the first item of the text', async () => {
    const { c } = finder();
    expect(await c.find({ name: 'ปาราชิก' }, 8)).toEqual({
      ok: true,
      value: [
        {
          path: 'vinaya/luang-b1/luang-b1-2',
          edition: { id: 'th-chabab-luang', name: 'พระไตรปิฎกภาษาไทย ฉบับหลวง' },
          title: 'ปฐมปาราชิกสิกขาบท',
          pitaka: 'vinaya',
          volume: 1,
          item: 10,
        },
      ],
    });
    // a volume is not a text: "มหาวิภังค์" names a whole volume and opens nothing
    expect(paths(await c.find({ name: 'มหาวิภังค์' }, 8))).toEqual([]);
    expect(paths(await c.find({ name: ' . ' }, 8))).toEqual([]);
  });
  it('by volume and item: the text that holds the item, or every text of the volume', async () => {
    const { c } = finder();
    expect(paths(await c.find({ volume: 1, item: 12 }, 8))).toEqual([
      ['vinaya/luang-b1/luang-b1-2', 1, 12],
    ]);
    expect(paths(await c.find({ volume: 1, item: null }, 8))).toEqual([
      ['vinaya/luang-b1/luang-b1-1', 1, 1],
      ['vinaya/luang-b1/luang-b1-2', 1, 10],
    ]);
    expect(paths(await c.find({ volume: 1, item: null }, 1))).toHaveLength(1);
    expect(paths(await c.find({ volume: 1, item: 99 }, 8))).toEqual([]);
    expect(paths(await c.find({ volume: 46, item: 1 }, 8))).toEqual([]);
  });
  it('offers nothing from an edition that may not be shown, and says when the API is away', async () => {
    const closed = {
      ...EDITIONS,
      editions: { 'th-chabab-luang': ed('ฉบับหลวง', { canShipText: false }) },
    };
    const { c, calls } = finder({ '': () => Response.json(closed) });
    expect(paths(await c.find({ name: 'ปาราชิก' }, 8))).toEqual([]);
    expect(calls).toEqual(['']); // the names are not even asked for
    const down = finder({ 'luang-sutta': () => new Response('', { status: 503 }) }).c;
    expect(paths(await down.find({ name: 'ปาราชิก' }, 8))).toBe('unavailable');
  });
});

describe('ArnonSearchProvider', () => {
  it('keeps shippable royal-edition hits that open in the reader, and never caches', async () => {
    const { c, calls } = api();
    const s = new ArnonSearchProvider(c);
    const r = await s.search('สติ');
    expect(r).toEqual({
      ok: true,
      hits: [
        {
          title: 'ปฐมปาราชิกสิกขาบท',
          crumbs: 'พระวินัยปิฎก',
          volume: 1,
          edition: 'ฉบับหลวง',
          path: 'vinaya/luang-b1/luang-b1-2',
          snippet: 'สติ ต่อ',
          layer: 'buddhavacana',
        },
      ],
    });
    await s.search('สติ');
    expect(calls.filter((x) => x.startsWith('/v2/search')).length).toBe(2);
    expect(calls[0]).toBe(`/v2/search?q=${encodeURIComponent('สติ')}&c=religion`);
  });

  it('an empty query makes no request; a failing API is unavailable', async () => {
    const { c, calls } = api({ '/v2/search': () => new Response('', { status: 503 }) });
    expect(await new ArnonSearchProvider(c).search('  ')).toEqual({ ok: true, hits: [] });
    expect(calls).toEqual([]);
    expect(await new ArnonSearchProvider(c).search('x')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('readerPathOf maps a royal-edition ref to its pitaka', () => {
    expect(readerPathOf('luang-b1-2')).toBe('vinaya/luang-b1/luang-b1-2');
    expect(readerPathOf('luang-b9-1')).toBe('sutta/luang-b9/luang-b9-1');
    expect(readerPathOf('luang-b45-3')).toBe('abhidhamma/luang-b45/luang-b45-3');
    expect(readerPathOf('luang-b46-1')).toBeNull();
    expect(readerPathOf('an5.15')).toBeNull();
  });
});

describe('makeConnector', () => {
  it('CORPUS_PROVIDER=arnon needs KNOWLEDGE_API_URL; otherwise the fake', () => {
    expect(() => makeConnector({ CORPUS_PROVIDER: 'arnon' })).toThrow(/KNOWLEDGE_API_URL/);
    expect(makeConnector({ CORPUS_PROVIDER: 'arnon', KNOWLEDGE_API_URL: BASE }).name).toBe('arnon');
    expect(makeConnector({}).name).toBe('fake');
  });
});
