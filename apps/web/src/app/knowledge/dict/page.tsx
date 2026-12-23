import type { Metadata } from 'next';
import Link from 'next/link';
import { SampleBanner } from '@/components/knowledge/unavailable';
import { Hero, heroBody } from '@/components/site/hero';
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
    'flex min-h-16 flex-col justify-center gap-[2px] rounded-[14px] border border-line bg-surface px-5 py-[14px] text-ink no-underline hover:border-kasaya-deep hover:text-ink';
  return (
    <Shell next="/knowledge/dict" back={{ href: '/knowledge', title: t.dict.crumb }}>
      <Hero
        crumbs={[[t.title, '/knowledge'], [t.dict.crumb]]}
        eyebrow={t.dict.eyebrow}
        title={t.dict.title}
        lead={t.dict.lead}
        chips={[{ label: t.dict.state, warm: true }]}
      >
        <form
          role="search"
          className="flex h-[60px] w-full items-center gap-[10px] rounded-full border-[1.5px] border-border bg-surface pl-[22px] pr-[6px] text-ink"
        >
          <IconSearch className="flex-none text-ink-muted" />
          <input
            type="search"
            name="q"
            required
            defaultValue={q}
            aria-label={t.dict.label}
            placeholder={t.dict.placeholder}
            className="min-h-[48px] min-w-0 flex-1 bg-transparent text-[18px] outline-none"
          />
          <button className="h-10 flex-none rounded-full bg-brand-cream px-[18px] text-[15px] font-bold text-maroon-raised">
            {t.dict.search}
          </button>
        </form>
      </Hero>
      <div className={heroBody}>
        {q && (
          <>
            <SampleBanner />
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <article className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5 md:p-7">
                <span className="text-[14px] text-ink-muted">{t.dict.term}</span>
                <h2 className="break-words text-[21px] md:text-[24px]">{q}</h2>
                <p className="text-[16px] md:text-[18px]">{t.dict.meaning}</p>
                <p className="text-[14px] text-ink-muted">{t.dict.source}</p>
              </article>
              <section aria-labelledby="uses" className="flex flex-col gap-3">
                <h2 id="uses" className="text-[21px] md:text-[24px]">
                  {t.dict.usesTitle}
                </h2>
                {hits.map((h) => (
                  <Link key={h.path} href={`/knowledge/tipitaka/${h.path}`} className={row}>
                    <b className="text-[15px]">{h.title}</b>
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
                <Link href={`/search?q=${encodeURIComponent(q)}`} className={row}>
                  <b className="text-[15px]">{t.dict.usesAll(q)}</b>
                  <span className="text-[14px] text-ink-muted">{t.dict.usesAllSub}</span>
                </Link>
              </section>
            </div>
          </>
        )}
        <aside
          role="status"
          className="flex flex-col gap-[6px] rounded-lg border-l-4 border-kasaya-warm bg-kasaya-warm/[.08] px-[22px] py-[18px]"
        >
          <b className="text-[15px]">{t.dict.notOpen}</b>
          <p className="text-[15px]">{t.dict.body}</p>
        </aside>
      </div>
    </Shell>
  );
}
