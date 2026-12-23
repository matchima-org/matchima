import 'server-only';
import type { BoardTagInput } from '@matchima/shared';
import { knowledge } from '@/i18n/th-knowledge';
import { corpus, type Doc, type Pitaka } from '../corpus';
import { editionLabel, parseTextQuery, tagLabel, volumeItem } from './text';

/** Rows in the popup. */
const LIMIT = 8;

const pitakaName = (path: string) => knowledge.pitaka[path.split('/')[0] as Pitaka]?.name ?? '';

/** What someone typed after "@", looked up in the corpus: only editions the reading room opens (owner decision 9). */
export async function findSuttas(raw: string): Promise<BoardTagInput[] | 'unavailable'> {
  const q = parseTextQuery(raw);
  if (!q) return [];
  const r = await corpus().find(q, LIMIT);
  if (!r.ok) return r.reason === 'not_found' ? [] : 'unavailable';
  return r.value.map((h) => {
    const ref = volumeItem(h.volume, h.item);
    return {
      label: tagLabel(h.title, ref),
      path: h.path,
      edition: h.edition.id,
      n: h.item,
      title: h.title,
      ref,
      pitaka: pitakaName(h.path),
      editionName: h.edition.name,
    };
  });
}

/** Item numbers of a text as numbers, in Thai digits in the corpus. */
const items = (doc: Doc) =>
  doc.paragraphs
    .filter((p) => p.n)
    .map((p) => Number(p.n.replace(/[๐-๙]/g, (d) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)))));

/** One text at one item, with the names the corpus gives it; null when it does not open there. */
function tagOf(doc: Doc, n: number | null): BoardTagInput | null {
  const all = items(doc);
  const inside = n === null ? all.length === 0 : n >= Math.min(...all) && n <= Math.max(...all);
  if (!doc.path || !doc.volume || !inside) return null;
  const ref = volumeItem(doc.volume, n);
  return {
    label: tagLabel(doc.title, ref),
    path: doc.path,
    edition: doc.source.edition.id,
    n,
    title: doc.title,
    ref,
    pitaka: pitakaName(doc.path),
    editionName: doc.source.edition.name,
  };
}

/** The tag for "ตั้งกระทู้อ้างข้อนี้" in the reading room; the first item when none is named. */
export async function tagFor(
  path: string,
  edition?: string,
  n?: number,
): Promise<BoardTagInput | null> {
  const r = await corpus().read(path, edition);
  if (!r.ok) return null;
  const first = items(r.value)[0] ?? null;
  return tagOf(r.value, n ?? first) ?? tagOf(r.value, first);
}

/** Name of a text for the "กรองตามพระสูตร" chip. */
export async function suttaTitle(path: string): Promise<string | null> {
  const r = await corpus().read(path);
  return r.ok ? r.value.title : null;
}

/**
 * Every tag a browser sends, checked against the corpus before the api stores it: the text opens in that edition at
 * that item, and its names are written again from the corpus. A tag that says anything else is refused.
 */
export async function resolveTags(
  tags: BoardTagInput[],
): Promise<BoardTagInput[] | 'invalid' | 'unavailable'> {
  const out: BoardTagInput[] = [];
  for (const t of tags) {
    const r = await corpus().read(t.path, t.edition);
    if (!r.ok) return r.reason === 'not_found' ? 'invalid' : 'unavailable';
    const own = tagOf(r.value, t.n);
    if (!own || own.path !== t.path || own.edition !== t.edition) return 'invalid';
    if (t.label !== own.label && t.label !== editionLabel(own.label, own.editionName))
      return 'invalid';
    out.push({ ...own, label: t.label });
  }
  return out;
}
