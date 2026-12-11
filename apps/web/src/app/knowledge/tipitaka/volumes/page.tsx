import type { Metadata } from 'next';
import Link from 'next/link';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus, type Pitaka } from '@/lib/corpus';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.volumesTitle };
export const dynamic = 'force-dynamic';
const PITAKAS: Pitaka[] = ['vinaya', 'sutta', 'abhidhamma'];

/** /knowledge/tipitaka/volumes (TipiVolMap · TipiVolMapM): 45 volumes grouped by pitaka. */
export default async function Volumes() {
  const r = await corpus().volumes();
  if (!r.ok)
    return (
      <Shell next="/knowledge/tipitaka/volumes">
        <CorpusUnavailable retry="/knowledge/tipitaka/volumes" />
      </Shell>
    );
  return (
    <Shell next="/knowledge/tipitaka/volumes">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-5 py-10 md:px-10">
        <nav aria-label="ตำแหน่ง" className="text-[14px] text-ink-muted">
          <Link href="/knowledge">{t.title}</Link> ›{' '}
          <Link href="/knowledge/tipitaka">{t.tipitaka}</Link> › {t.volumesTitle}
        </nav>
        <h1 className="text-[32px] leading-[1.35]">{t.volumesTitle}</h1>
        <SampleBanner />
        {PITAKAS.map((p) => (
          <section key={p} aria-labelledby={`v-${p}`} className="flex flex-col gap-3">
            <h2 id={`v-${p}`} className="text-[22px]">
              {t.pitaka[p].name}
            </h2>
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {r.value
                .filter((v) => v.pitaka === p)
                .map((v) => (
                  <li key={v.n} id={`v${v.n}`}>
                    <Link
                      href={`/knowledge/tipitaka#${p}`}
                      className="flex min-h-[72px] flex-col justify-center rounded-md border border-line bg-surface px-4 py-2 text-ink no-underline hover:border-kasaya-deep hover:text-ink"
                    >
                      <b>{t.vol(thaiNum(v.n))}</b>
                      <span className="text-[14px] text-ink-muted">{v.title}</span>
                    </Link>
                  </li>
                ))}
            </ol>
          </section>
        ))}
      </div>
    </Shell>
  );
}
