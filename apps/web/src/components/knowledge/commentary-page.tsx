import Link from 'next/link';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { Hero } from '@/components/site/hero';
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
      <Hero
        crumbs={[[t.title, '/knowledge'], [name]]}
        eyebrow={t.commentaryEyebrow}
        title={name}
        lead={lead}
      >
        <nav aria-label="ชั้นคำอธิบาย" className="mt-2 flex flex-wrap gap-2">
          {(Object.keys(t.commentary) as Commentary[]).map((k) => (
            <Link
              key={k}
              href={`/knowledge/${k}`}
              aria-current={k === kind ? 'page' : undefined}
              className={
                k === kind
                  ? 'flex min-h-touch items-center rounded-full bg-brand-cream px-4 font-bold text-maroon-raised no-underline hover:text-maroon-raised'
                  : 'flex min-h-touch items-center rounded-full border border-surface/40 bg-surface/10 px-4 font-semibold text-surface no-underline hover:text-surface'
              }
            >
              {t.commentary[k][0]}
            </Link>
          ))}
        </nav>
      </Hero>
      <div className="wrap flex flex-col gap-6 py-10">
        <SampleBanner />
        {r.value.length === 0 && (
          <p
            data-testid="commentary-empty"
            className="rounded-lg border border-line bg-surface p-5 text-ink-muted"
          >
            {t.commentaryEmpty}
          </p>
        )}
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-sans text-[20px] font-semibold md:text-[24px]">
            {t.commentaryList(name)}
          </h2>
          <Link href="/knowledge/sources" className="text-[14px] font-semibold">
            {t.editionsLink} ›
          </Link>
        </div>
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
