import type { Metadata } from 'next';
import Link from 'next/link';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { IconChevronRight, IconSearch, IconSparkle } from '@/components/ui/icons';
import { knowledge } from '@/i18n/th-knowledge';
import { searchCopy as t } from '@/i18n/th-ask';
import { cn } from '@/lib/cn';
import { searchProvider, type SearchHit } from '@/lib/search';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.title };
export const dynamic = 'force-dynamic';

type SP = { q?: string; layer?: string; pitaka?: string; ed?: string };
const LAYERS = ['buddhavacana', 'commentary'] as const;

/** Splits the snippet around the query so matches can be marked. */
function mark(text: string, q: string) {
  if (!q) return text;
  const parts = text.split(q);
  return parts.flatMap((p, i) =>
    i === 0
      ? [p]
      : [
          <mark key={i} className="rounded-[3px] bg-sand text-ink">
            {q}
          </mark>,
          p,
        ],
  );
}

/**
 * /search (LibSearchDesktop · Pad · LibSearch · LibSearchEmpty): search pill, filters built from the hits themselves
 * (layer, pitaka, edition, each with its count, so no empty or invented option), results, and a link card to ถาม AI.
 * Corpora the site does not hold (กฎหมาย, other schools) are not offered.
 */
export default async function Search({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 200);
  const r = q ? await searchProvider().search(q) : null;
  const here = q ? `/search?q=${encodeURIComponent(q)}` : '/search';
  if (r && !r.ok)
    return (
      <Shell next={here}>
        <CorpusUnavailable retry={here} />
      </Shell>
    );
  const all = r?.ok ? r.hits : [];
  const pitakaOf = (h: SearchHit) => h.path.split('/')[0] ?? '';
  const f = {
    layer: LAYERS.find((l) => l === sp.layer),
    pitaka: sp.pitaka && all.some((h) => pitakaOf(h) === sp.pitaka) ? sp.pitaka : undefined,
    ed: sp.ed && all.some((h) => h.edition === sp.ed) ? sp.ed : undefined,
  };
  const hits = all.filter(
    (h) =>
      (!f.layer || h.layer === f.layer) &&
      (!f.pitaka || pitakaOf(h) === f.pitaka) &&
      (!f.ed || h.edition === f.ed),
  );
  const count = <T extends string>(key: (h: SearchHit) => T) => {
    const m = new Map<T, number>();
    for (const h of all) m.set(key(h), (m.get(key(h)) ?? 0) + 1);
    return [...m.entries()];
  };
  type Group = { key: keyof typeof f; title: string; options: [string, string, number][] };
  const groups = (
    [
      {
        key: 'layer' as const,
        title: t.filters.layer,
        options: count((h) => h.layer).map(([k, n]): [string, string, number] => [
          k,
          t.layer[k],
          n,
        ]),
      },
      {
        key: 'pitaka' as const,
        title: t.filters.pitaka,
        options: count(pitakaOf).map(([k, n]): [string, string, number] => [
          k,
          knowledge.pitaka[k as keyof typeof knowledge.pitaka]?.name ?? k,
          n,
        ]),
      },
      {
        key: 'ed' as const,
        title: t.filters.edition,
        options: count((h) => h.edition).map(([k, n]): [string, string, number] => [k, k, n]),
      },
    ] as Group[]
  ).filter((g) => g.options.length > 1);
  const url = (patch: Partial<typeof f>) => {
    const p = new URLSearchParams({ q });
    const next = { ...f, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
    return `/search?${p.toString()}`;
  };
  const filtered = Boolean(f.layer || f.pitaka || f.ed);

  const filterList = (mobile: boolean) =>
    groups.map((g) => (
      <fieldset key={g.key} className={cn('flex gap-2', mobile ? 'flex-row' : 'flex-col')}>
        <legend className={cn('text-[14px] font-semibold', mobile ? 'sr-only' : 'mb-2')}>
          {g.title}
        </legend>
        {[['', t.filters.all, all.length] as [string, string, number], ...g.options].map(
          ([k, label, n]) => {
            const on = (f[g.key] ?? '') === k;
            return (
              <Link
                key={k || 'all'}
                href={url({ [g.key]: k || undefined })}
                aria-current={on ? 'true' : undefined}
                className={cn(
                  'flex min-h-touch flex-none items-center justify-between gap-2 rounded-full border px-4 text-[14px] no-underline',
                  on
                    ? 'border-kasaya-deep bg-kasaya-deep font-semibold text-surface hover:text-surface'
                    : 'border-border bg-surface text-ink hover:text-ink',
                )}
              >
                <span>{label}</span>
                <span className={on ? 'text-surface/80' : 'text-ink-muted'}>{thaiNum(n)}</span>
              </Link>
            );
          },
        )}
      </fieldset>
    ));

  const askCard = (
    <Link
      href={`/ai?q=${encodeURIComponent(q)}`}
      className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4 text-ink no-underline hover:border-kasaya-deep hover:text-ink"
    >
      <IconSparkle className="flex-none text-kasaya-deep" />
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="truncate">{t.askCard(q)}</b>
        <span className="text-[13px] text-ink-muted">{t.askCardSub}</span>
      </span>
      <IconChevronRight size={18} />
    </Link>
  );

  return (
    <Shell next={here}>
      <div className="wrap flex flex-col gap-6 py-6 lg:py-8">
        <h1 className="sr-only">{t.title}</h1>
        <form
          role="search"
          className="flex h-[56px] w-full min-w-0 items-center gap-[10px] rounded-full border-[1.5px] border-border bg-surface pl-[22px] pr-[6px] md:h-[60px]"
        >
          <IconSearch className="flex-none text-ink-muted" size={24} />
          <label htmlFor="sq" className="sr-only">
            {t.label}
          </label>
          <input
            id="sq"
            name="q"
            type="search"
            defaultValue={q}
            placeholder={t.placeholder}
            className="min-w-0 flex-1 bg-transparent text-[18px] outline-none"
          />
          <button className="h-11 flex-none rounded-full bg-kasaya-deep px-[18px] text-[15px] font-bold text-surface md:h-10">
            {t.go}
          </button>
        </form>
        {all.length > 0 && <SampleBanner />}
        {!r && <p className="text-ink-muted">{t.start}</p>}
        {r?.ok && all.length > 0 && (
          <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_280px]">
            {groups.length > 0 ? (
              <aside aria-label={t.filters.title} className="hidden lg:block">
                <div className="sticky top-6 flex flex-col gap-5 rounded-lg border border-line bg-surface p-5">
                  {filterList(false)}
                </div>
              </aside>
            ) : (
              <div className="hidden lg:block" />
            )}
            <div className="flex min-w-0 flex-col gap-4">
              {groups.length > 0 && (
                <nav
                  aria-label={t.filters.title}
                  className="-mx-5 flex gap-4 overflow-x-auto px-5 lg:hidden"
                >
                  {filterList(true)}
                </nav>
              )}
              <p data-testid="search-count" className="text-[14px] text-ink-muted">
                {t.found(thaiNum(hits.length))}
              </p>
              <ol className="flex flex-col rounded-[20px] border border-line bg-surface px-5 py-2 md:px-7">
                {hits.map((h, i) => (
                  <li
                    key={h.path}
                    className="flex flex-col gap-3 border-b border-line last:border-0"
                  >
                    <Link
                      href={`/knowledge/tipitaka/${h.path}`}
                      className="flex flex-col gap-[6px] py-[14px] text-ink no-underline hover:text-ink"
                    >
                      <span className="flex flex-wrap items-center gap-[6px]">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full px-[9px] text-[14px] leading-[26px]',
                            h.layer === 'buddhavacana'
                              ? 'border border-sand bg-sand font-bold text-kasaya-deep'
                              : 'border border-dashed border-border text-ink-muted',
                          )}
                        >
                          {t.layer[h.layer]}
                        </span>
                        <span className="text-[14px] text-ink-muted">
                          {h.crumbs}
                          {h.volume ? ` · เล่ม ${thaiNum(h.volume)}` : ''} · {h.edition}
                        </span>
                      </span>
                      <b className="text-[17px]">{h.title}</b>
                      <span className="text-[15px] leading-[1.7] text-ink-muted">
                        {mark(h.snippet, q)}
                      </span>
                    </Link>
                    {i === 1 && <div className="pb-[14px] xl:hidden">{askCard}</div>}
                  </li>
                ))}
              </ol>
              {hits.length < 2 && <div className="xl:hidden">{askCard}</div>}
              {filtered && hits.length === 0 && (
                <p className="rounded-lg border border-line bg-surface p-5 text-ink-muted">
                  {t.noneFiltered}
                </p>
              )}
            </div>
            <aside aria-label={t.askAside} className="hidden xl:block">
              <div className="sticky top-6 flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
                <h2 className="flex items-center gap-2 font-sans text-[17px] font-semibold">
                  <IconSparkle className="text-kasaya-deep" /> {t.askAside}
                </h2>
                <p className="text-[14px] text-ink-muted">{t.askAsideLead}</p>
                {askCard}
              </div>
            </aside>
          </div>
        )}
        {r?.ok && all.length === 0 && (
          <section
            data-testid="search-empty"
            className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-4 py-6 text-center"
          >
            <svg
              aria-hidden="true"
              width={36}
              height={36}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              className="text-kasaya-deep"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4M8 11h6" />
            </svg>
            <h2 className="text-[22px] font-bold">{t.emptyTitle(q)}</h2>
            <div className="flex w-full flex-col gap-2 rounded-[16px] border border-line bg-surface p-5 text-left">
              <b>{t.tryTitle}</b>
              <ul className="list-disc pl-5 text-ink-muted">
                {t.tips.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
            <Link
              href={`/ai?q=${encodeURIComponent(q)}`}
              className="inline-flex min-h-touch items-center font-semibold underline"
            >
              {t.askInstead}
            </Link>
          </section>
        )}
      </div>
    </Shell>
  );
}
