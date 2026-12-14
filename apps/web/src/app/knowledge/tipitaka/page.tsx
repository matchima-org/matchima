import type { Metadata } from 'next';
import Link from 'next/link';
import { TreeExplorer } from '@/components/knowledge/tree-explorer';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus, type Pitaka } from '@/lib/corpus';
import { PITAKA_VOLUMES } from '@/lib/corpus/fake';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.treeTitle };
export const dynamic = 'force-dynamic';
const PITAKAS: Pitaka[] = ['vinaya', 'sutta', 'abhidhamma'];

/** /knowledge/tipitaka (TipiTree · TipiTreePad · TipiTreeM): the three pitakas as a contents tree. */
export default async function Tipitaka() {
  const trees = await Promise.all(PITAKAS.map((p) => corpus().tree(p)));
  if (trees.some((r) => !r.ok))
    return (
      <Shell next="/knowledge/tipitaka">
        <CorpusUnavailable retry="/knowledge/tipitaka" />
      </Shell>
    );
  return (
    <Shell next="/knowledge/tipitaka">
      <div className="wrap flex flex-col gap-6 py-8 lg:py-10">
        <nav aria-label="ตำแหน่ง" className="text-[14px] text-ink-muted">
          <Link href="/knowledge" className="text-ink-muted">
            {t.title}
          </Link>{' '}
          › <b className="text-ink">{t.tipitaka}</b>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[28px] leading-[1.35] md:text-[32px]">{t.treeTitle}</h1>
          <nav
            aria-label={t.treeTitle}
            className="flex rounded-full border border-border bg-surface p-1 text-[14px] font-semibold"
          >
            <span
              aria-current="page"
              className="flex min-h-[40px] items-center rounded-full bg-kasaya-deep px-5 text-surface"
            >
              {t.explorer.tabTree}
            </span>
            <Link
              href="/knowledge/tipitaka/volumes"
              className="flex min-h-[40px] items-center rounded-full px-5 text-ink no-underline hover:text-ink"
            >
              {t.explorer.tabVolumes}
            </Link>
          </nav>
        </div>
        <SampleBanner />
        <TreeExplorer
          roots={PITAKAS.map((p, i) => {
            const [a, b] = PITAKA_VOLUMES[p];
            const r = trees[i]!;
            return {
              pitaka: p,
              name: t.pitaka[p].name,
              range: t.vols(thaiNum(a), thaiNum(b)),
              nodes: r.ok ? r.value : [],
            };
          })}
        />
      </div>
    </Shell>
  );
}
