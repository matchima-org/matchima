import { knowledge } from '@/i18n/th-knowledge';
import { ArnonCorpusConnector, pitakaOfVolume, readerPathOf, unwrap } from '../corpus/arnon';
import type { SearchHit, SearchProvider, SearchResult } from './types';

/**
 * Lexical search of the arnon.online Tipitaka (no AI). Only hits that open in หอไตร's reader are kept: the Thai royal
 * edition (refs `luang-b<vol>-<n>`) with a shippable edition. Each hit names its edition.
 */
export class ArnonSearchProvider implements SearchProvider {
  readonly name = 'arnon';
  constructor(private readonly corpus: ArnonCorpusConnector) {}

  async search(q: string): Promise<SearchResult> {
    if (!q.trim()) return { ok: true, hits: [] };
    const r = await this.corpus.searchRaw(q);
    if (!r.ok) return { ok: false, reason: 'unavailable' };
    const hits: SearchHit[] = [];
    const seen = new Set<string>();
    for (const h of r.value.hits ?? []) {
      const path = readerPathOf(h.ref);
      if (!path || seen.has(path) || !h.readable || !h.edition?.canShipText || !h.snippet) continue;
      seen.add(path);
      const volume = Number(/^luang-b(\d+)-/.exec(h.ref)![1]);
      hits.push({
        title: h.label,
        crumbs: knowledge.pitaka[pitakaOfVolume(volume)!].name,
        volume,
        edition: h.edition.label,
        path,
        snippet: unwrap(h.snippet.text),
        layer: 'buddhavacana',
      });
    }
    return { ok: true, hits };
  }
}
