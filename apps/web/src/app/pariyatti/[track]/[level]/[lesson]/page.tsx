import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CiteBox, LearnPage, Section } from '@/components/learn/learn-page';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';

const t = learn.pariyatti;
type P = { params: Promise<{ track: string; level: string; lesson: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await params;
  return { title: L.findLesson(p.track, p.level, p.lesson)?.lesson.title ?? t.title };
}

/** /pariyatti/[track]/[level]/[lesson] (PariyattiLesson · Pad · M): four stages, all blank. Exercises and วาทะ are hidden until built. */
export default async function LessonPage({ params }: P) {
  const p = await params;
  const f = L.findLesson(p.track, p.level, p.lesson);
  if (!f) notFound();
  const { track, level, subject, lesson } = f;
  const base = `/pariyatti/${track.id}/${level.id}`;
  const i = subject.lessons.indexOf(lesson);
  const prev = subject.lessons[i - 1];
  const next = subject.lessons[i + 1];
  return (
    <LearnPage
      plain
      here={`${base}/${p.lesson}`}
      crumbs={[
        [t.title, '/pariyatti'],
        [track.name, `/pariyatti/${track.id}`],
        [level.name, base],
        [subject.name],
      ]}
      eyebrow={t.lessonOf(subject.name, L.thaiNumber(Number(lesson.id)))}
      title={lesson.title}
      lead={`${level.name} · ${t.readAll}`}
    >
      <ol aria-label="ขั้นของบทเรียน" className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {L.LESSON_STAGES.map((s, n) => (
          <li key={s} className="rounded-md border border-line bg-surface px-3 py-2 text-[14px]">
            <b>{L.thaiNumber(n + 1)}</b> {s}
          </li>
        ))}
      </ol>
      {L.LESSON_STAGES.map((s, n) => (
        <Section key={s} id={`stage-${n + 1}`} title={t.stage(L.thaiNumber(n + 1), s)}>
          <p className="font-reading text-reader">{learn.blank}</p>
          {n === 0 && <CiteBox />}
        </Section>
      ))}
      <nav aria-label="บทก่อนและถัดไป" className="flex flex-wrap justify-between gap-3">
        {prev ? (
          <Link href={`${base}/${subject.id}-${prev.id}`} className="min-h-touch py-2">
            ‹ {t.prev}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`${base}/${subject.id}-${next.id}`} className="min-h-touch py-2">
            {t.next} ›
          </Link>
        )}
      </nav>
    </LearnPage>
  );
}
