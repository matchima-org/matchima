import type { Metadata } from 'next';
import Link from 'next/link';
import { SampleBanner } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus, type Pitaka } from '@/lib/corpus';
import { PITAKA_VOLUMES } from '@/lib/corpus/fake';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.title };
export const dynamic = 'force-dynamic';

const PITAKAS: Pitaka[] = ['vinaya', 'sutta', 'abhidhamma'];
const SPINE: Record<Pitaka, string> = {
  vinaya: 'bg-brand-cream',
  sutta: 'bg-kasaya-warm',
  abhidhamma: 'bg-maroon-raised',
};
const card =
  'flex flex-col gap-2 rounded-lg border border-line bg-surface p-5 text-ink no-underline hover:border-kasaya-deep hover:text-ink';

/** /knowledge (HoTraiHome · HoTraiHomePad · HoTraiHomeM). "อ่านต่อ" and the quick search chips are hidden (no reading history, no imported text). */
export default async function Knowledge() {
  const [vols, eds] = await Promise.all([corpus().volumes(), corpus().editions()]);
  return (
    <Shell next="/knowledge">
      <section className="bg-brand-maroon text-cream-soft">
        <div className="wrap grid gap-8 py-10 lg:grid-cols-2 lg:py-14">
          <div className="flex flex-col gap-4">
            <span className="text-[14px] font-semibold">{t.eyebrow}</span>
            <h1 className="text-[36px] leading-[1.3] text-ground md:text-[44px]">{t.title}</h1>
            <p className="text-[17px] leading-[1.7]">{t.lead}</p>
            <div>
              <Link
                href="/knowledge/tipitaka"
                className="inline-flex min-h-touch items-center rounded-full bg-brand-cream px-6 font-semibold text-brand-maroon no-underline hover:text-brand-maroon"
              >
                {t.open}
              </Link>
            </div>
          </div>
          <form action="/search" className="flex flex-col gap-3" role="search">
            <h2 className="font-sans text-[18px] font-semibold text-ground">{t.searchTitle}</h2>
            <p className="text-[15px]">{t.searchLead}</p>
            <div className="flex gap-2">
              <label htmlFor="kq" className="sr-only">
                {t.searchLabel}
              </label>
              <input
                id="kq"
                name="q"
                type="search"
                className="min-h-[52px] min-w-0 flex-1 rounded-full border border-border bg-surface px-5 text-ink"
              />
              <input type="hidden" name="in" value="tipitaka" />
              <button className="min-h-[52px] rounded-full bg-brand-cream px-5 font-semibold text-brand-maroon">
                {t.searchCta}
              </button>
            </div>
          </form>
        </div>
      </section>
      <div className="wrap flex flex-col gap-14 py-10 lg:gap-[88px] lg:py-14">
        <SampleBanner />
        <section aria-labelledby="pitaka" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="pitaka"
                className="text-[20px] max-md:font-sans max-md:font-bold md:text-[26px]"
              >
                {t.pitakaTitle}
              </h2>
              <p className="mt-2 text-ink-muted">{t.pitakaLead}</p>
            </div>
            <Link href="/knowledge/tipitaka" className="font-semibold underline">
              {t.asTree} ›
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {PITAKAS.map((p) => {
              const [a, b] = PITAKA_VOLUMES[p];
              return (
                <Link key={p} href={`/knowledge/tipitaka#${p}`} className={card}>
                  <span className="self-start rounded-full bg-sand px-3 py-1 text-[13px] font-semibold text-kasaya-deep">
                    {t.vols(thaiNum(a), thaiNum(b))}
                  </span>
                  <b className="font-serif text-[21px]">{t.pitaka[p].name}</b>
                  <span className="text-ink-muted">{t.pitaka[p].lead}</span>
                  <span className="border-t border-line pt-2 text-[14px] text-ink-muted">
                    {t.pitaka[p].parts}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
        {vols.ok && (
          <section aria-labelledby="vols" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id="vols"
                  className="text-[20px] max-md:font-sans max-md:font-bold md:text-[26px]"
                >
                  {t.volumesTitle}
                </h2>
                <p className="mt-2 text-ink-muted">{t.volumesLead}</p>
              </div>
              <Link href="/knowledge/tipitaka/volumes" className="font-semibold underline">
                {t.tools.volumes![0]} ›
              </Link>
            </div>
            <ol
              data-testid="spines"
              className="flex h-[96px] items-end gap-px border-b-4 border-kasaya-deep md:h-[170px] md:gap-[3px]"
            >
              {vols.value.map((v) => (
                <li key={v.n} className="h-full flex-1">
                  <Link
                    href={`/knowledge/tipitaka/volumes#v${v.n}`}
                    aria-label={`${t.vol(thaiNum(v.n))} ${v.title}`}
                    className={cn(
                      'flex h-full items-end justify-center rounded-t-[2px] pb-1 text-[11px] font-semibold text-ink no-underline md:rounded-t-[3px]',
                      SPINE[v.pitaka],
                      v.n % 2 ? 'h-[96%]' : 'h-full',
                      v.pitaka !== 'vinaya' && 'text-surface hover:text-surface',
                    )}
                  >
                    <span className="hidden md:inline">
                      {v.n === 1 || v.n === 9 || v.n === 34 || v.n % 5 === 0 ? thaiNum(v.n) : ''}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            <div
              aria-hidden="true"
              className="flex gap-1 text-[12px] text-ink-muted md:gap-[3px] md:text-[13px]"
            >
              {PITAKAS.map((p) => {
                const [a, b] = PITAKA_VOLUMES[p];
                return (
                  <span
                    key={p}
                    style={{ flexGrow: b - a + 1 }}
                    className="basis-0 truncate border-t border-ink-muted/40 pt-1 text-center"
                  >
                    {t.explorer.short[p]} {thaiNum(a)}–{thaiNum(b)}
                  </span>
                );
              })}
            </div>
          </section>
        )}
        <section aria-labelledby="eds" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="eds" className="text-[20px] max-md:font-sans max-md:font-bold md:text-[26px]">
                {t.editionsTitle}
              </h2>
              <p className="mt-2 text-ink-muted">{t.editionsLead}</p>
            </div>
            <Link href="/knowledge/sources" className="font-semibold underline">
              {t.allSources} ›
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {eds.ok &&
              eds.value.map((e) => (
                <Link
                  key={e.id}
                  href={`/knowledge/sources/${e.id}`}
                  className={cn(card, e.primary && 'border-kasaya-deep bg-sand')}
                >
                  {e.primary && (
                    <span className="text-[13px] font-semibold text-kasaya-deep">{t.primary}</span>
                  )}
                  <b className="font-serif text-[20px]">{e.name}</b>
                  <span className="text-[14px] text-ink-muted">
                    {e.language} · {t.sources.volumes(thaiNum(e.volumes))}
                  </span>
                </Link>
              ))}
            {(['atthakatha', 'tika'] as const).map((k) => (
              <Link key={k} href={`/knowledge/${k}`} className={card}>
                <span className="self-start rounded-full border border-dashed border-kasaya-deep px-2 text-[13px] font-semibold text-kasaya-deep">
                  {t.perEdition}
                </span>
                <b className="font-serif text-[20px]">{t.commentary[k][0]}</b>
                <span className="text-[14px] text-ink-muted">{t.commentary[k][1]}</span>
              </Link>
            ))}
          </div>
        </section>
        <section aria-labelledby="tools" className="flex flex-col gap-4">
          <h2 id="tools" className="text-[20px] max-md:font-sans max-md:font-bold md:text-[26px]">
            {t.toolsTitle}
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {Object.entries(t.tools).map(([k, [name, lead, href]]) => (
              <Link key={k} href={href} className={card}>
                {k === 'dict' && (
                  <span className="self-start rounded-full border border-dashed border-kasaya-deep px-2 text-[13px] font-semibold text-kasaya-deep">
                    {t.dictBadge}
                  </span>
                )}
                <b className="text-[18px]">{name}</b>
                <span className="text-[14px] text-ink-muted">{lead}</span>
              </Link>
            ))}
          </div>
        </section>
        <section className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-kasaya-deep p-5 md:flex-row md:items-center">
          <p>{t.askBand}</p>
          <Link
            href="/ai"
            className="inline-flex min-h-touch shrink-0 items-center rounded-full bg-kasaya-deep px-6 font-semibold text-surface no-underline hover:text-surface"
          >
            {t.askCta}
          </Link>
        </section>
      </div>
    </Shell>
  );
}
