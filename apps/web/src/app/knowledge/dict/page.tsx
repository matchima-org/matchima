import type { Metadata } from 'next';
import Link from 'next/link';
import { SampleBanner } from '@/components/knowledge/unavailable';
import { Hero } from '@/components/site/hero';
import { Shell } from '@/components/site/shell';
import { IconSearch } from '@/components/ui/icons';
import { knowledge as t } from '@/i18n/th-knowledge';
import { searchProvider } from '@/lib/search';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.dict.title };

export const dynamic = 'force-dynamic';

/**
 * /knowledge/dict (HoTraiDict · Pad · M). No dictionary has cleared its rights check, so the meaning stays a blank;
 * the word search works on the texts themselves ("ตัวบทที่ใช้ศัพท์นี้").
 */
export default async function Dict({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? '').trim().slice(0, 80);
  const r = q ? await searchProvider().search(q) : null;
  const hits = r?.ok ? r.hits.slice(0, 5) : [];
  const row =
    'flex flex-col gap-1 rounded-lg border border-line bg-surface px-5 py-4 text-ink no-underline hover:border-kasaya-deep hover:text-ink';
  return (
    <Shell next="/knowledge/dict">
      <Hero
        crumbs={[[t.title, '/knowledge'], [t.dict.crumb]]}
        eyebrow={t.dict.eyebrow}
        title={t.dict.title}
        lead={t.dict.lead}
      >
        <form
          role="search"
          className="mt-3 flex min-h-[56px] w-full items-center gap-2 rounded-full bg-surface pl-5 pr-[6px] text-ink"
        >
          <IconSearch className="flex-none text-ink-muted" />
          <input
            type="search"
            name="q"
            required
            defaultValue={q}
            aria-label={t.dict.label}
            placeholder={t.dict.label}
            className="min-h-[48px] min-w-0 flex-1 bg-transparent text-[17px] outline-none"
          />
          <button className="min-h-touch flex-none rounded-full bg-brand-cream px-5 font-bold text-maroon-raised">
            {t.dict.search}
          </button>
        </form>
      </Hero>
      <div className="wrap flex flex-col gap-8 py-10">
        {q && (
          <>
            <SampleBanner />
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
              <article className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5 md:p-7">
                <span className="text-[14px] text-ink-muted">{t.dict.term}</span>
                <h2 className="break-words text-[26px]">{q}</h2>
                <p className="text-[18px]">{t.dict.meaning}</p>
                <p className="text-[14px] text-ink-muted">{t.dict.source}</p>
              </article>
              <section aria-labelledby="uses" className="flex flex-col gap-3">
                <h2 id="uses" className="text-[20px] md:text-[24px]">
                  {t.dict.usesTitle}
                </h2>
                {hits.map((h) => (
                  <Link key={h.path} href={`/knowledge/tipitaka/${h.path}`} className={row}>
                    <b>{h.title}</b>
                    <span className="text-[14px] text-ink-muted">
                      {[h.crumbs, h.volume && t.vol(thaiNum(h.volume)), h.edition]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </Link>
                ))}
                {hits.length === 0 && (
                  <p className="text-ink-muted">{r?.ok ? t.dict.usesNone : t.dict.usesDown}</p>
                )}
                {hits.length > 0 && (
                  <Link href={`/search?q=${encodeURIComponent(q)}`} className={row}>
                    <b>{t.dict.usesAll(q)}</b>
                    <span className="text-[14px] text-ink-muted">{t.dict.usesAllSub}</span>
                  </Link>
                )}
              </section>
            </div>
          </>
        )}
        <section
          role="status"
          className="flex flex-col gap-3 rounded-md border-l-4 border-kasaya-deep bg-sand px-5 py-4"
        >
          <b className="text-[18px] text-kasaya-deep">{t.dict.state}</b>
          <p>{t.dict.body}</p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/knowledge/tipitaka"
              className="inline-flex min-h-touch items-center rounded-full bg-kasaya-deep px-5 font-semibold text-surface no-underline hover:text-surface"
            >
              {t.open}
            </Link>
            <Link
              href="/search"
              className="inline-flex min-h-touch items-center rounded-full border border-border px-5 font-semibold text-ink no-underline hover:text-ink"
            >
              {t.tools.search![0]}
            </Link>
          </div>
        </section>
      </div>
    </Shell>
  );
}
