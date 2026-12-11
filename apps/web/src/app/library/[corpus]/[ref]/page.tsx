import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ReaderText } from '@/components/knowledge/reader-text';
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
    <Shell next={here}>
      <article className="mx-auto flex w-full max-w-[860px] flex-col gap-6 px-5 py-8 md:px-10">
        <nav aria-label="ตำแหน่ง" className="text-[14px] text-ink-muted">
          <Link href="/knowledge">{t.title}</Link> › {doc.crumbs.join(' › ')} › {doc.title}
        </nav>
        <h1 className="text-[28px] leading-[1.35] md:text-[32px]">{doc.title}</h1>
        <p
          data-testid="external-note"
          className="rounded-md border border-line bg-surface-subtle p-3 text-[14px]"
        >
          {t.reader.external}
        </p>
        <SampleBanner />
        <ReaderText paragraphs={doc.paragraphs} />
        <p className="text-[13px] text-ink-muted">
          {doc.title} · {doc.source.edition.name} · {t.reader.corpusName} ·{' '}
          {doc.source.edition.license}
        </p>
        <SourcePanel doc={doc} />
      </article>
    </Shell>
  );
}
