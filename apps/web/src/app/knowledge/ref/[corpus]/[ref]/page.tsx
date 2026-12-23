import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CopyButton } from '@/components/knowledge/copy-button';
import { paraRange } from '@/components/knowledge/source-panel';
import { CorpusUnavailable } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { IconChevronRight } from '@/components/ui/icons';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus } from '@/lib/corpus';
import { thaiNum } from '@/lib/thai-num';

export const metadata: Metadata = { title: t.ref.label };
export const dynamic = 'force-dynamic';

/**
 * /knowledge/ref/[corpus]/[ref] (LibRef): the permanent reference of one text. The address has the same two parts
 * as the identifier arnon.in.th/id/[corpus]/[ref], which keeps its own home and is only shown here (work order §3).
 * The page lists the editions that open the text and gives a citation to copy (owner 2026-12-24, MO-12-6).
 */
export default async function PermanentReference({
  params,
}: {
  params: Promise<{ corpus: string; ref: string }>;
}) {
  const p = await params;
  const [c, ref] = [decodeURIComponent(p.corpus), decodeURIComponent(p.ref)];
  const here = `/knowledge/ref/${encodeURIComponent(c)}/${encodeURIComponent(ref)}`;
  const r = await corpus().document(c, ref);
  if (!r.ok && r.reason === 'not_found') notFound();
  if (!r.ok)
    return (
      <Shell next={here}>
        <CorpusUnavailable retry={here} />
      </Shell>
    );
  const doc = r.value;
  const e = doc.source.edition;
  const id = doc.permalink.replace(/^https:\/\//, '');
  const place = [doc.volume ? t.vol(thaiNum(doc.volume)) : '', paraRange(doc)].filter(Boolean);
  // A text of the Tipitaka opens in the reading room in the chosen edition; any other document on its library page
  const open = (edition: string) =>
    doc.path
      ? `/knowledge/tipitaka/${doc.path}?ed=${encodeURIComponent(edition)}`
      : `/library/${encodeURIComponent(c)}/${encodeURIComponent(ref)}`;
  const citation = `${[doc.title, [e.name, ...place].join(' ')].join('. ')}. ${id}`;
  return (
    <Shell next={here}>
      <div className="flex flex-col gap-[14px] p-5">
        <section className="flex flex-col gap-1">
          <span className="text-[13px] text-ink-muted">{t.ref.label}</span>
          <h1 className="font-sans text-[24px] font-bold leading-[1.35]">{doc.title}</h1>
          <p className="text-[14px] text-ink-muted">{[...doc.crumbs, ...place].join(' · ')}</p>
        </section>
        <code
          data-testid="ref-id"
          className="block break-all rounded-[12px] bg-surface-subtle px-[14px] py-[10px] text-[13px]"
        >
          {id}
        </code>
        <h2 className="mt-1 font-sans text-[19px] font-bold">{t.ref.openIn}</h2>
        <ul className="m-0 flex list-none flex-col p-0">
          {(doc.editions ?? [e]).map((x) => (
            <li key={x.id} className="border-b border-line">
              <Link
                href={open(x.id)}
                className="flex items-center gap-3 py-3 text-ink no-underline hover:text-ink"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="text-[16px] leading-[1.5]">
                    {x.name} · {x.language}
                  </b>
                  {/* The corpus gives the place for the edition it sent, not for the others */}
                  {x.id === e.id && place.length > 0 && (
                    <span className="text-[13px] text-ink-muted">{place.join(' · ')}</span>
                  )}
                </span>
                <IconChevronRight size={18} />
              </Link>
            </li>
          ))}
        </ul>
        <section className="flex flex-col gap-[6px] rounded-[16px] border border-line bg-surface px-4 py-[14px]">
          <b>{t.ref.copyTitle}</b>
          <span data-testid="ref-citation" className="text-[14px]">
            {citation}
          </span>
          <CopyButton text={citation} variant="block" />
        </section>
        <p className="rounded-[14px] bg-surface-subtle px-[14px] py-3 text-[14px] text-ink-muted">
          {t.ref.note}
        </p>
      </div>
    </Shell>
  );
}
