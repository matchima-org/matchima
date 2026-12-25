import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BlankSteps,
  card,
  cardSub,
  cardTitle,
  LearnPage,
  Section,
  tag,
  tagCream,
} from '@/components/learn/learn-page';
import { heroGhost, heroPrimary } from '@/components/site/hero';
import { Hotlines, SafeBar } from '@/components/learn/hotlines';
import { MeditationTimer } from '@/components/learn/meditation-timer';
import { learn } from '@/i18n/th-learn';
import { cn } from '@/lib/cn';
import * as L from '@/lib/learning';
import { isVisible } from '@/lib/visibility';

const t = learn.patipatti;
export const metadata: Metadata = { title: t.title };

/** /patipatti (PatipattiHome · Pad · M). Timer works now; steps and methods are blank. Practice log hidden (no streaks, nothing stored). */
export default function Patipatti() {
  const log = isVisible('practice.log');
  return (
    <LearnPage
      here="/patipatti"
      crumbs={[[t.title]]}
      eyebrow={t.eyebrow}
      title={t.heading}
      lead={t.heroLead}
      actions={
        <>
          <Link href="/patipatti/start" className={heroPrimary}>
            {t.start}
          </Link>
          <Link href="/patipatti/safety" className={heroGhost}>
            {t.safety}
          </Link>
        </>
      }
      chips={[{ label: t.readAll }, ...(log ? [{ label: t.logNeedsLogin, dashed: true }] : [])]}
      aside={
        <>
          <b id="timer" className="scroll-mt-24 text-[15px]">
            {t.timerTitle}
          </b>
          <MeditationTimer options={[10, 20, 30]} initial={20} onDark thai bell wide />
        </>
      }
      asideLabel={t.timerTitle}
    >
      <Section
        id="first"
        title={t.firstTitle}
        lead={t.firstLead}
        more={{ href: '/patipatti/start', label: t.readFull }}
      >
        <BlankSteps n={5} row />
      </Section>
      <Section id="ways" title={t.waysTitle} lead={t.waysLead}>
        <div className="grid gap-4 lg:grid-cols-2">
          {L.WAYS.map((w) => (
            <div
              key={w.id}
              className="flex flex-col gap-[10px] rounded-[20px] border border-line bg-surface p-[24px_28px]"
            >
              <span className={tag}>{w.name}</span>
              <h3 className={cardTitle}>{t.wayShort[w.id]}</h3>
              <p className={cardSub}>{learn.blank}</p>
              <ul className="flex flex-col">
                {w.methods.map((m) => (
                  <li key={m.id} className="border-t border-line">
                    <Link
                      href={`/patipatti/${w.id}/${m.id}`}
                      className="flex min-h-[72px] items-center justify-between gap-3 text-ink no-underline hover:text-kasaya-deep"
                    >
                      <span className="flex flex-col">
                        <b className="text-[15px]">{m.name}</b>
                        <span className="text-[14px] text-ink-muted">{learn.blank}</span>
                      </span>
                      <span aria-hidden="true" className="text-[15px] font-bold text-kasaya-deep">
                        ›
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="border-t border-line pt-3 text-[14px] text-ink-muted">
                {t.source}: {learn.cite}
              </p>
            </div>
          ))}
        </div>
      </Section>
      <Section id="tools" title={log ? t.toolsTitle : t.toolsTitleNoLog}>
        <div className={cn('grid gap-4', log ? 'lg:grid-cols-3' : 'md:grid-cols-2')}>
          <a href="#timer" className={card}>
            <span className={`${tagCream} self-start`}>{t.ready}</span>
            <b className={cardTitle}>{t.timerTitle}</b>
            <span className={cardSub}>{t.timerSub}</span>
          </a>
          {L.COURSES.map((c) => (
            <Link key={c.id} href={`/patipatti/course/${c.id}`} className={card}>
              <span className={tag}>{t.course}</span>
              <b className={cardTitle}>{c.title}</b>
              <span className={cardSub}>
                {L.thaiNumber(c.days)} วัน · {learn.blank}
              </span>
            </Link>
          ))}
          {log && (
            <Link href="/login?next=%2Fpatipatti" className={card}>
              <span className={cn(tag, 'border-dashed')}>{t.logTag}</span>
              <b className={cardTitle}>{t.logTitle}</b>
              <span className={cardSub}>{t.logSub}</span>
            </Link>
          )}
        </div>
      </Section>
      <Section id="faq" title={t.faqTitle}>
        <dl className="flex flex-col">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex flex-col gap-1 border-t border-line py-4">
              <dt className="text-[14px] font-bold md:text-[15px]">{t.faqQ(L.thaiNumber(n))}</dt>
              <dd className="text-[13px] text-ink-muted md:text-[14px]">{learn.safety.lead}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section id="fruit" title={t.fruitTitle}>
        <Link href="/pativedha" className={card}>
          <span className={tag}>{t.fruitTag}</span>
          <b className={cardTitle}>{t.fruitHead}</b>
          <span className={cardSub}>{t.fruitSub}</span>
        </Link>
      </Section>
      <SafeBar />
      <Hotlines />
    </LearnPage>
  );
}
