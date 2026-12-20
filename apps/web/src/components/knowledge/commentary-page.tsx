import Link from 'next/link';
import { SectionHead } from '@/components/knowledge/section-head';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { card, cardSub, cardTitle, tag } from '@/components/learn/learn-page';
import { Hero } from '@/components/site/hero';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus, type Commentary } from '@/lib/corpus';
import { cn } from '@/lib/cn';

const HERE = '/knowledge/atthakatha';
const KINDS: Commentary[] = ['atthakatha', 'tika', 'anutika'];

/** /tika and /anutika open their own section of the one page. */
export const commentaryHref = (kind: Commentary) =>
  kind === 'atthakatha' ? HERE : `${HERE}?type=${kind}#${kind}`;

/**
 * /knowledge/atthakatha (HoTraiAttha · Pad · M): all commentary layers on one page. Lists come from the corpus with
 * their edition; "คัมภีร์ประกอบ" has no data source yet, so it has no card.
 */
export async function CommentaryPage({ current }: { current: Commentary }) {
  const results = await Promise.all(KINDS.map((k) => corpus().commentaries(k)));
  if (results.some((r) => !r.ok))
    return (
      <Shell next={HERE}>
        <CorpusUnavailable retry={HERE} />
      </Shell>
    );
  const groups = KINDS.map((kind, i) => {
    const r = results[i]!;
    return {
      kind,
      name: t.commentary[kind][0],
      lead: t.commentaryCard[kind],
      items: r.ok ? r.value : [],
    };
  });
  const example = groups.flatMap((g) => g.items)[0];
  return (
    <Shell next={HERE} back={{ href: '/knowledge', title: t.commentaryCrumb }}>
      <Hero
        crumbs={[[t.title, '/knowledge'], [t.commentaryCrumb]]}
        eyebrow={t.commentaryEyebrow}
        title={t.commentaryTitle}
        lead={t.commentaryLead}
      />
      <div className="wrap flex flex-col gap-12 py-10 lg:gap-16">
        <div className="flex flex-col gap-4">
          <SampleBanner />
          <p className="border-l-4 border-kasaya-deep py-1 pl-4 text-[15px]">
            {t.commentaryRights}
          </p>
        </div>
        <section aria-labelledby="types" className="flex flex-col gap-[18px]">
          <SectionHead id="types" title={t.commentaryTypes} />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-4">
            {groups.map((g) => {
              const open = g.items.some((c) => c.source.edition.rightsLevel >= 2);
              return (
                <Link
                  key={g.kind}
                  href={`?type=${g.kind}#${g.kind}`}
                  aria-current={g.kind === current ? 'page' : undefined}
                  className={card}
                >
                  <span
                    className={cn(
                      'inline-flex min-h-7 items-center self-start rounded-full px-[10px] text-[13px] font-bold',
                      open
                        ? 'bg-sand text-kasaya-deep'
                        : 'border border-dashed border-kasaya-deep text-kasaya-deep',
                    )}
                  >
                    {open ? t.commentaryOpen : t.commentaryPending}
                  </span>
                  <b className={cardTitle}>{g.name}</b>
                  <span className={cardSub}>{g.lead}</span>
                </Link>
              );
            })}
          </div>
        </section>
        {groups.map((g) => (
          <section
            key={g.kind}
            id={g.kind}
            aria-labelledby={`${g.kind}-h`}
            className="flex scroll-mt-24 flex-col gap-4"
          >
            <SectionHead
              id={`${g.kind}-h`}
              title={t.commentaryList(g.name)}
              lead={g.kind === 'atthakatha' ? t.commentaryListLead : undefined}
              href={g.kind === 'atthakatha' ? '/knowledge/sources' : undefined}
              link={g.kind === 'atthakatha' ? t.editionsLink : undefined}
            />
            {g.items.length === 0 ? (
              <p
                data-testid="commentary-empty"
                className="rounded-[14px] border border-line bg-surface p-5 text-ink-muted"
              >
                {t.commentaryEmpty}
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {g.items.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-5 py-4"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <b className="text-[16px]">{c.title}</b>
                      <span className="text-[13px] text-ink-muted">
                        {[c.explains, c.source.edition.name, c.source.edition.publisher]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                    <span className="inline-flex min-h-7 flex-none items-center rounded-full bg-sand px-[10px] text-[13px] font-bold text-kasaya-deep">
                      {t.commentaryTied}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <section aria-labelledby="linked" className="flex flex-col gap-[18px]">
          <SectionHead id="linked" title={t.linkedTitle} />
          {example ? (
            <Link href="/knowledge/tipitaka" className={card}>
              <span className={tag}>{t.linkedExample}</span>
              <b className="text-[18px]">
                {example.title} · {example.explains}
              </b>
              <span className={cardSub}>{t.linkedLine}</span>
            </Link>
          ) : (
            <p className="rounded-[14px] border border-line bg-surface p-5 text-ink-muted">
              {t.linkedNone}
            </p>
          )}
        </section>
      </div>
    </Shell>
  );
}
