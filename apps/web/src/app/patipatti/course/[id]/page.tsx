import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CiteBox, LearnPage, Section } from '@/components/learn/learn-page';
import { Hotlines } from '@/components/learn/hotlines';
import { MeditationTimer } from '@/components/learn/meditation-timer';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';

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
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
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
          <CiteBox />
        </Section>
        <Section id="timer" title={t.timer}>
          <MeditationTimer options={[10, 20, 30]} initial={20} thai />
          <p className="text-[14px] text-ink-muted">{t.noEval}</p>
        </Section>
      </div>
      <Hotlines />
    </LearnPage>
  );
}
