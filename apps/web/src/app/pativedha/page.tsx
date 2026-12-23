import { boardEnabled } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  cardWide,
  cardSub,
  cardTitle,
  LearnPage,
  NoteBar,
  pillPrimary,
  Section,
  tag,
} from '@/components/learn/learn-page';
import { Hotlines, SafeBar } from '@/components/learn/hotlines';
import { board } from '@/i18n/th-board';
import { learn } from '@/i18n/th-learn';
import { BOARD_HOME } from '@/lib/board/text';

const t = learn.pativedha;
export const metadata: Metadata = { title: t.title };
/** BOARD_ENABLED is read when the page is asked for, not when it is built. */
export const dynamic = 'force-dynamic';

/** Way into ลานสนทนา; not drawn while the switch is off. */
function BoardCard() {
  return (
    <section
      aria-labelledby="board"
      data-testid="board-card"
      className="flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-[24px_28px] md:flex-row md:items-center md:justify-between md:gap-6"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id="board" className="text-[21px] md:text-[24px]">
          {board.home.title}
        </h2>
        <p className="text-[14px] text-ink-muted md:text-[15px]">{board.home.body}</p>
      </div>
      <Link href={BOARD_HOME} className={`${pillPrimary} flex-none self-start md:self-auto`}>
        {board.home.cta}
      </Link>
    </section>
  );
}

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
              <Link href="/search" className={`${cardWide} w-full`}>
                <span className={tag}>{t.search}</span>
                <span className={cardTitle}>{x}</span>
                <span className={cardSub}>{learn.blank}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
      <Link href="/ai" className={cardWide}>
        <span className={cardTitle}>{t.askTitle}</span>
        <span className={cardSub}>{t.ask}</span>
      </Link>
      {boardEnabled() && <BoardCard />}
      <SafeBar soft />
      <Hotlines compact />
    </LearnPage>
  );
}
