import type { LiveRoomCard } from '@matchima/shared';
import Link from 'next/link';
import * as s from '@/components/board/styles';
import { live as t } from '@/i18n/th-live';
import { cardTags, readerHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { LIVE_HOME, liveHref } from '@/lib/live/text';
import { RoomChips, RoomPeople } from './frame';
import { Reminder } from './reminder';

/** One room in the list (MC-Live). The whole card opens the room; what acts by itself lies above that link. */
export function RoomCard({ room, member }: { room: LiveRoomCard; member: boolean }) {
  const tags = cardTags(room);
  const above = 'relative z-[1]';
  return (
    <li>
      <article
        data-testid="room-card"
        className={cn(s.card, 'relative focus-within:border-kasaya-deep hover:border-kasaya-deep')}
      >
        <div className={s.row}>
          <RoomChips room={room} />
        </div>
        <h3 className="break-words font-sans text-[18px] font-bold leading-[1.45] md:text-[19px]">
          <Link
            href={liveHref(room.id)}
            prefetch={false}
            className="text-ink no-underline after:absolute after:inset-0 after:rounded-[18px] after:content-[''] hover:text-ink"
          >
            {room.title}
          </Link>
        </h3>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tags.map((x) => (
              <Link
                key={x.path}
                href={readerHref(x)}
                prefetch={false}
                className={cn(s.suttaTag, above, 'inline-block max-w-full truncate text-[13px]')}
              >
                @{x.title}
              </Link>
            ))}
          </div>
        )}
        <RoomPeople room={room} />
        {room.status === 'LIVE' && room.shut ? (
          // MC-Live: a button that cannot be pressed. It lies above the link of the card, so pressing it does nothing.
          <button
            type="button"
            disabled
            className={cn(s.btnGhostSm, above, 'cursor-not-allowed self-start opacity-55')}
          >
            {t.full}
          </button>
        ) : room.status === 'LIVE' ? (
          // drawn as a button; the link of the card is what opens the room
          <span aria-hidden="true" className={cn(s.btnSm, 'self-start')}>
            {t.enter}
          </span>
        ) : room.canOpen ? (
          <span aria-hidden="true" className={cn(s.btnSm, 'self-start')}>
            {t.room.open}
          </span>
        ) : (
          <div className={cn(above, 'self-start')}>
            <Reminder
              id={room.id}
              title={room.title}
              first={room.reminder}
              member={member}
              next={LIVE_HOME}
            />
          </div>
        )}
      </article>
    </li>
  );
}
