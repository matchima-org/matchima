import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CiteBox, LearnPage, pillPrimary, Section } from '@/components/learn/learn-page';
import { learn } from '@/i18n/th-learn';
import { cn } from '@/lib/cn';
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
      title={`${heading} · ${lesson.title}`}
      lead={`${level.name} · ${learn.patipatti.readAll}`}
    >
      <ol aria-label="ขั้นของบทเรียน" className="grid grid-cols-4 gap-2">
        {L.LESSON_STAGES.map((s, n) => (
          <li key={s}>
            <a
              href={`#stage-${n + 1}`}
              className="flex min-h-touch flex-col items-center gap-2 text-center text-[13px] font-semibold leading-tight text-ink-muted no-underline hover:text-ink md:text-[15px] lg:flex-row lg:gap-3 lg:text-left"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex h-11 w-11 flex-none items-center justify-center rounded-full border-2 border-kasaya-deep',
                  n === 0 ? 'bg-kasaya-deep text-surface' : 'bg-surface text-kasaya-deep',
                )}
              >
                {L.thaiNumber(n + 1)}
              </span>
              <span>
                {s.split(' · ').map((w, k) => (
                  <span key={w} className="inline-block">
                    {k > 0 && <>&nbsp;·&nbsp;</>}
                    {w}
                  </span>
                ))}
              </span>
            </a>
          </li>
        ))}
      </ol>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          {L.LESSON_STAGES.map((s, n) => (
            <section
              key={s}
              aria-labelledby={`stage-${n + 1}`}
              className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5 md:p-7"
            >
              {n === 0 ? (
                <>
                  <span className="text-[14px] font-semibold text-kasaya-deep">
                    {t.stage(L.thaiNumber(1), s)}
                  </span>
                  <h2 id="stage-1" className="scroll-mt-24 text-[22px] md:text-[24px]">
                    {lesson.title}
                  </h2>
                </>
              ) : (
                <h2 id={`stage-${n + 1}`} className="scroll-mt-24 font-sans text-[17px] font-bold">
                  {t.stage(L.thaiNumber(n + 1), s)}
                </h2>
              )}
              <p className="text-[17px] leading-[1.8]">{learn.blank}</p>
              {n === 2 && member && (
                <div className="flex flex-col items-start gap-3 rounded-[16px] border border-dashed border-kasaya-deep p-4">
                  <span className="text-[14px] font-semibold text-kasaya-deep">{t.debateTag}</span>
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
          ))}
        </div>
        <Section id="source" title={t.source}>
          <CiteBox />
        </Section>
      </div>
      <nav aria-label="บทก่อนและถัดไป" className="flex flex-col gap-3">
        {next && (
          <Link
            href={`${base}/${subject.id}-${next.id}`}
            className="flex items-center justify-between gap-4 rounded-lg border border-line bg-surface px-5 py-4 text-ink no-underline hover:border-kasaya-deep hover:text-ink"
          >
            <span className="flex min-w-0 flex-col">
              <span className="text-[14px] text-ink-muted">{t.next}</span>
              <b>
                {t.lessonNo(L.thaiNumber(Number(next.id)))} · {next.title}
              </b>
            </span>
            <span aria-hidden="true">›</span>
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
