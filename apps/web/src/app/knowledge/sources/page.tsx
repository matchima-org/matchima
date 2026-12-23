import type { Metadata } from 'next';
import Link from 'next/link';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Hero } from '@/components/site/hero';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus } from '@/lib/corpus';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.sources.title };
export const dynamic = 'force-dynamic';

/** /knowledge/sources (LibSourcesDesktop · LibSources): every edition with publisher, year, licence and check level. */
export default async function Sources() {
  const r = await corpus().editions();
  if (!r.ok)
    return (
      <Shell next="/knowledge/sources">
        <CorpusUnavailable retry="/knowledge/sources" />
      </Shell>
    );
  const first = r.value.find((e) => e.primary) ?? r.value[0];
  return (
    <Shell next="/knowledge/sources" back={{ href: '/knowledge', title: t.sources.title }}>
      {/* Phone (LibSources): light page with one card per edition. From 768px (LibSourcesDesktop): the table sits in the maroon hero. */}
      <h1 className="sr-only">{t.sources.title}</h1>
      <div className="wrap flex flex-col gap-4 pb-10 pt-6 md:hidden">
        <p aria-hidden="true" className="font-serif text-[26px] font-bold leading-[1.35]">
          {t.sources.title}
        </p>
        <p className="text-[16px] text-ink-muted">{t.sources.lead}</p>
        <p className="rounded-r-lg border-l-4 border-kasaya bg-surface-subtle px-[22px] py-[18px] text-[15px]">
          {t.sources.note}
        </p>
        <SampleBanner />
        <ul className="flex flex-col gap-3">
          {r.value.map((e) => (
            <li key={e.id}>
              <Link
                href={`/knowledge/sources/${e.id}`}
                className="flex min-h-16 items-center justify-between gap-3 rounded-[16px] border border-line bg-surface px-5 py-[14px] text-ink no-underline hover:border-kasaya-deep hover:text-ink"
              >
                <span className="flex min-w-0 flex-col gap-[2px]">
                  <b className="text-[16px]">{e.name}</b>
                  <span className="text-[13px] text-ink-muted">
                    {e.language} · {t.sources.volumes(thaiNum(e.volumes))}
                  </span>
                  <span className="text-[13px] text-ink-muted">
                    {e.license} · {thaiNum(e.rightsLevel)} · {t.sources.levels[e.rightsLevel]}
                  </span>
                </span>
                <span aria-hidden="true" className="text-[20px] text-ink-muted">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="hidden md:block">
        <Hero
          crumbs={[[t.title, '/knowledge'], [t.sources.title]]}
          title={t.sources.title}
          titleAs="p"
          tight
          lead={t.sources.heroLead}
        >
          <p className="rounded-lg border-l-4 border-kasaya bg-surface/10 px-[22px] py-[18px] text-[15px]">
            {t.sources.note}
          </p>
          <div className="overflow-x-auto rounded-lg bg-surface text-ink">
            <table className="w-full border-collapse text-left text-[15px]">
              <thead>
                <tr>
                  {t.sources.heroCols.map((c) => (
                    <th
                      key={c}
                      scope="col"
                      className="whitespace-nowrap border-b border-border px-[14px] py-3 font-bold"
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-ink-muted">
                {r.value.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap border-b border-line px-[14px] py-3 align-top">
                      {e.language}
                    </td>
                    <td className="min-w-[200px] border-b border-line px-[14px] py-3 align-top">
                      <Link href={`/knowledge/sources/${e.id}`} className="font-semibold">
                        {e.name}
                      </Link>
                    </td>
                    <td className="border-b border-line px-[14px] py-3 align-top">
                      {e.license}
                      <span className="block text-[13px]">
                        {thaiNum(e.rightsLevel)} · {t.sources.levels[e.rightsLevel]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap border-b border-line px-[14px] py-3 align-top">
                      {t.sources.importedBlank}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {first && (
            <Link
              href={`/knowledge/sources/${first.id}`}
              className="flex min-h-[56px] items-center justify-between gap-3 rounded-lg border border-surface/40 bg-surface/10 px-5 text-[15px] font-bold text-surface no-underline hover:text-surface"
            >
              {t.sources.one}
              <span aria-hidden="true">›</span>
            </Link>
          )}
        </Hero>
      </div>
      <div className="wrap hidden py-8 md:block">
        <SampleBanner />
      </div>
    </Shell>
  );
}
