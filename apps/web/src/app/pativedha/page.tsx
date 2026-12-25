import { boardEnabled, liveEnabled } from '@matchima/shared';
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
import { CancelledForMe, OpenedForMe } from '@/components/live/opened';
import { board } from '@/i18n/th-board';
import { learn } from '@/i18n/th-learn';
import { live } from '@/i18n/th-live';
import { BOARD_HOME } from '@/lib/board/text';
import { noticesForMe } from '@/lib/live/api';
import { LIVE_HOME } from '@/lib/live/text';

const t = learn.pativedha;
export const metadata: Metadata = { title: t.title };
/** BOARD_ENABLED and LIVE_ENABLED are read when the page is asked for, not when it is built. */
export const dynamic = 'force-dynamic';

/** Way into ลานสนทนา or ห้องสนทนาสด; not drawn while its switch is off. */
function WayIn({
  id,
  href,
  text,
}: {
  id: 'board' | 'live';
  href: string;
  text: { title: string; body: string; cta: string };
}) {
  return (
    <section
      aria-labelledby={id}
      data-testid={`${id}-card`}
      className="flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-[24px_28px] md:flex-row md:items-center md:justify-between md:gap-6"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={id} className="text-[21px] md:text-[24px]">
          {text.title}
        </h2>
        <p className="text-[14px] text-ink-muted md:text-[15px]">{text.body}</p>
      </div>
      <Link href={href} className={`${pillPrimary} flex-none self-start md:self-auto`}>
        {text.cta}
      </Link>
    </section>
  );
}

/** /pativedha (PativedhaHome · Pad · M): text topics blank; no scores, no attainment checks. */
export default async function Pativedha() {
  const notices = await noticesForMe();
  return (
    <LearnPage
      here="/pativedha"
      crumbs={[[t.eyebrow]]}
      eyebrow={`${t.eyebrow} · ${t.title}`}
      title={t.title}
      lead={t.lead}
      bar={{ href: '/', title: t.title }}
    >
      <OpenedForMe rooms={notices.opened} />
      <CancelledForMe rooms={notices.cancelled} />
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
      {boardEnabled() && <WayIn id="board" href={BOARD_HOME} text={board.home} />}
      {liveEnabled() && <WayIn id="live" href={LIVE_HOME} text={live.home} />}
      <SafeBar soft />
      <Hotlines compact />
    </LearnPage>
  );
}
