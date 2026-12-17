import type { Metadata } from 'next';
import Link from 'next/link';
import { LearnPage, pillGhost, pillPrimary, Section } from '@/components/learn/learn-page';
import { Hotlines } from '@/components/learn/hotlines';
import { learn } from '@/i18n/th-learn';

const t = learn.pativedha;
export const metadata: Metadata = { title: t.title };

/** /pativedha (PativedhaHome · Pad · M): text topics blank; no scores, no attainment checks. */
export default function Pativedha() {
  return (
    <LearnPage
      here="/pativedha"
      crumbs={[[t.eyebrow]]}
      eyebrow={`${t.eyebrow} · ${t.title}`}
      title={t.title}
      lead={t.lead}
    >
      <section className="flex flex-col gap-1 rounded-[14px] border-l-4 border-kasaya-deep bg-surface px-5 py-4">
        <b className="text-[17px]">{t.noCertTitle}</b>
        <p className="text-[15px]">{t.noCert}</p>
      </section>
      <Section id="texts" title={t.textsTitle} lead={t.textsLead}>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {t.topics.map((x) => (
            <li
              key={x}
              className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-5"
            >
              <b className="text-[18px]">{x}</b>
              <span className="text-ink-muted">{learn.blank}</span>
              <Link href="/search" className="self-start text-[14px] font-semibold underline">
                {t.search}
              </Link>
            </li>
          ))}
        </ul>
      </Section>
      <section className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-kasaya-deep p-5 md:flex-row md:items-center">
        <p>{t.ask}</p>
        <Link href="/ai" className={pillPrimary}>
          {t.askCta}
        </Link>
      </section>
      <Section id="safe" title={t.safeTitle}>
        <Link href="/patipatti/safety" className={pillGhost + ' self-start'}>
          {t.safeCta}
        </Link>
        <Hotlines compact />
      </Section>
    </LearnPage>
  );
}
