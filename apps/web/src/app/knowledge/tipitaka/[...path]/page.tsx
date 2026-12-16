import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ReaderApp } from '@/components/knowledge/reader-app';
import { SourcePanel } from '@/components/knowledge/source-panel';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { LoadingState } from '@/components/site/states';
import { knowledge } from '@/i18n/th-knowledge';
import { site } from '@/i18n/th-site';
import { corpus, type Doc, type Pitaka } from '@/lib/corpus';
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
  searchParams: Promise<{ ed?: string }>;
}) {
  const { ed } = await searchParams;
  const { path } = await params;
  const here = `/knowledge/tipitaka/${path.join('/')}`;
  const r = await load(path, ed);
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
    <Shell next={here} fab={false}>
      <Suspense
        fallback={
          <div className="wrap">
            <LoadingState label={site.states.loadingText} />
          </div>
        }
      >
        <Room doc={r.value} path={path} />
      </Suspense>
    </Shell>
  );
}

async function Room({ doc, path }: { doc: Doc; path: string[] }) {
  const pitaka = path[0] as Pitaka;
  const tree = await corpus().tree(pitaka, path[1]);
  const pitakaName = knowledge.pitaka[pitaka]?.name;
  return (
    <ReaderApp
      doc={doc}
      tree={tree.ok ? tree.value : undefined}
      pitakaName={pitakaName}
      current={path.join('/')}
      crumbs={[knowledge.tipitaka, ...(pitakaName ? [pitakaName] : []), ...doc.crumbs, doc.title]}
      backHref="/knowledge/tipitaka"
      cite={<SourcePanel doc={doc} />}
      banner={<SampleBanner />}
      canSignIn={!isPreview()}
    />
  );
}
