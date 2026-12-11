import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BlankSteps,
  card,
  LearnPage,
  pillGhost,
  pillPrimary,
  Section,
} from '@/components/learn/learn-page';
import { Hotlines } from '@/components/learn/hotlines';
import { MeditationTimer } from '@/components/learn/meditation-timer';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';

const t = learn.patipatti;
export const metadata: Metadata = { title: t.title };

/** /patipatti (PatipattiHome · Pad · M). Timer works now; steps and methods are blank. Practice log hidden (no streaks, nothing stored). */
export default function Patipatti() {
  return (
    <LearnPage here="/patipatti" crumbs={[[t.title]]} title={t.title} lead={t.lead}>
      <div className="flex flex-wrap gap-3">
        <Link href="/patipatti/start" className={pillPrimary}>
          {t.start}
        </Link>
        <Link href="/patipatti/safety" className={pillGhost}>
          {t.safety}
        </Link>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Section id="first" title={t.firstTitle}>
          <BlankSteps n={5} />
        </Section>
        <Section id="timer" title={t.timer}>
          <MeditationTimer options={[10, 20, 30]} initial={20} />
        </Section>
      </div>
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
      <Hotlines />
    </LearnPage>
  );
}
