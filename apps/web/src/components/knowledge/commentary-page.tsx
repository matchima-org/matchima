import Link from 'next/link';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus, type Commentary } from '@/lib/corpus';

/** /knowledge/atthakatha · /tika · /anutika (HoTraiAttha · Pad · M): one template, list from the corpus with its edition. */
export async function CommentaryPage({ kind }: { kind: Commentary }) {
  const here = `/knowledge/${kind}`;
  const r = await corpus().commentaries(kind);
  if (!r.ok)
    return (
      <Shell next={here}>
        <CorpusUnavailable retry={here} />
      </Shell>
    );
  const [name, lead] = t.commentary[kind];
  return (
    <Shell next={here}>
      <div className="mx-auto flex max-w-[1000px] flex-col gap-6 px-5 py-10 md:px-10">
        <nav aria-label="ตำแหน่ง" className="text-[14px] text-ink-muted">
          <Link href="/knowledge">{t.title}</Link> › {name}
        </nav>
        <h1 className="text-[32px] leading-[1.35]">{name}</h1>
        <p className="text-ink-muted">{lead}</p>
        <nav aria-label="ชั้นคำอธิบาย" className="flex flex-wrap gap-2">
          {(Object.keys(t.commentary) as Commentary[]).map((k) => (
            <Link
              key={k}
              href={`/knowledge/${k}`}
              aria-current={k === kind ? 'page' : undefined}
              className={
                k === kind
                  ? 'flex min-h-touch items-center rounded-full bg-brand-maroon px-4 font-semibold text-cream-soft no-underline hover:text-cream-soft'
                  : 'flex min-h-touch items-center rounded-full border border-border bg-surface px-4 font-semibold text-ink no-underline hover:text-ink'
              }
            >
              {t.commentary[k][0]}
            </Link>
          ))}
        </nav>
        <SampleBanner />
        {r.value.length === 0 && (
          <p
            data-testid="commentary-empty"
            className="rounded-lg border border-line bg-surface p-5 text-ink-muted"
          >
            {t.commentaryEmpty}
          </p>
        )}
        {r.value.length > 0 && (
          <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
            {r.value.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 p-4">
                <b className="text-[17px]">{c.title}</b>
                <span className="text-[14px] text-ink-muted">
                  {t.explains}: {c.explains}
                </span>
                <span className="text-[13px] text-ink-muted">
                  {t.reader.edition}: {c.source.edition.name} · {t.reader.corpusName}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Shell>
  );
}
