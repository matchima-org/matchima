import { assertContentFakeAllowed } from '@matchima/shared';
import { closest, sameName } from './names';
import {
  permalink,
  type Commentary,
  type CommentaryItem,
  type CorpusConnector,
  type Doc,
  type Edition,
  type Fetched,
  type Pitaka,
  type SourceInfo,
  type TextHit,
  type TextQuery,
  type TreeNode,
  type Volume,
} from './types';

/**
 * Stand-in for the arnon.online corpus. Every name and paragraph is a bracketed placeholder or says plainly that
 * it is sample text: nothing here is scripture (work order: no scripture import). Never calls the network.
 * Refuses to run in production unless SITE_MODE=preview (sample content only). "Cannot reach the corpus" is simulated with `down: true`, the env var
 * FAKE_CORPUS_DOWN=1, or any path / corpus / ref containing "unavailable".
 */
export const SAMPLE_NOTE = 'ข้อความตัวอย่างสำหรับทดสอบการจัดหน้า ไม่ใช่ข้อความจากคัมภีร์';

const EDITIONS: Edition[] = [
  {
    id: 'main',
    name: '[ฉบับหลัก]',
    language: 'ภาษาไทย',
    publisher: '[ผู้จัดทำ]',
    year: '[ปี]',
    license: '[สัญญาอนุญาต]',
    rightsLevel: 0,
    volumes: 45,
    primary: true,
  },
  {
    id: 'pali',
    name: '[ฉบับบาลี]',
    language: 'ภาษาบาลี',
    publisher: '[ผู้จัดทำ]',
    year: '[ปี]',
    license: '[สัญญาอนุญาต]',
    rightsLevel: 0,
    volumes: 45,
  },
];

export const PITAKA_VOLUMES: Record<Pitaka, [number, number]> = {
  vinaya: [1, 8],
  sutta: [9, 33],
  abhidhamma: [34, 45],
};
const pitakaOf = (n: number): Pitaka =>
  n <= PITAKA_VOLUMES.vinaya[1] ? 'vinaya' : n <= PITAKA_VOLUMES.sutta[1] ? 'sutta' : 'abhidhamma';

const thaiDigits = (n: number) => String(n).replace(/\d/g, (d) => '๐๑๒๓๔๕๖๗๘๙'[Number(d)]!);

const GROUPS = 2;
const LEAVES = 3;
/** Numbered paragraphs in every sample text. */
const ITEMS = 4;

export class FakeCorpusConnector implements CorpusConnector {
  readonly name = 'fake';
  constructor(private readonly opts: { down?: boolean; now?: () => Date } = {}) {}

  private guard(...keys: string[]): Fetched<never> | null {
    assertContentFakeAllowed('FakeCorpusConnector');
    const down =
      this.opts.down ||
      (typeof process !== 'undefined' && process.env.FAKE_CORPUS_DOWN === '1') ||
      keys.some((k) => k.includes('unavailable'));
    return down ? { ok: false, reason: 'unavailable' } : null;
  }

  private source(editionId = 'main'): SourceInfo {
    return {
      corpus: 'arnon.online',
      edition: EDITIONS.find((e) => e.id === editionId) ?? EDITIONS[0]!,
      retrievedAt: (this.opts.now?.() ?? new Date()).toISOString(),
    };
  }

  async editions(): Promise<Fetched<Edition[]>> {
    return this.guard() ?? { ok: true, value: EDITIONS };
  }

  async edition(id: string): Promise<Fetched<Edition>> {
    const g = this.guard(id);
    if (g) return g;
    const e = EDITIONS.find((x) => x.id === id);
    return e ? { ok: true, value: e } : { ok: false, reason: 'not_found' };
  }

  async volumes(): Promise<Fetched<Volume[]>> {
    return (
      this.guard() ?? {
        ok: true,
        value: Array.from({ length: 45 }, (_, i) => ({
          n: i + 1,
          pitaka: pitakaOf(i + 1),
          title: `[ชื่อเล่ม ${thaiDigits(i + 1)}]`,
        })),
      }
    );
  }

  async tree(pitaka: Pitaka): Promise<Fetched<TreeNode[]>> {
    const g = this.guard(pitaka);
    if (g) return g;
    return {
      ok: true,
      value: Array.from({ length: GROUPS }, (_, gi) => ({
        id: `${pitaka}/s${gi + 1}`,
        label: `[หมวดตัวอย่าง ${thaiDigits(gi + 1)}]`,
        count: `${thaiDigits(LEAVES)} เรื่อง`,
        children: Array.from({ length: LEAVES }, (_, li) => ({
          id: `${pitaka}/s${gi + 1}/s${gi + 1}-${li + 1}`,
          label: `[เรื่องตัวอย่าง ${thaiDigits(gi + 1)}.${thaiDigits(li + 1)}]`,
          path: `${pitaka}/s${gi + 1}/s${gi + 1}-${li + 1}`,
        })),
      })),
    };
  }

