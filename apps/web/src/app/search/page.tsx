import type { Metadata } from 'next';
import Link from 'next/link';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { searchCopy as t } from '@/i18n/th-ask';
import { searchProvider } from '@/lib/search';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.title };
export const dynamic = 'force-dynamic';

/** /search (LibSearchDesktop · Pad · LibSearch · LibSearchEmpty). Filters for corpora / editions are hidden while only one sample edition exists. */
export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? '').trim().slice(0, 200);
  const r = q ? await searchProvider().search(q) : null;
  const here = q ? `/search?q=${encodeURIComponent(q)}` : '/search';
  if (r && !r.ok)
    return (
      <Shell next={here}>
        <CorpusUnavailable retry={here} />
      </Shell>
    );
  return (
    <Shell next={here}>
      <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6 px-5 py-10 md:px-10">
        <h1 className="text-[32px] leading-[1.35]">{t.title}</h1>
        <form role="search" className="flex gap-2">
          <label htmlFor="sq" className="sr-only">
            {t.label}
          </label>
          <input
            id="sq"
            name="q"
            type="search"
            defaultValue={q}
            placeholder={t.placeholder}
            className="min-h-[52px] min-w-0 flex-1 rounded-full border border-border bg-surface px-5"
          />
          <button className="min-h-[52px] rounded-full bg-kasaya-deep px-6 font-semibold text-surface">
            {t.go}
          </button>
        </form>
        <SampleBanner />
        {!r && <p className="text-ink-muted">{t.start}</p>}
        {r?.ok && r.hits.length > 0 && (
          <>
            <p data-testid="search-count" className="text-[14px] text-ink-muted">
              {t.found(thaiNum(r.hits.length))}
            </p>
            <ol className="flex flex-col gap-3">
              {r.hits.map((h) => (
                <li key={h.path}>
                  <Link
                    href={`/knowledge/tipitaka/${h.path}`}
                    className="flex flex-col gap-1 rounded-lg border border-line bg-surface p-4 text-ink no-underline hover:border-kasaya-deep hover:text-ink"
                  >
                    <span className="text-[13px] font-semibold text-kasaya-deep">
                      {t.layer[h.layer]}
                    </span>
                    <b className="text-[17px]">{h.title}</b>
                    <span className="text-[13px] text-ink-muted">
                      {h.crumbs}
                      {h.volume ? ` · เล่ม ${thaiNum(h.volume)}` : ''} · {h.edition}
                    </span>
                    <span className="text-[15px]">{h.snippet}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </>
        )}
        {r?.ok && r.hits.length === 0 && (
          <section
            data-testid="search-empty"
            className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5"
          >
            <h2 className="text-[22px]">{t.emptyTitle(q)}</h2>
            <b>{t.tryTitle}</b>
            <ul className="list-disc pl-5">
              {t.tips.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <Link
              href={`/ai?q=${encodeURIComponent(q)}`}
              className="self-start font-semibold underline"
            >
              {t.askInstead}
            </Link>
          </section>
        )}
      </div>
    </Shell>
  );
}
