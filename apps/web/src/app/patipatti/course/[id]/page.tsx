import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CiteBox, LearnPage, pillPrimary, Section } from '@/components/learn/learn-page';
import { Hotlines } from '@/components/learn/hotlines';
import { MeditationTimer } from '@/components/learn/meditation-timer';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';
import { isVisible } from '@/lib/visibility';

const t = learn.patipatti;
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: L.findCourse((await params).id)?.title ?? t.course };
}

/** /patipatti/course/[id] (PatipattiCourse · M): blank schedule + the timer. Nothing is stored or scored. */
export default async function CoursePage({ params }: P) {
  const c = L.findCourse((await params).id);
  if (!c) notFound();
  return (
    <LearnPage
      plain
      here={`/patipatti/course/${c.id}`}
      crumbs={[[t.title, '/patipatti'], [t.course], [c.title]]}
      eyebrow={t.course}
      title={c.title}
      lead={learn.blank}
      asideLabel={t.timer}
      aside={
        <div className="flex flex-col gap-4 self-start rounded-[20px] border border-line bg-surface p-5 lg:p-6">
          <h2 id="timer" className="font-sans text-[17px] font-bold">
            {t.timer}
          </h2>
          <MeditationTimer options={[10, 20, 30]} initial={20} thai />
          <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 border-t border-line pt-4 text-[15px]">
            {(
              [
                [t.duration, `${L.thaiNumber(c.days)} วัน`],
                [t.perDay, t.minutes],
                [t.cost, t.costBlank],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-ink-muted">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {isVisible('practice.log') && (
            <Link
              href={`/login?next=${encodeURIComponent(`/patipatti/course/${c.id}`)}`}
              className={`${pillPrimary} justify-center`}
            >
              {t.startCourse}
            </Link>
          )}
        </div>
      }
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
        <Section id="schedule" title={t.courseSchedule}>
          <ol className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
            {Array.from({ length: c.days }, (_, i) => (
              <li key={i} className="flex min-h-[52px] items-center gap-4 px-4 py-2">
                <b className="w-14 shrink-0">{t.day(L.thaiNumber(i + 1))}</b>
                <span className="flex-1">[หัวข้อ]</span>
                <span className="text-[14px] text-ink-muted">[นาที]</span>
              </li>
            ))}
          </ol>
        </Section>
        <Section id="course-source" title={t.courseSource}>
          <CiteBox />
        </Section>
      </div>
      <p className="rounded-[10px] bg-surface-subtle px-4 py-3 text-[15px]">
        {t.noEval} ·{' '}
        <Link href="/patipatti/safety" className="font-semibold underline">
          {learn.safety.title}
        </Link>
      </p>
      <Hotlines />
    </LearnPage>
  );
}
