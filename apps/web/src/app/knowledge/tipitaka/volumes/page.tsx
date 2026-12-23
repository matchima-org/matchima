import type { Metadata } from 'next';
import Link from 'next/link';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus, type Pitaka } from '@/lib/corpus';
import { PITAKA_VOLUMES } from '@/lib/corpus/fake';
import { VolumeGrid } from '@/components/knowledge/volume-grid';
import { VolumeChart } from '@/components/knowledge/volume-spines';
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
  const lead = main ? `${main.name} · ${t.volumesMapLead}` : t.volumesMapLead;
  return (
    <Shell
      next="/knowledge/tipitaka/volumes"
      footer={false}
      fab={false}
      back={{ href: '/knowledge/tipitaka', title: t.volumesBar }}
      className="flex flex-col"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {/* One h1 for every width; the phone and desktop titles below are drawn text (MO-10-11 pattern). */}
        <h1 className="sr-only">{t.volumesMapTitle}</h1>
        {/* From 768px (TipiVolMap): crumb row on cream, then a maroon strip with title, lead and the view switch at the right. */}
        <nav
          aria-label="ตำแหน่ง"
          className="wrap hidden flex-none items-center gap-2 py-3 text-[15px] text-ink-muted md:flex"
        >
          <Link
            href="/knowledge"
            className="inline-flex min-h-8 items-center text-ink-muted no-underline hover:text-ink"
          >
            {t.title}
          </Link>
          <span aria-hidden="true">›</span>
          <Link
            href="/knowledge/tipitaka"
            className="inline-flex min-h-8 items-center text-ink-muted no-underline hover:text-ink"
          >
            {t.tipitaka}
          </Link>
          <span aria-hidden="true">›</span>
          <span aria-current="page" className="font-bold text-ink">
            {t.volumesCrumb}
          </span>
        </nav>
        <section
          data-testid="hero"
          className="hidden flex-none bg-maroon-deep bg-[radial-gradient(38%_140%_at_62%_0%,rgba(255,255,255,.07),rgba(255,255,255,0))] text-surface md:block"
        >
          <div className="wrap flex flex-wrap items-center justify-between gap-6 py-8">
            <div className="flex min-w-0 flex-col gap-3">
              <p
                aria-hidden="true"
                className="font-serif text-[30px] font-bold leading-[1.35] text-surface"
              >
                {t.volumesMapTitle}
              </p>
              <p className="max-w-[684px] text-[19px] leading-[1.7] text-surface/[.82]">{lead}</p>
            </div>
            <nav
              aria-label={t.treeTitle}
              className="inline-flex flex-none gap-1 rounded-[12px] bg-surface/[.12] p-1 text-[15px] font-bold"
            >
              <Link
                href="/knowledge/tipitaka"
                className="flex min-h-10 items-center rounded-[9px] px-4 text-surface no-underline hover:text-surface"
              >
                {t.explorer.tabTree}
              </Link>
              <span
                aria-current="page"
                className="flex min-h-10 items-center rounded-[9px] bg-surface/[.16] px-4 text-surface"
              >
                {t.explorer.tabVolumes}
              </span>
            </nav>
          </div>
        </section>
        {/* Phone (TipiVolMapM): no maroon band, no chart; kicker, title, lead, then the volumes by pitaka. */}
        <header className="wrap flex flex-col gap-2 pb-2 pt-5 md:hidden">
          <span className="text-[14px] font-bold text-kasaya-deep">{t.volumesKicker}</span>
          <p aria-hidden="true" className="font-serif text-[26px] font-bold leading-[1.35]">
            {t.volumesListTitle}
          </p>
          <p className="text-[17px] leading-[1.7] text-ink-muted">
            {main ? `${main.name} · ${t.volumesListLead}` : t.volumesListLead}
          </p>
        </header>
        <div className="wrap flex flex-col gap-6 py-6 md:py-8">
          <SampleBanner />
          <div className="hidden md:block">
            <VolumeChart volumes={r.value} href={(n) => `#v${n}`} />
          </div>
          {PITAKAS.map((p) => {
            const [a, b] = PITAKA_VOLUMES[p];
            return (
              <section key={p} aria-labelledby={`v-${p}`} className="flex flex-col gap-3">
                <h2
                  id={`v-${p}`}
                  className="flex flex-col gap-1 text-[21px] font-bold sm:flex-row sm:items-baseline sm:gap-2 md:text-[19px]"
                >
                  {t.pitaka[p].name}
                  <span className="font-sans text-[14px] font-normal text-ink-muted md:font-serif md:text-[15px]">
                    {t.vols(thaiNum(a), thaiNum(b))}
                  </span>
                </h2>
                <VolumeGrid pitaka={p} volumes={r.value.filter((v) => v.pitaka === p)} />
              </section>
            );
          })}
        </div>
      </div>
    </Shell>
  );
}
