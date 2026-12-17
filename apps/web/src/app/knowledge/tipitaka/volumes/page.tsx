import type { Metadata } from 'next';
import Link from 'next/link';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Hero } from '@/components/site/hero';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus, type Pitaka } from '@/lib/corpus';
import { PITAKA_VOLUMES } from '@/lib/corpus/fake';
import { VolumeGrid } from '@/components/knowledge/volume-grid';
import { VolumeSpines } from '@/components/knowledge/volume-spines';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.volumesMapTitle };
export const dynamic = 'force-dynamic';
const PITAKAS: Pitaka[] = ['vinaya', 'sutta', 'abhidhamma'];

/** /knowledge/tipitaka/volumes (TipiVolMap · TipiVolMapM): 45 volumes grouped by pitaka. */
export default async function Volumes() {
  const [r, eds] = await Promise.all([corpus().volumes(), corpus().editions()]);
  const main = eds.ok ? eds.value.find((e) => e.primary) : undefined;
  if (!r.ok)
    return (
      <Shell next="/knowledge/tipitaka/volumes">
        <CorpusUnavailable retry="/knowledge/tipitaka/volumes" />
      </Shell>
    );
  return (
    <Shell next="/knowledge/tipitaka/volumes">
      <Hero
        crumbs={[[t.title, '/knowledge'], [t.tipitaka, '/knowledge/tipitaka'], [t.volumesCrumb]]}
        title={t.volumesMapTitle}
        lead={main ? `${main.name} · ${t.volumesMapLead}` : t.volumesMapLead}
      >
        <nav
          aria-label={t.treeTitle}
          className="mt-2 flex self-start rounded-full border border-surface/40 bg-surface/10 p-1 text-[14px] font-semibold"
        >
          <Link
            href="/knowledge/tipitaka"
            className="flex min-h-[40px] items-center rounded-full px-5 text-surface no-underline hover:text-surface"
          >
            {t.explorer.tabTree}
          </Link>
          <span
            aria-current="page"
            className="flex min-h-[40px] items-center rounded-full bg-brand-cream px-5 text-maroon-raised"
          >
            {t.explorer.tabVolumes}
          </span>
        </nav>
      </Hero>
      <div className="wrap flex flex-col gap-6 py-10">
        <SampleBanner />
        <div className="hidden rounded-lg border border-line bg-surface p-5 md:block">
          <VolumeSpines volumes={r.value} href={(n) => `#v${n}`} />
        </div>
        <nav aria-label={t.explorer.pitakaChips} className="flex flex-wrap gap-2">
          {PITAKAS.map((p) => (
            <a
              key={p}
              href={`#v-${p}`}
              className="flex min-h-touch items-center rounded-full border border-border bg-surface px-4 text-[14px] font-semibold text-ink no-underline hover:border-kasaya-deep hover:text-ink"
            >
              {t.explorer.short[p]} {PITAKA_VOLUMES[p].map(thaiNum).join('–')}
            </a>
          ))}
        </nav>
        {PITAKAS.map((p) => {
          const [a, b] = PITAKA_VOLUMES[p];
          return (
            <section key={p} aria-labelledby={`v-${p}`} className="flex flex-col gap-3">
              <h2
                id={`v-${p}`}
                className="flex items-baseline gap-2 font-sans text-[20px] font-semibold"
              >
                {t.pitaka[p].name}
                <span className="text-[14px] font-normal text-ink-muted">
                  {t.vols(thaiNum(a), thaiNum(b))}
                </span>
              </h2>
              <VolumeGrid pitaka={p} volumes={r.value.filter((v) => v.pitaka === p)} />
            </section>
          );
        })}
        {main && (
          <p className="text-[14px] text-ink-muted">
            {t.reader.edition}: {main.name} · {main.license} ·{' '}
            <Link href={`/knowledge/sources/${main.id}`} className="font-semibold underline">
              {t.sources.see}
            </Link>
          </p>
        )}
      </div>
    </Shell>
  );
}
