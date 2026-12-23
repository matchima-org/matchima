import type { Metadata } from 'next';
import Link from 'next/link';
import { SampleBanner } from '@/components/knowledge/unavailable';
import { VolumeSpines } from '@/components/knowledge/volume-spines';
import { heroPrimary } from '@/components/site/hero';
import { Shell } from '@/components/site/shell';
import { SectionHead } from '@/components/knowledge/section-head';
import { IconSearch } from '@/components/ui/icons';
import { card, cardSub, cardTitle } from '@/components/learn/learn-page';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus, type Pitaka } from '@/lib/corpus';
import { PITAKA_VOLUMES } from '@/lib/corpus/fake';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.title };
export const dynamic = 'force-dynamic';

const PITAKAS: Pitaka[] = ['vinaya', 'sutta', 'abhidhamma'];
const chip =
  'inline-flex min-h-7 items-center self-start rounded-full bg-sand px-[10px] text-[13px] font-bold text-kasaya-deep';

/** /knowledge (HoTraiHome · HoTraiHomePad · HoTraiHomeM). "อ่านต่อ" and the quick search chips are hidden (no reading history, no imported text). */
export default async function Knowledge() {
  const [vols, eds] = await Promise.all([corpus().volumes(), corpus().editions()]);
  return (
    <Shell next="/knowledge">
      {/* HoTraiHomeM: text block on the maroon band, the search under it on cream; from 768px (HoTraiHomePad) the band holds both columns */}
      <section
        data-testid="hero"
        className="md:bg-maroon-deep md:bg-[radial-gradient(38%_140%_at_62%_0%,rgba(255,255,255,.07),rgba(255,255,255,0))] md:text-surface"
      >
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-6 pb-6 md:grid-cols-2 md:gap-12 md:py-10">
          <div className="flex flex-col gap-3 bg-maroon-deep py-6 text-surface shadow-[0_0_0_100vmax] shadow-maroon-deep [clip-path:inset(0_-100vmax)] md:bg-transparent md:py-0 md:shadow-none md:[clip-path:none]">
            <span className="text-[14px] font-bold leading-[1.45] md:text-[15px]">{t.eyebrow}</span>
            <h1 className="text-[26px] leading-[1.35] text-surface md:text-[38px] md:leading-[1.15]">
              {t.title}
            </h1>
            <p className="max-w-[684px] text-[16px] leading-[1.7] text-surface/[.82] md:text-[19px]">
              {t.lead}
            </p>
            <div>
              <Link href="/knowledge/tipitaka" className={heroPrimary}>
                {t.open}
              </Link>
            </div>
          </div>
          <form action="/search" className="flex flex-col gap-[14px]" role="search">
            <h2 className="text-[18px] font-bold text-ink md:text-[19px] md:text-surface">
              {t.searchTitle}
            </h2>
            <p className="text-[14px] text-ink-muted md:text-[15px] md:text-surface/[.82]">
              {t.searchLead}
            </p>
            <label
              htmlFor="kq"
              className="flex h-[58px] items-center gap-[10px] rounded-full border-[1.5px] border-border bg-surface pl-[22px] pr-[22px] text-ink md:h-[60px]"
            >
              <button
                aria-label={t.searchCta}
                className="-ml-3 flex h-[48px] w-[48px] flex-none items-center justify-center rounded-full text-ink-muted hover:text-kasaya-deep"
              >
                <IconSearch size={22} />
              </button>
              <span className="sr-only">{t.searchLabel}</span>
              <input
                id="kq"
                name="q"
                type="search"
                className="min-w-0 flex-1 bg-transparent text-[18px] text-ink outline-none"
              />
              <input type="hidden" name="in" value="tipitaka" />
            </label>
          </form>
        </div>
      </section>
      <div className="wrap flex flex-col gap-10 py-10 md:gap-[72px] md:py-[72px]">
        <SampleBanner />
        <section aria-labelledby="pitaka" className="flex flex-col gap-[18px]">
          <SectionHead
            id="pitaka"
            title={t.pitakaTitle}
            lead={t.pitakaLead}
            href="/knowledge/tipitaka"
            link={t.asTree}
          />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
            {PITAKAS.map((p) => {
              const [a, b] = PITAKA_VOLUMES[p];
              return (
                <Link key={p} href={`/knowledge/tipitaka#${p}`} className={card}>
                  <span className={chip}>{t.vols(thaiNum(a), thaiNum(b))}</span>
                  <b className={cardTitle}>{t.pitaka[p].name}</b>
                  <span className={cardSub}>{t.pitaka[p].lead}</span>
                  <span className="border-t border-line pt-[10px] text-[13px] text-ink-muted md:text-[14px]">
                    {t.pitaka[p].parts}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
        {vols.ok && (
          <section aria-labelledby="vols" className="flex flex-col gap-6">
            <SectionHead
              id="vols"
              small
              title={t.volumesTitle}
              lead={t.volumesLead}
              href="/knowledge/tipitaka"
              link={t.asTree}
            />
            <VolumeSpines volumes={vols.value} href={(n) => `/knowledge/tipitaka/volumes#v${n}`} />
          </section>
        )}
        <section aria-labelledby="eds" className="flex flex-col gap-[18px]">
          <SectionHead
            id="eds"
            title={t.editionsTitle}
            lead={t.editionsLead}
            href="/knowledge/sources"
            link={t.allSources}
          />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-4">
            {eds.ok &&
              eds.value.map((e) => (
                <Link
                  key={e.id}
                  href={`/knowledge/sources/${e.id}`}
                  className={cn(card, e.primary && 'border-kasaya-warm bg-sand')}
                >
                  {e.primary && <span className={chip}>{t.primary}</span>}
                  <b className={cardTitle}>{e.name}</b>
                  <span className={cardSub}>
                    {e.language} · {t.sources.volumes(thaiNum(e.volumes))}
                  </span>
                </Link>
              ))}
            {(['atthakatha', 'tika'] as const).map((k) => (
              <Link key={k} href={`/knowledge/${k}`} className={card}>
                <span
                  className={cn(chip, 'border border-dashed border-kasaya-deep bg-transparent')}
                >
                  {t.perEdition}
                </span>
                <b className={cardTitle}>{t.commentary[k][0]}</b>
                <span className={cardSub}>{t.commentary[k][1]}</span>
              </Link>
            ))}
          </div>
        </section>
        <section aria-labelledby="tools" className="flex flex-col gap-[18px]">
          <h2 id="tools" className="text-[21px] font-bold md:text-[24px]">
            {t.toolsTitle}
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {Object.entries(t.tools).map(([k, [name, lead, href]]) => (
              <Link key={k} href={href} className={card}>
                {k === 'dict' && (
                  <span
                    className={cn(chip, 'border border-dashed border-kasaya-deep bg-transparent')}
                  >
                    {t.dictBadge}
                  </span>
                )}
                <b className={cardTitle}>{name}</b>
                <span className={cardSub}>{lead}</span>
              </Link>
            ))}
          </div>
        </section>
        <section className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-kasaya-deep bg-surface px-6 py-5 md:flex-row md:items-center">
          <p className="text-[14px] md:text-[15px]">{t.askBand}</p>
          <Link
            href="/ai"
            className="inline-flex min-h-touch shrink-0 items-center rounded-full bg-kasaya-deep px-6 text-[14px] font-bold md:text-[15px] text-surface no-underline hover:text-surface"
          >
            {t.askCta}
          </Link>
        </section>
      </div>
    </Shell>
  );
}
