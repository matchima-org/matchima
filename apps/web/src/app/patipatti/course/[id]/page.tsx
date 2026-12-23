import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LearnPage, pillPrimary, Section } from '@/components/learn/learn-page';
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
      loose
      flow
      big
      here={`/patipatti/course/${c.id}`}
      crumbs={[[t.title, '/patipatti'], [t.course], [c.title]]}
      upLink={{ href: '/patipatti', label: t.title }}
      chip={t.course}
      title={c.title}
      lead={learn.blank}
      asideLabel={t.timer}
      aside={
        <div className="flex flex-col gap-[14px] rounded-[24px] border border-line bg-surface p-6">
          <h2 id="timer" className="font-sans text-[14px] font-bold md:text-[15px]">
            {t.timer}
          </h2>
          <MeditationTimer options={[10, 20, 30]} initial={20} thai allowCustom={false} boxed />
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-[6px] text-[14px] md:text-[15px]">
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
              className={`${pillPrimary} min-h-[52px] justify-center text-[15px] font-bold`}
            >
              {t.startCourse}
            </Link>
          )}
        </div>
      }
      footer={
        <>
          <p className="rounded-[12px] bg-surface-subtle px-[14px] py-[10px] text-[13px] text-ink-muted md:text-[14px]">
            {t.noEval} ·{' '}
            <Link href="/patipatti/safety" className="underline">
              {learn.safety.title}
            </Link>
          </p>
          <Hotlines />
        </>
      }
    >
      <Section id="schedule" title={t.courseSchedule} small>
        <ol className="flex flex-col">
          {Array.from({ length: c.days }, (_, i) => (
            <li key={i} className="flex items-start gap-[14px] border-b border-line py-[14px]">
              <b className="w-16 shrink-0 text-[14px] text-kasaya-deep md:text-[15px]">
                {t.day(L.thaiNumber(i + 1))}
              </b>
              <span className="flex flex-col">
                <b className="text-[14px] md:text-[15px]">[หัวข้อ]</b>
                <span className="text-[13px] text-ink-muted md:text-[14px]">{t.minutes}</span>
              </span>
            </li>
          ))}
        </ol>
      </Section>
      <Section id="course-source" title={t.courseSource} small>
        <Link
          href="/knowledge"
          className="self-start text-[14px] font-bold underline md:text-[15px]"
        >
          {learn.blank} · {learn.openReader}
        </Link>
      </Section>
    </LearnPage>
  );
}
