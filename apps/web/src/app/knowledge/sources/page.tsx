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
    <Shell next="/knowledge/sources">
      <Hero
        crumbs={[[t.title, '/knowledge'], [t.sources.title]]}
        title={t.sources.title}
        lead={t.sources.lead}
      />
      <div className="wrap flex flex-col gap-6 py-10">
        <SampleBanner />
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full border-collapse text-left text-[15px]">
            <thead>
              <tr className="border-b border-line bg-surface-subtle text-[14px]">
                {t.sources.cols.map((c) => (
                  <th key={c} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.value.map((e) => (
                <tr key={e.id} className="border-b border-line last:border-0">
                  <td className="min-w-[200px] px-4 py-3">
                    <Link href={`/knowledge/sources/${e.id}`} className="font-semibold">
                      {e.name}
                    </Link>
                    <span className="block text-[13px] text-ink-muted">
                      {t.sources.volumes(thaiNum(e.volumes))}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{e.language}</td>
                  <td className="px-4 py-3">{e.publisher || '–'}</td>
                  <td className="px-4 py-3">{e.year || '–'}</td>
                  <td className="px-4 py-3">{e.license}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {thaiNum(e.rightsLevel)} · {t.sources.levels[e.rightsLevel]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {first && (
          <Link
            href={`/knowledge/sources/${first.id}`}
            className="flex min-h-[52px] items-center justify-center gap-1 rounded-[14px] border border-border bg-surface px-6 font-semibold text-ink no-underline hover:border-kasaya-deep hover:text-ink"
          >
            {t.sources.one} ›
          </Link>
        )}
      </div>
    </Shell>
  );
}
