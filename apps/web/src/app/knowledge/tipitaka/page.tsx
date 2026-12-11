import type { Metadata } from 'next';
import Link from 'next/link';
import { TreeList } from '@/components/knowledge/tree-list';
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
      <div className="mx-auto flex max-w-[1000px] flex-col gap-6 px-5 py-10 md:px-10">
        <nav aria-label="ตำแหน่ง" className="text-[14px] text-ink-muted">
          <Link href="/knowledge">{t.title}</Link> › {t.tipitaka}
        </nav>
        <h1 className="text-[32px] leading-[1.35]">{t.treeTitle}</h1>
        <p className="text-ink-muted">{t.treeLead}</p>
        <SampleBanner />
        <Link href="/knowledge/tipitaka/volumes" className="self-start font-semibold underline">
          {t.tools.volumes![0]} ›
        </Link>
        {PITAKAS.map((p, i) => {
          const r = trees[i]!;
          const [a, b] = PITAKA_VOLUMES[p];
          return (
            <section
              key={p}
              id={p}
              aria-labelledby={`h-${p}`}
              className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5"
            >
              <div className="flex flex-wrap items-baseline gap-3">
                <h2 id={`h-${p}`} className="text-[22px]">
                  {t.pitaka[p].name}
                </h2>
                <span className="text-[14px] text-ink-muted">{t.vols(thaiNum(a), thaiNum(b))}</span>
              </div>
              {r.ok && <TreeList nodes={r.value} />}
            </section>
          );
        })}
      </div>
    </Shell>
  );
}
