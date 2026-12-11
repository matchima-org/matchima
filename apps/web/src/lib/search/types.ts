/** Search (work order step 6) behind `SearchProvider`; FakeSearchProvider searches the fake corpus only. */
export interface SearchHit {
  title: string;
  crumbs: string;
  volume?: number;
  edition: string;
  /** Reader path under /knowledge/tipitaka/. */
  path: string;
  snippet: string;
  layer: 'buddhavacana' | 'commentary';
}
export type SearchResult = { ok: true; hits: SearchHit[] } | { ok: false; reason: 'unavailable' };
export interface SearchProvider {
  readonly name: string;
  search(q: string): Promise<SearchResult>;
}
