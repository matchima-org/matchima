import type { Metadata } from 'next';
import Link from 'next/link';
import {
  card,
  cardSub,
  cardTitle,
  LearnPage,
  NoteBar,
  Section,
  tag,
} from '@/components/learn/learn-page';
import { Hotlines, SafeBar } from '@/components/learn/hotlines';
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
      bar={{ href: '/', title: t.title }}
    >
      <NoteBar title={t.noCertTitle}>{t.noCert}</NoteBar>
      <Section id="texts" title={t.textsTitle} lead={t.textsLead}>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-4">
          {t.topics.map((x) => (
            <li key={x} className="flex">
              <Link href="/search" className={`${card} w-full`}>
                <span className={tag}>{t.search}</span>
                <span className={cardTitle}>{x}</span>
                <span className={cardSub}>{learn.blank}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
      <Link href="/ai" className={`${card}`}>
        <span className={cardTitle}>{t.askTitle}</span>
        <span className={cardSub}>{t.ask}</span>
      </Link>
      <SafeBar />
      <Hotlines compact />
    </LearnPage>
  );
}
