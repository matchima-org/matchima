import { type LiveCancelledNotice, liveCancelledText, type LiveRoomCard } from '@matchima/shared';
import Link from 'next/link';
import * as s from '@/components/board/styles';
import { live as t } from '@/i18n/th-live';
import { cn } from '@/lib/cn';
import { liveHref } from '@/lib/live/text';

/**
 * The notice on the web that a room the member asked about was cancelled, in the PO's sentence (2026-12-25, MO-13-7).
 * The api stops sending it at the time the room was planned for.
 */
export function CancelledForMe({ rooms }: { rooms: LiveCancelledNotice[] }) {
  if (!rooms.length) return null;
  return (
    <ul data-testid="cancelled" className={cn(s.side, 'bg-ground')}>
      {rooms.map((r) => (
        <li key={r.id} className="break-words">
          {liveCancelledText(r.title, r.startsAt)}
        </li>
      ))}
    </ul>
  );
}

/** The notice on the web that a room the member asked about is open (owner decision 10). */
export function OpenedForMe({ rooms }: { rooms: LiveRoomCard[] }) {
  if (!rooms.length) return null;
  return (
    <section
      aria-label={t.remind.opened}
      data-testid="opened"
      className={cn(s.side, 'border-kasaya bg-ground')}
    >
      <b className={s.sideTitle}>{t.remind.opened}</b>
      <ul className="flex flex-col gap-2">
        {rooms.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span className="min-w-0 break-words">{r.title}</span>
            <Link href={liveHref(r.id)} prefetch={false} className={s.btnSm}>
              {t.enter}
              <span className="sr-only"> {r.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
