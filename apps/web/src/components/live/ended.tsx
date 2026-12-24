import { boardEnabled, type LiveRoomCard } from '@matchima/shared';
import Link from 'next/link';
import { NoClaimNote } from '@/components/board/frame';
import { Crumbs } from '@/components/board/crumbs';
import * as s from '@/components/board/styles';
import { TagRows } from '@/components/board/tag-rows';
import { live as t } from '@/i18n/th-live';
import { newThreadHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { dayAndTime, LIVE_HOME } from '@/lib/live/text';

/**
 * A room that is over (MC-Live-Ended-M): nothing to play, because nothing was recorded. The talk can go on as a thread
 * while ลานสนทนา is open, with the first text of the room already tagged.
 */
export function EndedRoom({ room, help }: { room: LiveRoomCard; help: React.ReactNode }) {
  const at = room.openedAt ?? room.startsAt;
  const tag = room.tags[0];
  return (
    <>
      <Crumbs items={[[t.title, LIVE_HOME], [room.title]]} />
      <div className={s.grid2}>
        <section aria-labelledby="room" className={cn(s.card, 'gap-3')} data-testid="ended">
          <div className={s.row}>
            <span className={s.chip}>{t.chip.ended}</span>
            <span className={s.chip}>
              <time dateTime={at}>{dayAndTime(at)}</time>
            </span>
          </div>
          <h1 id="room" className="break-words text-[26px] md:text-[30px]">
            {room.title}
          </h1>
          <p className="text-[14px] text-ink-muted md:text-[15px]">
            {room.openedAt ? t.ended.body : t.ended.unopened}
          </p>
          <TagRows tags={room.tags} lead={t.ended.sutta} />
          <div className={s.row}>
            {boardEnabled() && (
              <Link
                href={newThreadHref(tag && { ref: tag.path, n: tag.n, ed: tag.edition })}
                prefetch={false}
                className={s.btn}
              >
                {t.ended.continue}
              </Link>
            )}
            <Link href={LIVE_HOME} prefetch={false} className={s.btnGhost}>
              {t.ended.others}
            </Link>
          </div>
        </section>
        <aside className={s.col}>
          {help}
          <NoClaimNote />
        </aside>
      </div>
    </>
  );
}
