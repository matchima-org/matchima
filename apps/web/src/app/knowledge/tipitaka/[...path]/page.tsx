import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CopyButton } from '@/components/knowledge/copy-button';
import { ReaderText } from '@/components/knowledge/reader-text';
import { SourcePanel } from '@/components/knowledge/source-panel';
import { TreeList } from '@/components/knowledge/tree-list';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { knowledge } from '@/i18n/th-knowledge';
import { corpus, type Pitaka } from '@/lib/corpus';
import { thaiNum } from '@/lib/thai-num';

export const dynamic = 'force-dynamic';
const t = knowledge.reader;

async function load(path: string[]) {
  return corpus().read(path.map(decodeURIComponent).join('/'));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ path: string[] }>;
}): Promise<Metadata> {
  const r = await load((await params).path);
  return { title: r.ok ? r.value.title : knowledge.tipitaka };
}

/** Reading room (TipiTreeReader · TipiTreeReaderPad · TipiReaderM): contents on the left from lg, text, source. */
export default async function Reader({ params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const here = `/knowledge/tipitaka/${path.join('/')}`;
  const r = await load(path);
  if (!r.ok && r.reason === 'not_found') notFound();
  if (!r.ok)
    return (
      <Shell next={here}>
        <CorpusUnavailable retry={here} />
      </Shell>
    );
  const doc = r.value;
  const pitaka = path[0] as Pitaka;
  const tree = await corpus().tree(pitaka, path[1]);
  return (
    <Shell next={here}>
      <div className="mx-auto flex w-full max-w-[1440px] lg:min-h-[70vh]">
        {tree.ok && (
          <nav
            aria-label={t.toc}
            className="hidden w-[320px] shrink-0 flex-col gap-3 border-r border-line p-5 lg:flex"
          >
            <h2 className="text-[20px]">{t.toc}</h2>
            <p className="text-[14px] font-semibold">{knowledge.pitaka[pitaka].name}</p>
            <TreeList nodes={tree.value} current={path.join('/')} />
          </nav>
        )}
        <article className="mx-auto flex w-full min-w-0 max-w-[860px] flex-col gap-6 px-5 py-8 md:px-10">
          <SampleBanner />
          <nav aria-label="ตำแหน่ง" className="text-[14px] text-ink-muted">
            <Link href="/knowledge">{knowledge.title}</Link> ›{' '}
            <Link href="/knowledge/tipitaka">{knowledge.tipitaka}</Link> ›{' '}
            {knowledge.pitaka[pitaka].name} › {doc.crumbs.join(' › ')}
          </nav>
          <header className="flex flex-col gap-3 border-b border-line pb-5">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[28px] leading-[1.35] md:text-[32px]">{doc.title}</h1>
              {doc.volume && (
                <span className="rounded-md border border-kasaya-deep px-2 py-1 text-[14px] font-semibold text-kasaya-deep">
                  {knowledge.vol(thaiNum(doc.volume))}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-[14px]">
              <span>
                {t.edition}: <b>{doc.source.edition.name}</b>
              </span>
              <CopyButton
                text={doc.paragraphs.map((p) => `${p.n} ${p.text}`).join('\n\n')}
                label={t.copyAll}
              />
            </div>
          </header>
          <ReaderText paragraphs={doc.paragraphs} />
          <SourcePanel doc={doc} />
          <nav aria-label="เรื่องก่อนและถัดไป" className="flex flex-wrap justify-between gap-3">
            {doc.prev ? (
              <Link href={`/knowledge/tipitaka/${doc.prev.path}`} className="min-h-touch py-2">
                ‹ {t.prev}: {doc.prev.title}
              </Link>
            ) : (
              <span />
            )}
            {doc.next && (
              <Link href={`/knowledge/tipitaka/${doc.next.path}`} className="min-h-touch py-2">
                {t.next}: {doc.next.title} ›
              </Link>
            )}
          </nav>
        </article>
      </div>
    </Shell>
  );
}
