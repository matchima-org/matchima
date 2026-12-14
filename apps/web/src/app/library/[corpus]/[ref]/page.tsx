import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SourcePanel } from '@/components/knowledge/source-panel';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus } from '@/lib/corpus';

export const metadata: Metadata = { title: t.title };
export const dynamic = 'force-dynamic';

/** /library/[corpus]/[ref] (MC-Read-External · M · Down-M): a document from the arnon.online store, never หอไตร's own. */
export default async function Library({
  params,
}: {
  params: Promise<{ corpus: string; ref: string }>;
}) {
  const p = await params;
  const [c, ref] = [decodeURIComponent(p.corpus), decodeURIComponent(p.ref)];
  const here = `/library/${encodeURIComponent(c)}/${encodeURIComponent(ref)}`;
  const r = await corpus().document(c, ref);
  if (!r.ok && r.reason === 'not_found') notFound();
  if (!r.ok)
    return (
      <Shell next={here}>
        <CorpusUnavailable retry={here} />
      </Shell>
    );
  const doc = r.value;
  return (
    <Shell next={here} back={{ href: '/knowledge', title: doc.title }}>
      <div className="wrap grid gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10 lg:py-12">
        <article className="flex min-w-0 flex-col gap-6">
          <nav aria-label="ตำแหน่ง" className="text-[14px] text-ink-muted">
            {[...doc.crumbs, doc.title].join(' › ')}
          </nav>
          <h1 className="text-[28px] leading-[1.35] md:text-[32px]">{doc.title}</h1>
          <p
            data-testid="external-note"
            className="rounded-md border-l-4 border-kasaya bg-sand px-4 py-3 text-[14px]"
          >
            <b>{t.reader.externalLabel}</b> {t.reader.external}
          </p>
          <SampleBanner />
          <div className="flex flex-col gap-4 text-[17px] leading-[1.8]">
            {doc.paragraphs.map((p, i) => (
              <p key={p.n || i} id={p.n ? `p${p.n}` : undefined}>
                {p.text}
              </p>
            ))}
          </div>
        </article>
        <aside className="lg:sticky lg:top-6 lg:self-start [&>section]:rounded-[24px]">
          <SourcePanel doc={doc} />
        </aside>
      </div>
    </Shell>
  );
}
