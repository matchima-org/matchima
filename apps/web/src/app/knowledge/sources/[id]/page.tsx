import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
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
    <Shell next={here}>
      <div className="mx-auto flex max-w-[860px] flex-col gap-6 px-5 py-10 md:px-10">
        <nav aria-label="ตำแหน่ง" className="text-[14px] text-ink-muted">
          <Link href="/knowledge">{t.title}</Link> ›{' '}
          <Link href="/knowledge/sources">{t.sources.title}</Link> › {e.name}
        </nav>
        <span className="text-[14px] font-semibold text-kasaya-deep">{t.sources.detail}</span>
        <h1 className="text-[32px] leading-[1.35]">{e.name}</h1>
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
