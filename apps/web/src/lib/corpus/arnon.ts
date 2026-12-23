import { findForbidden } from '../forbidden-words';
import { closest, sameName } from './names';
import { permalink } from './types';
import type {
  Commentary,
  CommentaryItem,
  CorpusConnector,
  Doc,
  Edition,
  Fetched,
  Pitaka,
  SourceInfo,
  TextHit,
  TextQuery,
  TreeNode,
  Volume,
} from './types';

/**
 * The arnon.online corpus, read-only, through its public knowledge API (DECISIONS MO-4-1a, PO 2026-12-13; contract
 * sent by the arnon side the same day). GET only, no key. Rules from that contract:
 * - every text shows its edition label and source; editions with `canShipText: false` are never shown
 * - an edition the API does not serve (404) is not fetched any other way
 * - library answers carry `Cache-Control: public, max-age=86400`, so they are kept in memory for that long;
 *   search is `no-store` and never cached
 * - 10 requests/s per IP: no page makes more than a few requests (the tree expands one volume only)
 * The Tipitaka is read from the Thai royal edition (ฉบับหลวง, 45 volumes): refs `luang-b<vol>-<n>`.
 * The base URL comes from KNOWLEDGE_API_URL; nothing here names the host.
 */

const COLLECTION = 'religion';
const PRIMARY = 'th-chabab-luang';
const DAY_MS = 86_400_000;
const TIMEOUT_MS = 8_000;
const CACHE_MAX = 300;

export const PITAKA_ROOT: Record<Pitaka, string> = {
  vinaya: 'luang-vinaya',
  sutta: 'luang-sutta',
  abhidhamma: 'luang-abhidhamma',
};
const VOLUME_RANGE: Record<Pitaka, [number, number]> = {
  vinaya: [1, 8],
  sutta: [9, 33],
  abhidhamma: [34, 45],
};
export const pitakaOfVolume = (n: number): Pitaka | null =>
  (Object.keys(VOLUME_RANGE) as Pitaka[]).find(
    (p) => n >= VOLUME_RANGE[p][0] && n <= VOLUME_RANGE[p][1],
  ) ?? null;

const VOL_REF = /^luang-b(\d{1,2})$/;
const TEXT_REF = /^luang-b(\d{1,2})-(\d{1,4})$/;
const DOC_REF = /^[a-z0-9][a-z0-9.-]{0,79}$/;

const thaiDigits = (s: string | number) =>
  String(s).replace(/\d/g, (d) => '๐๑๒๓๔๕๖๗๘๙'[Number(d)]!);
/** 84000.org text is hard-wrapped; a wrap is a space in Thai prose. */
const unwrap = (s: string) => s.replace(/[ \t]*\n[ \t]*/g, ' ').trim();

// ---- API shapes (the parts this connector reads) -----------------------------------------------------------------
interface ApiEdition {
  label: string;
  lang: string;
  license: string;
  status: string;
  canShipText: boolean;
  evidenceSource?: string;
}
interface ApiNode {
  ref: string;
  kind: string;
  labels: Record<string, string>;
  acronym: string | null;
  parent: string | null;
  children: string[];
  leaf: boolean;
  /** `firstItem`–`lastItem`: the item numbers (ข้อ) a text covers in the royal edition. */
  summary?: { units?: number; firstItem?: number | null; lastItem?: number | null };
}
interface ApiDoc {
  node: ApiNode;
  doc: {
    ref: string;
    editions: string[];
    order: string[];
    segments: Record<string, { text: Record<string, string>; h?: boolean }>;
    x?: { book?: number; source?: { publisher?: string } };
  };
  editions: Record<string, ApiEdition>;
}
export interface ApiSearchHit {
  ref: string;
  label: string;
  readable: boolean;
  snippet?: { edition: string; text: string };
  edition?: { id: string; label: string; canShipText: boolean };
}

type Got<T> = { ok: true; value: T } | { ok: false; reason: 'not_found' | 'unavailable' };