  private sampleDoc(
    corpus: string,
    ref: string,
    title: string,
    crumbs: string[],
    edition?: string,
  ): Doc {
    return {
      corpus,
      ref,
      title,
      crumbs,
      paragraphs: Array.from({ length: ITEMS }, (_, i) => ({
        n: thaiDigits(i + 1),
        text: `[${SAMPLE_NOTE}] ย่อหน้าที่ ${thaiDigits(i + 1)} ใช้ดูขนาดตัวอักษร ระยะบรรทัด เลขข้อ และการตัดคำภาษาไทยในห้องอ่าน เนื้อหาจริงจะมาจากคลังเมื่อได้รับอนุมัติให้นำเข้าแล้วเท่านั้น`,
      })),
      source: this.source(edition),
      permalink: permalink(corpus, ref),
    };
  }

  async read(path: string, edition?: string): Promise<Fetched<Doc>> {
    const g = this.guard(path);
    if (g) return g;
    const m = /^(vinaya|sutta|abhidhamma)\/s(\d+)\/s\2-(\d+)$/.exec(path);
    if (!m) return { ok: false, reason: 'not_found' };
    const [pitaka, gi, li] = [m[1] as Pitaka, Number(m[2]), Number(m[3])];
    if (gi < 1 || gi > GROUPS || li < 1 || li > LEAVES) return { ok: false, reason: 'not_found' };
    const at = (l: number) => ({
      path: `${pitaka}/s${gi}/s${gi}-${l}`,
      title: `[เรื่องตัวอย่าง ${thaiDigits(gi)}.${thaiDigits(l)}]`,
    });
    const doc = this.sampleDoc(
      'tipitaka',
      `${pitaka}.s${gi}.${li}`,
      at(li).title,
      [`[หมวดตัวอย่าง ${thaiDigits(gi)}]`],
      edition,
    );
    return {
      ok: true,
      value: {
        ...doc,
        path,
        volume: PITAKA_VOLUMES[pitaka][0],
        editions: EDITIONS.map(({ id, name, language }) => ({ id, name, language })),
        prev: li > 1 ? at(li - 1) : undefined,
        next: li < LEAVES ? at(li + 1) : undefined,
      },
    };
  }

  async document(corpus: string, ref: string): Promise<Fetched<Doc>> {
    const g = this.guard(corpus, ref);
    if (g) return g;
    if (
      !/^[a-z0-9-]{1,40}$/.test(corpus) ||
      !/^[A-Za-z0-9._-]{1,80}$/.test(ref) ||
      ref === 'missing'
    )
      return { ok: false, reason: 'not_found' };
    return { ok: true, value: this.sampleDoc(corpus, ref, '[ชื่อเอกสาร]', ['[หมวด]']) };
  }

  async commentaries(kind: Commentary): Promise<Fetched<CommentaryItem[]>> {
    const g = this.guard(kind);
    if (g) return g;
    return {
      ok: true,
      value: Array.from({ length: 3 }, (_, i) => ({
        id: `${kind}-${i + 1}`,
        title: `[ชื่อคัมภีร์ตัวอย่าง ${thaiDigits(i + 1)}]`,
        explains: `[อธิบายเล่ม / เรื่องในพระไตรปิฎก]`,
        source: this.source(),
      })),
    };
  }

  /** Every sample text stands in the first volume of its pitaka and has items ๑–๔, in both sample editions. */
  async find(q: TextQuery, limit: number): Promise<Fetched<TextHit[]>> {
    const name = 'name' in q ? sameName(q.name) : '';
    const g = this.guard(name);
    if (g) return g;
    const all: TextHit[] = [];
    for (const pitaka of Object.keys(PITAKA_VOLUMES) as Pitaka[]) {
      const t = await this.tree(pitaka);
      if (!t.ok) return t;
      for (const leaf of t.value.flatMap((n) => n.children ?? []))
        for (const { id, name: edition } of EDITIONS)
          all.push({
            path: leaf.path!,
            edition: { id, name: edition },
            title: leaf.label,
            pitaka,
            volume: PITAKA_VOLUMES[pitaka][0],
            item: 1,
          });
    }
    if (!('volume' in q))
      return { ok: true, value: name ? closest(all, (x) => x.title, name, limit) : [] };
    const { volume, item } = q;
    if (item !== null && (item < 1 || item > ITEMS)) return { ok: true, value: [] };
    return {
      ok: true,
      value: all
        .filter((x) => x.volume === volume)
        .slice(0, limit)
        .map((x) => ({ ...x, item: item ?? 1 })),
    };
  }
}
