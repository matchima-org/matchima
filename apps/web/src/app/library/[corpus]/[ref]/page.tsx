import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LibrarySource } from '@/components/knowledge/library-source';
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
      <Shell next={here} back={{ href: '/knowledge', title: t.libraryBar }}>
        <CorpusUnavailable retry={here} />
      </Shell>
    );
  const doc = r.value;
  const e = doc.source.edition;
  return (
    <Shell next={here} back={{ href: '/knowledge', title: t.libraryBar }}>
      <div className="mx-auto grid w-full max-w-[1200px] gap-4 p-4 md:gap-8 md:px-6 md:py-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
        <article className="flex min-w-0 flex-col gap-[14px]">
          <nav aria-label="ตำแหน่ง" className="text-[14px] text-ink-muted">
            {[...doc.crumbs, doc.title].join(' › ')}
          </nav>
          <h1 className="text-[28px] font-semibold leading-[1.35]">{doc.title}</h1>
          <p
            data-testid="external-note"
            className="flex items-center gap-[10px] rounded-[12px] border border-brand-cream bg-sand px-[14px] py-[10px] text-[14px]"
          >
            <b className="whitespace-nowrap">{t.reader.externalLabel}</b>
            <span>{t.reader.external}</span>
          </p>
          <SampleBanner />
          <div className="flex flex-col gap-3 font-reading text-[24px] leading-[1.8]">
            {doc.paragraphs.map((p, i) => (
              <p key={p.n || i} id={p.n ? `p${p.n}` : undefined}>
                {p.text}
              </p>
            ))}
          </div>
          <p className="text-[13px] text-ink-muted">
            {t.reader.libraryCaption(doc.title, e.name, e.license)}
          </p>
        </article>
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <LibrarySource doc={doc} />
        </aside>
      </div>
    </Shell>
  );
}
