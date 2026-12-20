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

const FROM_PARAM: Record<string, Pitaka> = { V: 'vinaya', S: 'sutta', A: 'abhidhamma' };

/**
 * /knowledge/tipitaka (TipiTree · TipiTreeAll · TipiTreePad · TipiTreeM): the three pitakas as a contents tree in an
 * app frame (no footer). `?p=V|S|A` opens with one pitaka chosen (TipiTreeMV).
 */
export default async function Tipitaka({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  const trees = await Promise.all(PITAKAS.map((p) => corpus().tree(p)));
  if (trees.some((r) => !r.ok))
    return (
      <Shell next="/knowledge/tipitaka">
        <CorpusUnavailable retry="/knowledge/tipitaka" />
      </Shell>
    );
  const initialOnly = FROM_PARAM[(await searchParams).p ?? ''] ?? 'all';
  return (
    <Shell
      next="/knowledge/tipitaka"
      footer={false}
      fab={false}
      back={{ href: '/knowledge', title: t.treeTitle }}
      className="flex flex-col"
    >
      <TreeExplorer
        initialOnly={initialOnly}
        head={
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col">
              <nav
                aria-label="ตำแหน่ง"
                className="hidden flex-wrap items-center gap-x-[6px] text-[15px] text-ink-muted md:flex"
              >
                <Link href="/knowledge" className="text-ink-muted no-underline">
                  {t.title}
                </Link>
                <span aria-hidden="true">›</span>
                <b className="text-ink">{t.tipitaka}</b>
              </nav>
              <h1 className="text-[24px] font-bold leading-[1.4] max-md:sr-only">{t.treeTitle}</h1>
            </div>
            <nav
              aria-label={t.treeTitle}
              className="inline-flex flex-none gap-1 rounded-[12px] bg-surface-subtle p-1 text-[15px] font-bold"
            >
              <span
                aria-current="page"
                className="flex min-h-10 items-center rounded-[9px] bg-surface px-4 text-ink shadow-[0_1px_3px_rgba(17,15,13,.12)]"
              >
                {t.explorer.tabTree}
              </span>
              <Link
                href="/knowledge/tipitaka/volumes"
                className="flex min-h-10 items-center rounded-[9px] px-4 text-ink-muted no-underline hover:text-ink"
              >
                {t.explorer.tabVolumes}
              </Link>
            </nav>
          </div>
        }
        banner={<SampleBanner />}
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
    </Shell>
  );
}
