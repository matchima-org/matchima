import { boardEnabled, type LiveRoomCard } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { boardTitle, BoardPage, HelpCard, NoClaimNote } from '@/components/board/frame';
import * as s from '@/components/board/styles';
import { HowCard, LiveRulesCard } from '@/components/live/frame';
import { CancelledForMe, OpenedForMe } from '@/components/live/opened';
import { Refresh } from '@/components/live/refresh';
import { RoomCard } from '@/components/live/room-card';
import { live as t } from '@/i18n/th-live';
import { BOARD_HOME } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { liveRooms, noticesOf, requireLive } from '@/lib/live/api';
import { LIVE_HOME } from '@/lib/live/text';
import { currentUser } from '@/lib/me';

// noindex: the names of members who host a room stand here, and what is open changes by the minute (MO-13)
export const metadata: Metadata = { title: t.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

function Rooms({
  title,
  none,
  rooms,
  member,
  className,
}: {
  title: string;
  none: string;
  rooms: LiveRoomCard[];
  member: boolean;
  className?: string;
}) {
  return (
    <section aria-label={title} className={cn(s.col, className)}>
      <h2 className="text-[21px] md:text-[24px]">{title}</h2>
      {rooms.length ? (
        <ul className={s.col}>
          {rooms.map((r) => (
            <RoomCard key={r.id} room={r} member={member} />
          ))}
        </ul>
      ) : (
        <p className={cn(s.card, s.meta)}>{none}</p>
      )}
    </section>
  );
}

/** /pativedha/live (MC-Live · Pad · M): what is open now and what is planned. Open to visitors (owner decision 5). */
export default async function LiveRooms() {
  requireLive();
  const [list, me] = await Promise.all([liveRooms(), currentUser()]);
  const { live, scheduled } = list;
  const notices = noticesOf(list);
  const member = !!me;
  return (
    <BoardPage back="/pativedha" next={LIVE_HOME} crumbs={[[t.section, '/pativedha'], [t.title]]}>
      <Refresh path="/live/rooms" />
      <header className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
        <div className="flex max-w-[640px] flex-col gap-[6px]">
          <h1 className={boardTitle}>{t.title}</h1>
          <p className="text-[17px] text-ink-muted md:text-[19px]">{t.lead}</p>
        </div>
        {boardEnabled() && (
          <Link href={BOARD_HOME} className={s.btnGhost}>
            {t.toBoard}
          </Link>
        )}
      </header>
      <OpenedForMe rooms={notices.opened} />
      <CancelledForMe rooms={notices.cancelled} />
      <NoClaimNote />
      <div className={s.grid2}>
        <div className={s.col}>
          <Rooms title={t.now} none={t.noneNow} rooms={live} member={member} />
          <Rooms
            title={t.schedule}
            none={t.noneScheduled}
            rooms={scheduled}
            member={member}
            className="pt-2"
          />
        </div>
        <aside className={s.col} aria-label={t.rulesTitle}>
          <HowCard />
          <LiveRulesCard />
          <HelpCard />
        </aside>
      </div>
    </BoardPage>
  );
}
