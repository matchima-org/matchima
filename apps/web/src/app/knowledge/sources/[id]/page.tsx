import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Hero } from '@/components/site/hero';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus } from '@/lib/corpus';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.sources.detail };
export const dynamic = 'force-dynamic';

/** /knowledge/sources/[id] (LibSourceDesktop · LibSource): rights and provenance of one edition. */
export default async function Source({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const here = `/knowledge/sources/${encodeURIComponent(id)}`;
  const r = await corpus().edition(id);
  if (!r.ok && r.reason === 'not_found') notFound();
  if (!r.ok)
    return (
      <Shell next={here}>
        <CorpusUnavailable retry={here} />
      </Shell>
    );
  const e = r.value;
  const rows: [string, string][] = [
    [t.sources.cols[1]!, e.language],
    [t.sources.cols[2]!, e.publisher || '–'],
    [t.sources.cols[3]!, e.year || '–'],
    [t.sources.cols[4]!, e.license],
    [t.sources.cols[5]!, `${thaiNum(e.rightsLevel)} · ${t.sources.levels[e.rightsLevel]}`],
    [t.reader.corpus, t.reader.corpusName],
  ];
  return (
    <Shell next={here} back={{ href: '/knowledge/sources', title: e.name }}>
      <Hero
        crumbs={[[t.title, '/knowledge'], [t.sources.title, '/knowledge/sources'], [e.name]]}
        eyebrow={t.sources.detail}
        title={e.name}
        lead={[e.publisher, e.year].filter(Boolean).join(' · ') || undefined}
      >
        <dl className="mt-2 grid max-w-[640px] grid-cols-3 gap-3">
          {(
            [
              [t.sources.stat.volumes, e.volumes ? thaiNum(e.volumes) : '–'],
              [t.sources.stat.language, e.language],
              [t.sources.stat.level, thaiNum(e.rightsLevel)],
            ] as const
          ).map(([k, v]) => (
            <div
              key={k}
              className="flex flex-col gap-1 rounded-[14px] bg-surface px-4 py-3 text-ink"
            >
              <dt className="text-[13px] text-ink-muted">{k}</dt>
              <dd className="text-[17px] font-bold leading-tight md:text-[20px]">{v}</dd>
            </div>
          ))}
        </dl>
        {(
          [
            [t.sources.rightsTitle, e.license],
            [t.sources.changesTitle, t.sources.changes],
          ] as const
        ).map(([h, body]) => (
          <section key={h} className="mt-4 flex flex-col gap-2">
            <h2 className="text-[20px] text-surface md:text-[24px]">{h}</h2>
            <p className="max-w-[720px] text-[17px] leading-[1.8] text-surface/80">{body}</p>
          </section>
        ))}
      </Hero>
      <div className="wrap flex flex-col gap-6 py-10">
        <SampleBanner />
        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 rounded-lg border border-line bg-surface p-5 sm:grid-cols-[max-content_1fr]">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-ink-muted">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Shell>
  );
}
