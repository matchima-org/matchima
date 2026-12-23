import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { BoardPanel } from '@/components/knowledge/board-panel';
import { ReaderApp } from '@/components/knowledge/reader-app';
import { BoardPanelLink } from '@/components/knowledge/reader-board';
import { SourcePanel } from '@/components/knowledge/source-panel';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { LoadingState } from '@/components/site/states';
import { IconBack } from '@/components/ui/icons';
import { th } from '@/i18n/th';
import { knowledge } from '@/i18n/th-knowledge';
import { site } from '@/i18n/th-site';
import { readerThreads } from '@/lib/board/api';
import { corpus, type Doc, type Paragraph, type Pitaka, type TreeNode } from '@/lib/corpus';
import { isPreview } from '@/lib/site-mode';

export const dynamic = 'force-dynamic';

async function load(path: string[], ed?: string) {
  return corpus().read(path.map(decodeURIComponent).join('/'), ed);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ path: string[] }>;
}): Promise<Metadata> {
  const r = await load((await params).path);
  return { title: r.ok ? r.value.title : knowledge.tipitaka };
}

/**
 * Reading room (TipiTreeReader · TipiReaderM · OnlineRead* · ReadDesk* · ReadMob*): an app under the site header with
 * tool bar, contents, text and a tool rail. Source and edition are shown under every text and in the อ้างอิง panel.
 */
export default async function Reader({
  params,
  searchParams,
}: {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<{ ed?: string; view?: string }>;
}) {
  const { ed, view } = await searchParams;
  const { path } = await params;
  const here = `/knowledge/tipitaka/${path.join('/')}`;
  let r = await load(path, ed);
  // บาลี/ไทย: the Thai edition is the base text and the corpus's Pali edition goes above each paragraph.
  // Only offered when the corpus lists both; otherwise the view falls back to one text.
  let pali: Paragraph[] | undefined;
  if (r.ok && view === 'both') {
    const eds = r.value.editions ?? [];
    const thai = eds.find((e) => e.language === 'ภาษาไทย');
    const paliEd = eds.find((e) => e.language.startsWith('ภาษาบาลี'));
    if (thai && paliEd) {
      if (r.value.source.edition.id !== thai.id) {
        const again = await load(path, thai.id);
        if (again.ok) r = again;
      }
      const p = await load(path, paliEd.id);
      if (p.ok && r.ok) pali = p.value.paragraphs;
    }
  }
  if (!r.ok && r.reason === 'not_found') notFound();
  if (!r.ok)
    return (
      <Shell next={here}>
        <CorpusUnavailable retry={here} />
      </Shell>
    );
  // The path is checked above, before anything streams, so an unknown path still answers 404. Only then does the
  // reading room stream in behind the OnlineStateLoading skeleton while the contents tree is fetched.
  return (
    <Shell next={here} fab={false} phoneHeader={false}>
      <Suspense
        fallback={
          <>
            {/* the title bar the phone board draws; from 768px the site header is there */}
            <div className="flex h-14 items-center gap-1 border-b border-line px-[6px] md:hidden">
              <Link
                href="/knowledge/tipitaka"
                aria-label={th.back}
                className="flex h-11 w-11 flex-none items-center justify-center text-ink"
              >
                <IconBack />
              </Link>
              <span className="min-w-0 truncate font-serif text-[19px] font-bold leading-[1.3]">
                {r.value.title}
              </span>
            </div>
            <div className="wrap">
              <LoadingState label={site.states.loadingText} />
            </div>
          </>
        }
      >
        <Room doc={r.value} path={path} pali={pali} />
      </Suspense>
    </Shell>
  );
}

const PITAKAS: Pitaka[] = ['vinaya', 'sutta', 'abhidhamma'];

async function Room({ doc, path, pali }: { doc: Doc; path: string[]; pali?: Paragraph[] }) {
  const pitaka = path[0] as Pitaka;
  const pitakaName = knowledge.pitaka[pitaka]?.name;
  // Contents of all three pitakas (the chips filter them); the reader's own pitaka opens at its volume.
  const textPath = doc.path ?? path.join('/');
  const [trees, threads] = await Promise.all([
    Promise.all(PITAKAS.map((p) => corpus().tree(p, p === pitaka ? path[1] : undefined))),
    readerThreads(textPath),
  ]);
  const roots: TreeNode[] = PITAKAS.flatMap((p, i) => {
    const t = trees[i];
    return t?.ok
      ? [{ id: p, label: knowledge.pitaka[p].name, children: t.value } satisfies TreeNode]
      : [];
  });
  const crumbs = [
    knowledge.tipitaka,
    ...(pitakaName ? [pitakaName] : []),
    ...doc.crumbs,
    doc.title,
  ];
  return (
    <ReaderApp
      doc={doc}
      tree={roots.length ? roots : undefined}
      current={path.join('/')}
      crumbs={crumbs}
      backHref="/knowledge/tipitaka"
      cite={<SourcePanel doc={doc} />}
      citeSheet={
        <SourcePanel
          doc={doc}
          variant="sheet"
          trail={crumbs.slice(1)}
          board={threads && <BoardPanelLink total={threads.total} />}
        />
      }
      boardPanel={threads && <BoardPanel doc={doc} path={textPath} view={threads} />}
      banner={<SampleBanner />}
      canSignIn={!isPreview()}
      pali={pali}
      both={!!pali}
    />
  );
}
