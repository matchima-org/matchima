/** Name matching for find(), the same in every connector. */

/** Spaces, brackets and dots do not count: "มหา สติ" finds "มหาสติ…", and a list number never blocks a match. */
export const sameName = (s: string) =>
  s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s[\]().·]/g, '');

/** Entries whose name holds the term: whole-name matches first, then names that begin with it, then the corpus order. */
export function closest<T>(all: T[], name: (x: T) => string, term: string, limit: number): T[] {
  const rank = (x: T) => {
    const n = sameName(name(x)).replace(/^[๐-๙\d]+/, '');
    return n === term ? 0 : n.startsWith(term) ? 1 : 2;
  };
  return all
    .filter((x) => sameName(name(x)).includes(term))
    .map((x, i) => ({ x, i, r: rank(x) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, limit)
    .map(({ x }) => x);
}
