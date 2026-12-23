import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CiteBox, LearnPage, pillPrimary, rowSub, rowTitle } from '@/components/learn/learn-page';
import { LessonStages } from '@/components/learn/lesson-stages';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';
import { isVisible } from '@/lib/visibility';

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
  const heading = t.lessonOf(subject.name, L.thaiNumber(Number(lesson.id)));
  const member = isVisible('learn.member');
  const panels = L.LESSON_STAGES.map((s, n) => (
    <section
      key={s}
      aria-labelledby={`stage-${n + 1}`}
      className="flex flex-col gap-[14px] rounded-[24px] border border-line bg-surface px-7 py-6"
    >
      {n === 0 && (
        <span className="text-[13px] font-bold text-kasaya-deep">
          {t.stage(L.thaiNumber(1), s)}
        </span>
      )}
      <h2 id={`stage-${n + 1}`} className="scroll-mt-24 text-[21px] md:text-[24px]">
        {n === 0 ? lesson.title : t.stage(L.thaiNumber(n + 1), s)}
      </h2>
      <p className="text-[16px] leading-[1.7] md:text-[18px]">{learn.blank}</p>
      {n === 2 && member && (
        <div className="flex flex-col items-start gap-3 rounded-[16px] border border-dashed border-kasaya-deep p-4">
          <span className="text-[13px] font-bold text-kasaya-deep">{t.debateTag}</span>
          <p className="text-[15px]">{t.debateLogin}</p>
          <Link
            href={`/login?next=${encodeURIComponent(`${base}/${p.lesson}`)}`}
            className={pillPrimary}
          >
            {t.debateCta}
          </Link>
        </div>
      )}
    </section>
  ));
  return (
    <LearnPage
      plain
      loose
      here={`${base}/${p.lesson}`}
      crumbs={[
        [t.title, '/pariyatti'],
        [track.name, `/pariyatti/${track.id}`],
        [level.name, base],
        [subject.name],
      ]}
      upLink={{ href: base, label: `${level.name} · ${subject.name}` }}
      title={
        <>
          {heading}
          <span className="sr-only"> · {lesson.title}</span>
        </>
      }
      meta={`${level.name} · ${learn.patipatti.readAll}`}
    >
      <LessonStages
        stages={L.LESSON_STAGES}
        panels={panels}
        aside={<CiteBox label={t.source} link={learn.openInReader} />}
      />
      <p
        data-testid="blank-note"
        className="rounded-md border border-dashed border-ink-muted/60 px-4 py-3 text-[14px] text-ink-muted"
      >
        {learn.blankNote}
      </p>
      <nav aria-label="บทก่อนและถัดไป" className="flex flex-col gap-3">
        {next && (
          <Link
            href={`${base}/${subject.id}-${next.id}`}
            className="flex min-h-[94px] items-center justify-between gap-3 rounded-lg border border-line bg-surface px-5 py-[14px] text-ink no-underline hover:border-kasaya-deep hover:text-ink"
          >
            <span className="flex min-w-0 flex-col">
              <span className={rowSub}>{t.next}</span>
              <b className={rowTitle}>
                {t.lessonNo(L.thaiNumber(Number(next.id)))} · {next.title}
              </b>
            </span>
            <span aria-hidden="true" className="text-[19px] font-bold text-kasaya-deep">
              ›
            </span>
          </Link>
        )}
        {prev && (
          <Link
            href={`${base}/${subject.id}-${prev.id}`}
            className="flex min-h-touch items-center self-start"
          >
            ‹ {t.prev}
          </Link>
        )}
      </nav>
    </LearnPage>
  );
}
