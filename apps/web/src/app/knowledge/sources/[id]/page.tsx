import type { Metadata } from 'next';
import Link from 'next/link';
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
  const level = `${thaiNum(e.rightsLevel)} · ${t.sources.levels[e.rightsLevel]}`;
  const sub = [e.language, e.publisher, e.year].filter(Boolean).join(' · ');
  return (
    <Shell next={here} back={{ href: '/knowledge/sources', title: e.name }}>
      <h1 className="sr-only">{e.name}</h1>
      {/* Phone (LibSource): light page with one card of rows. From 768px (LibSourceDesktop): everything sits in the maroon hero. */}
      <div className="wrap flex flex-col gap-4 pb-10 pt-6 md:hidden">
        <nav
          aria-label="ตำแหน่ง"
          className="flex flex-wrap items-center gap-2 text-[14px] text-ink-muted"
        >
          <Link href="/knowledge/sources" className="inline-flex min-h-8 items-center no-underline">
            {t.sources.title}
          </Link>
          <span aria-hidden="true">›</span>
          <span>{t.title}</span>
        </nav>
        <p aria-hidden="true" className="font-serif text-[26px] font-bold leading-[1.35]">
          {e.name}
        </p>
        {sub && <p className="text-[16px] text-ink-muted">{sub}</p>}
        <SampleBanner />
        <dl className="grid grid-cols-1 gap-3 rounded-[16px] border border-line bg-surface p-5">
          {(
            [
              [t.sources.rightsTitle, e.license],
              [t.sources.cols[5]!, level],
              [t.sources.stat.volumes, e.volumes ? thaiNum(e.volumes) : '–'],
              [t.reader.corpus, t.reader.corpusName],
            ] as const
          ).map(([k, v]) => (
            <div
              key={k}
              className="flex flex-col border-b border-line pb-3 last:border-0 last:pb-0"
            >
              <dt className="text-[13px] text-ink-muted">{k}</dt>
              <dd className="text-[15px] font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <section className="flex flex-col gap-2 rounded-[16px] border border-line bg-surface p-5">
          <h2 className="text-[18px]">{t.sources.changesTitle}</h2>
          <p className="text-[15px] text-ink-muted">{t.sources.changes}</p>
        </section>
      </div>
      <div className="hidden md:block">
        <Hero
          crumbs={[[t.title, '/knowledge'], [t.sources.title, '/knowledge/sources'], [e.name]]}
          title={e.name}
          titleAs="p"
          tight
          lead={sub || undefined}
        >
          <dl className="mt-2 grid max-w-[640px] grid-cols-3 gap-3">
            {(
              [
                [t.sources.stat.volumes, e.volumes ? thaiNum(e.volumes) : '–'],
                [t.sources.stat.texts, t.sources.textsBlank],
                [t.sources.stat.imported, t.sources.importedBlank],
              ] as const
            ).map(([k, v]) => (
              <div
                key={k}
                className="flex flex-col gap-1 rounded-[14px] bg-surface px-4 py-3 text-ink"
              >
                <dt className="text-[13px] text-ink-muted">{k}</dt>
                <dd className="text-[24px] font-bold leading-tight">{v}</dd>
              </div>
            ))}
          </dl>
          {(
            [
              [t.sources.rightsTitle, `${e.license} · ${t.sources.cols[5]}: ${level}`],
              [t.sources.changesTitle, t.sources.changes],
            ] as const
          ).map(([h, body]) => (
            <section key={h} className="mt-4 flex flex-col gap-2">
              <h2 className="text-[24px] font-bold text-surface">{h}</h2>
              <p className="max-w-[720px] text-[17px] leading-[1.8] text-surface/80">{body}</p>
            </section>
          ))}
        </Hero>
        <div className="wrap py-8">
          <SampleBanner />
        </div>
      </div>
    </Shell>
  );
}
