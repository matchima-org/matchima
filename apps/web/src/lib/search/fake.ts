import { assertContentFakeAllowed } from '@matchima/shared';
import { FakeCorpusConnector } from '../corpus/fake';
import type { Pitaka, TreeNode } from '../corpus/types';
import type { SearchHit, SearchProvider, SearchResult } from './types';

/** Matches the query against the fake corpus titles and sample paragraphs. No index, no network; refuses in production unless SITE_MODE=preview. */
export class FakeSearchProvider implements SearchProvider {
  readonly name = 'fake';
  constructor(private readonly corpus = new FakeCorpusConnector()) {}

  async search(q: string): Promise<SearchResult> {
    assertContentFakeAllowed('FakeSearchProvider');
    const term = q.trim();
    if (!term) return { ok: true, hits: [] };
    const hits: SearchHit[] = [];
    for (const p of ['vinaya', 'sutta', 'abhidhamma'] as Pitaka[]) {
      const t = await this.corpus.tree(p);
      if (!t.ok) return { ok: false, reason: 'unavailable' };
      const leaves = t.value.flatMap((g: TreeNode) => g.children ?? []);
      for (const leaf of leaves) {
        const d = await this.corpus.read(leaf.path!);
        if (!d.ok) continue;
        const para = d.value.paragraphs.find((x) => x.text.includes(term));
        if (!leaf.label.includes(term) && !para) continue;
        hits.push({
          title: d.value.title,
          crumbs: d.value.crumbs.join(' › '),
          volume: d.value.volume,
          edition: d.value.source.edition.name,
          path: leaf.path!,
          snippet: (para ?? d.value.paragraphs[0]!).text,
          layer: 'buddhavacana',
        });
      }
    }
    return { ok: true, hits };
  }
}