export class KnowledgeApi {
  private readonly cache = new Map<string, { until: number; value: unknown }>();
  constructor(
    private readonly baseUrl: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {
    if (
      !/^https:\/\/[^/]+(\/.*)?$/.test(baseUrl) &&
      !/^http:\/\/(localhost|127\.0\.0\.1)/.test(baseUrl)
    )
      throw new Error('KNOWLEDGE_API_URL must be an https URL');
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  async get<T>(path: string, opts: { cache?: boolean } = {}): Promise<Got<T>> {
    const useCache = opts.cache ?? true;
    const hit = useCache ? this.cache.get(path) : undefined;
    if (hit && hit.until > this.now()) return { ok: true, value: hit.value as T };
    let res: Response;
    try {
      res = await this.fetchImpl(this.baseUrl + path, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: 'no-store',
      });
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
    if (res.status === 404) return { ok: false, reason: 'not_found' };
    if (!res.ok) return { ok: false, reason: 'unavailable' };
    let value: T;
    try {
      value = (await res.json()) as T;
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
    if (useCache) {
      const m = /max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '');
      const ttl = m ? Math.min(Number(m[1]) * 1000, DAY_MS) : 0;
      if (ttl > 0) {
        if (this.cache.size >= CACHE_MAX) this.cache.delete(this.cache.keys().next().value!);
        this.cache.set(path, { until: this.now() + ttl, value });
      }
    }
    return { ok: true, value };
  }
}

/**
 * Tipitaka editions only (Pali, Thai, and the SuttaCentral translations): the collection also holds other scriptures.
 * An edition whose label names a teacher on the work order's list is left out (§3: no real teacher names).
 */
export const isTipitakaEdition = (id: string, e: ApiEdition) =>
  e.canShipText &&
  (id.startsWith('pli-') || id.startsWith('th-') || /suttacentral/i.test(e.evidenceSource ?? '')) &&
  findForbidden(e.label).length === 0;

export function toEdition(id: string, e: ApiEdition): Edition {
  return {
    id,
    name: e.label,
    language:
      { th: 'ภาษาไทย', pli: 'ภาษาบาลี', 'pi-Thai': 'ภาษาบาลี อักษรไทย', en: 'ภาษาอังกฤษ' }[e.lang] ??
      e.lang,
    publisher: e.evidenceSource ? new URL(e.evidenceSource).hostname.replace(/^www\./, '') : '',
    year: '',
    license: e.license,
    rightsLevel: e.status === 'verified' ? 3 : 1,
    volumes: id === PRIMARY || id === 'pli-siamrath' ? 45 : 0,
    primary: id === PRIMARY || undefined,
  };
}

export class ArnonCorpusConnector implements CorpusConnector {
  readonly name = 'arnon';
  private readonly api: KnowledgeApi;
  constructor(
    baseUrl: string,
    private readonly opts: { fetch?: typeof fetch; now?: () => Date } = {},
  ) {
    this.api = new KnowledgeApi(
      baseUrl,
      opts.fetch,
      opts.now ? () => opts.now!().getTime() : undefined,
    );
  }

  private async node(ref: string): Promise<Got<{ self: ApiNode; children: ApiNode[] }>> {
    const r = await this.api.get<{ nodes: ApiNode[] }>(
      `/v2/${COLLECTION}/tree?parent=${encodeURIComponent(ref)}`,
    );
    if (!r.ok) return r;
    const self = r.value.nodes.find((n) => n.ref === ref);
    if (!self) return { ok: false, reason: 'not_found' };
    const kids = new Map(r.value.nodes.map((n) => [n.ref, n]));
    return {
      ok: true,
      value: {
        self,
        children: self.children.map((c) => kids.get(c)).filter((n): n is ApiNode => !!n),
      },
    };
  }

  private async rawEditions(): Promise<Got<Record<string, ApiEdition>>> {
    const r = await this.api.get<{ editions: Record<string, ApiEdition> }>(
      `/v2/${COLLECTION}/editions`,
    );
    return r.ok ? { ok: true, value: r.value.editions } : r;
  }

  private source(id: string, e: ApiEdition): SourceInfo {
    return {
      corpus: 'arnon.online',
      edition: toEdition(id, e),
      retrievedAt: (this.opts.now?.() ?? new Date()).toISOString(),
    };
  }

  async editions(): Promise<Fetched<Edition[]>> {
    const r = await this.rawEditions();
    if (!r.ok) return r;
    const list = Object.entries(r.value)
      .filter(([id, e]) => isTipitakaEdition(id, e))
      .map(([id, e]) => toEdition(id, e));
    list.sort((a, b) => Number(!!b.primary) - Number(!!a.primary));
    return { ok: true, value: list };
  }

  async edition(id: string): Promise<Fetched<Edition>> {
    const r = await this.rawEditions();
    if (!r.ok) return r;
    const e = r.value[id];
    return e && isTipitakaEdition(id, e)
      ? { ok: true, value: toEdition(id, e) }
      : { ok: false, reason: 'not_found' };
  }

  private async volumeNodes(pitaka: Pitaka): Promise<Got<ApiNode[]>> {
    const r = await this.node(PITAKA_ROOT[pitaka]);
    return r.ok ? { ok: true, value: r.value.children.filter((n) => VOL_REF.test(n.ref)) } : r;
  }

  async volumes(): Promise<Fetched<Volume[]>> {
    const out: Volume[] = [];
    for (const p of Object.keys(PITAKA_ROOT) as Pitaka[]) {
      const r = await this.volumeNodes(p);
      if (!r.ok) return { ok: false, reason: 'unavailable' };
      for (const v of r.value) {
        const n = Number(VOL_REF.exec(v.ref)![1]);
        const label = v.labels.th ?? v.ref;
        out.push({
          n,
          pitaka: p,
          title: label.includes('·') ? label.split('·').slice(1).join('·').trim() : label,
        });
      }
    }
    return { ok: true, value: out.sort((a, b) => a.n - b.n) };
  }

  /**
   * The royal edition has 5,000+ texts, so the tree lists the volumes as links (a volume opens at its first text) and
   * expands only the volume `open` (the reader's own), one request per volume, cached for a day.
   */
  async tree(pitaka: Pitaka, open?: string): Promise<Fetched<TreeNode[]>> {
    if (!(pitaka in PITAKA_ROOT)) return { ok: false, reason: 'not_found' };
    const vols = await this.volumeNodes(pitaka);
    if (!vols.ok) return { ok: false, reason: 'unavailable' };
    const expanded = open && vols.value.some((v) => v.ref === open) ? await this.node(open) : null;
    return {
      ok: true,
      value: vols.value.map((v) => {
        const units = v.summary?.units;
        const node: TreeNode = {
          id: `${pitaka}/${v.ref}`,
          label: v.labels.th ?? v.ref,
          count: units ? `${thaiDigits(units)} เรื่อง` : undefined,
          path: `${pitaka}/${v.ref}`,
        };
        if (expanded?.ok && v.ref === open)
          node.children = expanded.value.children
            .filter((c) => TEXT_REF.test(c.ref))
            .map((c) => ({
              id: `${pitaka}/${v.ref}/${c.ref}`,
              label: c.labels.th ?? c.ref,
              path: `${pitaka}/${v.ref}/${c.ref}`,
            }));
        return node;
      }),
    };
  }

  /** Paragraphs of one shippable edition, in the document's order. Header segments carry no number. */
  private toDoc(corpus: string, d: ApiDoc, editionId: string, crumbs: string[]): Doc {
    const paragraphs = d.doc.order
      .map((key) => ({ key, seg: d.doc.segments[key] }))
      .filter(({ seg }) => seg?.text[editionId])
      .map(({ key, seg }) => {
        const item = /:i(\d+)$/.exec(key)?.[1];
        return { n: seg!.h || !item ? '' : thaiDigits(item), text: unwrap(seg!.text[editionId]!) };
      });
    const title = d.node.labels.th ?? d.node.labels.en ?? d.node.labels.pli ?? d.node.ref;
    return {
      corpus,
      ref: d.doc.ref,
      title,
      crumbs,
      volume: d.doc.x?.book,
      paragraphs,
      source: this.source(editionId, d.editions[editionId]!),
      permalink: permalink(corpus, d.doc.ref),
    };
  }

  private async fetchDoc(ref: string): Promise<Got<ApiDoc>> {
    if (!DOC_REF.test(ref)) return { ok: false, reason: 'not_found' };
    return this.api.get<ApiDoc>(`/v2/${COLLECTION}/doc/${encodeURIComponent(ref)}`);
  }

  /** `<pitaka>/luang-b<v>/luang-b<v>-<n>`, or `<pitaka>/luang-b<v>` for a volume's first text. */
  async read(path: string): Promise<Fetched<Doc>> {
    const [pitaka, volRef, textRef, ...rest] = path.split('/');
    const v = VOL_REF.exec(volRef ?? '');
    if (rest.length || !v || pitakaOfVolume(Number(v[1])) !== pitaka)
      return { ok: false, reason: 'not_found' };
    if (textRef !== undefined && TEXT_REF.exec(textRef)?.[1] !== v[1])
      return { ok: false, reason: 'not_found' };
    const vol = await this.node(volRef!);
    if (!vol.ok) return vol;
    const sibs = vol.value.children.filter((c) => TEXT_REF.test(c.ref));
    const ref = textRef ?? sibs[0]?.ref;
    if (!ref) return { ok: false, reason: 'not_found' };
    const d = await this.fetchDoc(ref);
    if (!d.ok) return d;
    const ed = d.value.editions[PRIMARY];
    if (!ed?.canShipText) return { ok: false, reason: 'not_found' };
    const doc = this.toDoc('tipitaka', d.value, PRIMARY, [vol.value.self.labels.th ?? volRef!]);
    if (!doc.paragraphs.length) return { ok: false, reason: 'not_found' };
    const i = sibs.findIndex((c) => c.ref === ref);
    const at = (c?: ApiNode) =>
      c && { path: `${pitaka}/${volRef}/${c.ref}`, title: c.labels.th ?? c.ref };
    doc.path = `${pitaka}/${volRef}/${ref}`;
    doc.prev = i > 0 ? at(sibs[i - 1]) : undefined;
    doc.next = i >= 0 ? at(sibs[i + 1]) : undefined;
    return { ok: true, value: doc };
  }

  /** /library/religion/<ref>: the Thai text when the document has it, else its first shippable edition. */
  async document(corpus: string, ref: string): Promise<Fetched<Doc>> {
    if (corpus !== COLLECTION) return { ok: false, reason: 'not_found' };
    const d = await this.fetchDoc(ref);
    if (!d.ok) return d;
    const rank = (id: string) =>
      id === PRIMARY ? 0 : id.startsWith('th-') ? 1 : id.startsWith('pli-') ? 2 : 3;
    const usable = d.value.doc.editions
      .filter((id) => {
        const e = d.value.editions[id];
        return e && isTipitakaEdition(id, e);
      })
      .filter((id) => d.value.doc.order.some((k) => d.value.doc.segments[k]?.text[id]))
      .sort((a, b) => rank(a) - rank(b));
    if (!usable.length) return { ok: false, reason: 'not_found' };
    const parent = d.value.node.parent;
    return { ok: true, value: this.toDoc(corpus, d.value, usable[0]!, parent ? [parent] : []) };
  }

  /** The corpus holds no commentaries yet: an empty list, never sample text. */
  async commentaries(_kind: Commentary): Promise<Fetched<CommentaryItem[]>> {
    const r = await this.rawEditions();
    return r.ok ? { ok: true, value: [] } : r;
  }

  /**
   * Texts of the royal edition (the one the reader opens) by name, or by volume and item. A name is looked up in the
   * names of all texts: three tree answers, which the API lets us keep for a day. A number needs its volume only.
   */
  async find(q: TextQuery, limit: number): Promise<Fetched<TextHit[]>> {
    const eds = await this.rawEditions();
    if (!eds.ok) return { ok: false, reason: 'unavailable' };
    const edition = eds.value[PRIMARY];
    if (!edition?.canShipText) return { ok: true, value: [] };
    const hit = (n: ApiNode, item?: number | null): TextHit => {
      const volume = Number(TEXT_REF.exec(n.ref)![1]);
      return {
        path: readerPathOf(n.ref)!,
        edition: { id: PRIMARY, name: edition.label },
        title: n.labels.th ?? n.ref,
        pitaka: pitakaOfVolume(volume)!,
        volume,
        item: item ?? n.summary?.firstItem ?? null,
      };
    };
    const texts = (nodes: ApiNode[]) => nodes.filter((n) => readerPathOf(n.ref));

    if ('volume' in q) {
      if (!pitakaOfVolume(q.volume)) return { ok: true, value: [] };
      const vol = await this.node(`luang-b${q.volume}`);
      if (!vol.ok) return vol.reason === 'not_found' ? { ok: true, value: [] } : vol;
      const { item } = q;
      const found = texts(vol.value.children).filter((n) => {
        const { firstItem: a, lastItem: b } = n.summary ?? {};
        return item === null || (!!a && !!b && a <= item && item <= b);
      });
      return { ok: true, value: found.slice(0, limit).map((n) => hit(n, item)) };
    }

    const term = sameName(q.name);
    if (!term) return { ok: true, value: [] };
    const trees = await Promise.all(
      Object.values(PITAKA_ROOT).map((root) =>
        this.api.get<{ nodes: ApiNode[] }>(`/v2/${COLLECTION}/tree?parent=${root}&depth=2`),
      ),
    );
    const nodes: ApiNode[] = [];
    for (const t of trees) {
      if (!t.ok) return { ok: false, reason: 'unavailable' };
      nodes.push(...texts(t.value.nodes));
    }
    return {
      ok: true,
      value: closest(nodes, (n) => n.labels.th ?? '', term, limit).map((n) => hit(n)),
    };
  }

  /** Search for the search provider: lexical, not cached (the API sends no-store). */
  async searchRaw(q: string): Promise<Got<{ hits: ApiSearchHit[] }>> {
    const term = q.trim().slice(0, 200);
    return this.api.get<{ hits: ApiSearchHit[] }>(
      `/v2/search?q=${encodeURIComponent(term)}&c=${COLLECTION}`,
      { cache: false },
    );
  }
}

export const readerPathOf = (ref: string): string | null => {
  const m = TEXT_REF.exec(ref);
  if (!m) return null;
  const p = pitakaOfVolume(Number(m[1]));
  return p ? `${p}/luang-b${m[1]}/${ref}` : null;
};
export { PRIMARY as PRIMARY_EDITION, unwrap, thaiDigits };
