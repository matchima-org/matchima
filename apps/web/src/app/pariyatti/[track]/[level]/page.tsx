import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LearnPage, pillPrimary, Section } from '@/components/learn/learn-page';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';

const t = learn.pariyatti;
type P = { params: Promise<{ track: string; level: string }> };
type S = { searchParams: Promise<{ s?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await params;
  return { title: L.findLevel(p.track, p.level)?.level.name ?? t.title };
}

/** /pariyatti/[track]/[level] (PariyattiLevel · M): subjects and their lessons. */
export default async function LevelPage({ params, searchParams }: P & S) {
  const p = await params;
  const q = await searchParams;
  const f = L.findLevel(p.track, p.level);
  if (!f) notFound();
  const { track, level } = f;
  const subject = level.subjects.find((x) => x.id === q.s) ?? level.subjects[0]!;
  const base = `/pariyatti/${track.id}/${level.id}`;
  return (
    <LearnPage
      here={base}
      crumbs={[[t.title, '/pariyatti'], [track.name, `/pariyatti/${track.id}`], [level.name]]}
      eyebrow={`${t.title} · ชั้น`}
      title={level.name}
      lead={t.readAll}
    >
      <nav aria-label={t.subjects} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {level.subjects.map((x) => (
          <Link
            key={x.id}
            href={`${base}?s=${x.id}`}
            scroll={false}
            aria-current={x.id === subject.id ? 'page' : undefined}
            className={
              x.id === subject.id
                ? 'flex min-h-touch flex-none items-center rounded-full bg-kasaya-deep px-5 font-semibold text-surface no-underline hover:text-surface'
                : 'flex min-h-touch flex-none items-center rounded-full border border-border bg-surface px-5 font-semibold text-ink no-underline hover:text-ink'
            }
          >
            {x.name}
          </Link>
        ))}
      </nav>
      <Section id={subject.id} title={subject.name}>
        <ol className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {subject.lessons.map((l) => (
            <li key={l.id}>
              <Link
                href={`${base}/${subject.id}-${l.id}`}
                className="flex min-h-[64px] items-center gap-4 px-4 py-2 text-ink no-underline hover:text-ink"
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-sand font-semibold text-kasaya-deep"
                >
                  {L.thaiNumber(Number(l.id))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="sr-only">บทที่ {L.thaiNumber(Number(l.id))} · </span>
                  {l.title}
                </span>
                <span className="flex-none rounded-full bg-surface-subtle px-3 py-1 text-[13px] text-ink-muted">
                  {learn.patipatti.readAll}
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <div>
          <Link href={`${base}/${subject.id}-1`} className={pillPrimary}>
            {t.start} ›
          </Link>
        </div>
      </Section>
    </LearnPage>
  );
}
