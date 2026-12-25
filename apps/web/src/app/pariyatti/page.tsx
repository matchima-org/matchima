import type { Metadata } from 'next';
import Link from 'next/link';
import {
  card,
  cardSub,
  cardTitle,
  HeroSteps,
  LearnPage,
  MemberBand,
  Section,
  tag,
  tagCream,
} from '@/components/learn/learn-page';
import { heroGhost, heroPrimary } from '@/components/site/hero';
import { askCopy } from '@/i18n/th-ask';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';
import { isVisible } from '@/lib/visibility';

const t = learn.pariyatti;
/** "วิชาที่เปิดเรียน": the subjects the board puts first (two of นักธรรมตรี, one of บาลีพื้นฐาน). */
const OPEN = (
  [
    ['naktham', 'tri', 0],
    ['naktham', 'tri', 1],
    ['pali', 'basic', 0],
  ] as const
).flatMap(([track, level, i]) => {
  const f = L.findLevel(track, level);
  const s = f?.level.subjects[i];
  return f && s ? [{ ...f, subject: s }] : [];
});

export const metadata: Metadata = { title: t.title };

/** /pariyatti (PariyattiHome · Pad · M). Tracks are structure; their content is blank. */
export default function Pariyatti() {
  // Saved progress, exercises and วาทะปริยัติ are hidden: nothing on the page may speak of them (PO 2026-12-25).
  const member = isVisible('learn.member');
  return (
    <LearnPage
      here="/pariyatti"
      crumbs={[[t.title]]}
      eyebrow={t.eyebrow}
      title={t.heading}
      lead={t.heroLead}
      actions={
        <>
          <Link href="/pariyatti/naktham/tri" className={heroPrimary}>
            {t.startAt}
          </Link>
          <a href="#tracks" className={heroGhost}>
            {t.seeTracks}
          </a>
        </>
      }
      chips={[
        { label: t.readAll },
        ...(member ? [{ label: t.progressNeedsLogin, dashed: true }] : []),
      ]}
      aside={
        <HeroSteps
          title={t.howTitle}
          steps={member ? [...t.how, t.howExercise, t.howMember] : t.how}
        />
      }
      asideLabel={t.howTitle}
    >
      <Section id="where" title={t.whereTitle} lead={t.whereLead}>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-4">
          {t.where.map(([who, goal, start, href]) => (
            <Link key={href} href={href} className={card}>
              <span className={tag}>{who}</span>
              <b className={`text-balance ${cardTitle}`}>{goal}</b>
              <span className={cardSub}>{t.startWith(start)}</span>
            </Link>
          ))}
        </div>
      </Section>
      <Section id="tracks" title={t.tracksCount(L.thaiNumber(L.TRACKS.length))} lead={t.tracksLead}>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {L.TRACKS.map((tr) => (
            <Link key={tr.id} href={`/pariyatti/${tr.id}`} className={card}>
              <span className={tag}>
                {tr.levels.map((l) => l.name.replace(tr.name, '').trim() || l.name).join(' · ')}
              </span>
              <b className={cardTitle}>{tr.name}</b>
              <span className={cardSub}>{tr.forWhom}</span>
              <span className="mt-auto border-t border-line pt-[10px] text-[13px] text-ink-muted md:text-[14px]">
                <b className="text-ink">{t.mainSubjects}</b>{' '}
                {tr.levels[0]!.subjects.map((s) => s.name).join(' · ')}
              </span>
            </Link>
          ))}
          <Link
            href="/ai"
            className="flex flex-col gap-[10px] rounded-[20px] border border-kasaya bg-sand p-[24px_28px] text-ink no-underline hover:border-kasaya-deep hover:text-ink"
          >
            <span className="text-[13px] font-bold text-kasaya-deep">{askCopy.title}</span>
            <b className={cardTitle}>{t.unsure}</b>
            <span className={cardSub}>{t.unsureSub}</span>
          </Link>
        </div>
      </Section>
      <Section
        id="open"
        title={t.openTitle}
        lead={t.openLead}
        more={{ href: '/pariyatti/naktham/tri', label: t.openMore }}
      >
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
          {OPEN.map(({ track, level, subject }) => (
            <Link
              key={`${level.id}-${subject.id}`}
              href={`/pariyatti/${track.id}/${level.id}/${subject.id}-${subject.lessons[0]!.id}`}
              className={card}
            >
              <span className="flex flex-wrap gap-2">
                <span className={tag}>{level.name}</span>
                <span className={tagCream}>{learn.patipatti.readAll}</span>
              </span>
              <b className={cardTitle}>{subject.name}</b>
              <span className={cardSub}>
                {learn.blank} · {t.lessonCount(L.thaiNumber(subject.lessons.length))}
              </span>
            </Link>
          ))}
        </div>
      </Section>
      <MemberBand text={t.loginBandHome} next="/pariyatti" />
    </LearnPage>
  );
}
