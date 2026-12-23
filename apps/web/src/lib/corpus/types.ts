/**
 * arnon.online corpus connector (work order §3, step 4). Every text outside หอไตร's own pages comes through this
 * interface and always carries its source and edition. The provider/contract is not agreed yet, so the app uses
 * FakeCorpusConnector (sample data that is obviously not scripture) and never calls arnon.online.
 */

/** Permanent identifiers stay on arnon.in.th: never change IDENTITY_ORIGIN or the /id/ part (work order §3). */
export const IDENTITY_ORIGIN = 'https://arnon.in.th';
export const permalink = (corpus: string, ref: string) =>
  `${IDENTITY_ORIGIN}/id/${encodeURIComponent(corpus)}/${encodeURIComponent(ref)}`;

export type Pitaka = 'vinaya' | 'sutta' | 'abhidhamma';
export type Commentary = 'atthakatha' | 'tika' | 'anutika';

export interface Edition {
  id: string;
  name: string;
  language: string;
  publisher: string;
  year: string;
  license: string;
  /** 0 = not checked … 3 = rights fully checked (board LibSourceDesktop). */
  rightsLevel: 0 | 1 | 2 | 3;
  /** Volumes in this edition (0 when not volume-based). */
  volumes: number;
  primary?: boolean;
}

/** Where a text came from. `corpus` is always the arnon.online store for now. */
export interface SourceInfo {
  corpus: 'arnon.online';
  edition: Edition;
  retrievedAt: string;
}

export interface Volume {
  n: number;
  pitaka: Pitaka;
  title: string;
}

export interface TreeNode {
  id: string;
  label: string;
  count?: string;
  /** Present on leaves: open in the reader at /knowledge/tipitaka/<path>. */
  path?: string;
  children?: TreeNode[];
}

export interface Paragraph {
  n: string;
  text: string;
}

export interface Doc {
  corpus: string;
  ref: string;
  /** Its own reader path. Set by read(): a volume path opens the volume's first text, and this is that text's path. */
  path?: string;
  title: string;
  crumbs: string[];
  volume?: number;
  paragraphs: Paragraph[];
  source: SourceInfo;
  permalink: string;
  /** Every edition that holds this text, when there is more than one; the reader then shows its edition and language switch. */
  editions?: Pick<Edition, 'id' | 'name' | 'language'>[];
  prev?: { path: string; title: string };
  next?: { path: string; title: string };
}

export interface CommentaryItem {
  id: string;
  title: string;
  explains: string;
  source: SourceInfo;
}

/** What someone typed after "@": a name, or a volume and an item ("๙/๑", "9-1", "เล่ม ๙ ข้อ ๑"). */
export type TextQuery = { name: string } | { volume: number; item: number | null };

/** One text in one edition that the reading room opens, as an @ tag names it. */
export interface TextHit {
  /** Reader path under /knowledge/tipitaka/. */
  path: string;
  edition: Pick<Edition, 'id' | 'name'>;
  title: string;
  pitaka: Pitaka;
  volume: number;
  /** The item asked for, or the first item of the text; null when the text has no item numbers. */
  item: number | null;
}

/** A fetch either works, finds nothing, or the corpus cannot be reached right now. */
export type Fetched<T> =
  { ok: true; value: T } | { ok: false; reason: 'not_found' | 'unavailable' };

export interface CorpusConnector {
  readonly name: string;
  editions(): Promise<Fetched<Edition[]>>;
  edition(id: string): Promise<Fetched<Edition>>;
  volumes(): Promise<Fetched<Volume[]>>;
  /** Contents of one pitaka. `open`: a group id segment to expand when the connector lists groups only. */
  tree(pitaka: Pitaka, open?: string): Promise<Fetched<TreeNode[]>>;
  /** A text inside หอไตร's Tipitaka, by reader path (fake: `sutta/s1/s1-1`; arnon: `sutta/luang-b9/luang-b9-1`, or a volume `sutta/luang-b9`). */
  read(path: string, edition?: string): Promise<Fetched<Doc>>;
  /** Any other document in the arnon.online store (/library/[corpus]/[ref]). */
  document(corpus: string, ref: string): Promise<Fetched<Doc>>;
  commentaries(kind: Commentary): Promise<Fetched<CommentaryItem[]>>;
  /** Texts by name or by volume and item, only in the editions the reading room opens (@ tags of ลานสนทนา). */
  find(q: TextQuery, limit: number): Promise<Fetched<TextHit[]>>;
}
