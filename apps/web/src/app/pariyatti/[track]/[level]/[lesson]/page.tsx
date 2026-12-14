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
      <ol aria-label="ขั้นของบทเรียน" className="flex items-start">
        {L.LESSON_STAGES.map((s, n) => (
          <li key={s} className="relative flex flex-1 flex-col items-center gap-1 text-center">
            {n > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-1/2 top-[18px] h-px w-full bg-line"
              />
            )}
            <a
              href={`#stage-${n + 1}`}
              className="relative z-[1] flex h-9 w-9 items-center justify-center rounded-full border border-kasaya-deep bg-surface font-semibold text-kasaya-deep no-underline"
            >
              {L.thaiNumber(n + 1)}
            </a>
            <span className="px-1 text-[13px] leading-tight text-ink-muted md:text-[14px]">
              {s}
            </span>
          </li>
        ))}
      </ol>
      {L.LESSON_STAGES.map((s, n) => (
        <div key={s} className="rounded-lg border border-line bg-surface p-5 md:p-6">
          <Section id={`stage-${n + 1}`} title={t.stage(L.thaiNumber(n + 1), s)}>
            <p className="font-reading text-reader">{learn.blank}</p>
            {n === 0 && <CiteBox />}
          </Section>
        </div>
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
          <Link
            href={`${base}/${subject.id}-${next.id}`}
            className="flex min-w-[240px] flex-col rounded-lg border border-line bg-surface px-5 py-3 text-ink no-underline hover:border-kasaya-deep hover:text-ink"
          >
            <span className="text-[13px] text-ink-muted">{t.next} ›</span>
            <b>{next.title}</b>
          </Link>
        )}
      </nav>
    </LearnPage>
  );
}
