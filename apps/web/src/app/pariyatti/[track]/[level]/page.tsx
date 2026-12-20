import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  LearnPage,
  MemberBand,
  NoteBar,
  PillLinks,
  Section,
  tagCream,
} from '@/components/learn/learn-page';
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
      <Section id="subjects" title={t.subjects}>
        <PillLinks
          current={q.s ? subject.id : undefined}
          items={level.subjects.map((x) => ({ key: x.id, href: `?s=${x.id}`, label: x.name }))}
        />
      </Section>
      <Section
        id="lessons"
        title={t.subjectLessons(subject.name)}
        lead={learn.blank}
        more={{ href: `${base}/${subject.id}-1`, label: t.start, stack: true }}
      >
        <ol className="flex flex-col gap-3">
          {subject.lessons.map((l) => (
            <li key={l.id}>
              <Link
                href={`${base}/${subject.id}-${l.id}`}
                className="flex min-h-[72px] items-center justify-between gap-4 rounded-[14px] border border-line bg-surface px-5 py-[14px] text-ink no-underline hover:border-kasaya-deep hover:text-ink"
              >
                <span className="flex min-w-0 flex-col">
                  <b className="text-[15px]">
                    {t.lessonNo(L.thaiNumber(Number(l.id)))} · {l.title}
                  </b>
                  <span className="text-[14px] text-ink-muted">{learn.blank}</span>
                </span>
                <span className={`${tagCream} flex-none self-center`}>
                  {learn.patipatti.readAll}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </Section>
      <MemberBand text={t.loginBand} next={base} />
      <Section id="exams" title={t.examTitle}>
        <NoteBar title={t.examState}>{t.examBody}</NoteBar>
      </Section>
    </LearnPage>
  );
}
