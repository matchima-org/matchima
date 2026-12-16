import type { Metadata } from 'next';
import Link from 'next/link';
import { BlankSteps, card, LearnPage, Section } from '@/components/learn/learn-page';
import { heroGhost, heroPrimary } from '@/components/site/hero';
import { Hotlines } from '@/components/learn/hotlines';
import { MeditationTimer } from '@/components/learn/meditation-timer';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';

const t = learn.patipatti;
export const metadata: Metadata = { title: t.title };

/** /patipatti (PatipattiHome · Pad · M). Timer works now; steps and methods are blank. Practice log hidden (no streaks, nothing stored). */
export default function Patipatti() {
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
      chips={[{ label: t.readAll }, { label: t.logNeedsLogin, dashed: true }]}
      aside={
        <>
          <b id="timer" className="scroll-mt-24 text-[15px]">
            {t.timerTitle}
          </b>
          <MeditationTimer options={[10, 20, 30]} initial={20} onDark thai />
        </>
      }
      asideLabel={t.timerTitle}
    >
      <Section
        id="first"
        title={t.firstTitle}
        more={{ href: '/patipatti/start', label: t.readFull }}
      >
        <BlankSteps n={5} row />
      </Section>
      <Section id="ways" title={t.waysTitle} lead={t.waysLead}>
        <div className="grid gap-4 md:grid-cols-2">
          {L.WAYS.map((w) => (
            <div
              key={w.id}
              className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-5"
            >
              <b className="font-serif text-[21px]">{w.name}</b>
              <ul className="flex flex-col">
                {w.methods.map((m) => (
                  <li key={m.id}>
                    <Link
                      href={`/patipatti/${w.id}/${m.id}`}
                      className="flex min-h-touch items-center"
                    >
                      {m.name} ›
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
      <Section id="tools" title={t.toolsTitle}>
        <div className="grid gap-4 md:grid-cols-2">
          <a href="#timer" className={card}>
            <span className="text-[13px] text-ink-muted">{t.ready}</span>
            <b className="text-[18px]">{t.timerTitle}</b>
            <span className="text-[14px] text-ink-muted">{t.timerSub}</span>
          </a>
          {L.COURSES.map((c) => (
            <Link key={c.id} href={`/patipatti/course/${c.id}`} className={card}>
              <span className="text-[13px] text-ink-muted">{t.course}</span>
              <b className="text-[18px]">{c.title}</b>
              <span className="text-[14px] text-ink-muted">
                {L.thaiNumber(c.days)} วัน · {learn.blank}
              </span>
            </Link>
          ))}
        </div>
      </Section>
      <Section id="fruit" title={t.fruitTitle}>
        <Link href="/pativedha" className={card}>
          <span className="text-[13px] text-ink-muted">{t.fruitTag}</span>
          <b className="font-serif text-[21px]">{t.fruitHead}</b>
          <span className="text-[14px] text-ink-muted">{t.fruitSub}</span>
        </Link>
      </Section>
      <Hotlines />
    </LearnPage>
  );
}
