import Link from 'next/link';
import { CorpusUnavailable, SampleBanner } from '@/components/knowledge/unavailable';
import { card, NoteBar, Section, tag } from '@/components/learn/learn-page';
import { Hero } from '@/components/site/hero';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';
import { corpus, type Commentary } from '@/lib/corpus';
import { thaiNum } from '@/lib/thai-num';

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
      lead: t.commentary[kind][1],
      items: r.ok ? r.value : [],
    };
  });
  const example = groups.flatMap((g) => g.items)[0];
  return (
    <Shell next={HERE}>
      <Hero
        crumbs={[[t.title, '/knowledge'], [t.commentaryCrumb]]}
        eyebrow={t.commentaryEyebrow}
        title={t.commentaryTitle}
        lead={t.commentaryLead}
      />
      <div className="wrap flex flex-col gap-12 py-10 lg:gap-16">
        <div className="flex flex-col gap-4">
          <SampleBanner />
          <NoteBar>{t.commentaryRights}</NoteBar>
        </div>
        <Section id="types" title={t.commentaryTypes}>
          <div className="grid gap-4 sm:grid-cols-3">
            {groups.map((g) => (
              <Link
                key={g.kind}
                href={`?type=${g.kind}#${g.kind}`}
                aria-current={g.kind === current ? 'page' : undefined}
                className={card}
              >
                <span className={tag}>
                  {g.items.length ? t.commentaryCount(thaiNum(g.items.length)) : t.commentaryNone}
                </span>
                <b className="font-serif text-[21px]">{g.name}</b>
                <span className="text-[14px] text-ink-muted">{g.lead}</span>
              </Link>
            ))}
          </div>
        </Section>
        {groups.map((g) => (
          <div key={g.kind} className="[&_h2]:scroll-mt-24">
            <Section
              id={g.kind}
              title={t.commentaryList(g.name)}
              more={
                g.kind === 'atthakatha'
                  ? { href: '/knowledge/sources', label: t.editionsLink }
                  : undefined
              }
            >
              {g.items.length === 0 ? (
                <p
                  data-testid="commentary-empty"
                  className="rounded-lg border border-line bg-surface p-5 text-ink-muted"
                >
                  {t.commentaryEmpty}
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {g.items.map((c) => (
                    <li
                      key={c.id}
                      className="flex flex-col gap-1 rounded-lg border border-line bg-surface px-5 py-4"
                    >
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
            </Section>
          </div>
        ))}
        <Section id="linked" title={t.linkedTitle}>
          {example ? (
            <Link href="/knowledge/tipitaka" className={card}>
              <span className={tag}>{t.linkedExample}</span>
              <b className="text-[18px]">
                {example.title} · {example.explains}
              </b>
              <span className="text-[14px] font-semibold text-kasaya-deep">{t.linkedOpen} ›</span>
            </Link>
          ) : (
            <p className="rounded-lg border border-line bg-surface p-5 text-ink-muted">
              {t.linkedNone}
            </p>
          )}
        </Section>
      </div>
    </Shell>
  );
}
