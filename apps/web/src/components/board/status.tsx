import {
  BOARD_ROOM_LABEL,
  BOARD_TEXTS,
  type BoardPostKind,
  type BoardPostStatus,
  type BoardRoom,
} from '@matchima/shared';
import { board as t } from '@/i18n/th-board';
import * as s from './styles';

interface Own {
  kind: BoardPostKind;
  status: BoardPostStatus;
  hasMedia: boolean;
  reviewNote?: string | null;
}

/** What a post of one's own is doing now (MC-Board-Mine). */
export function StatusChip({ p }: { p: Own }) {
  if (p.status === 'PENDING_REVIEW')
    return <span className={s.chipWarn}>{p.hasMedia ? t.waiting : t.waitingText}</span>;
  if (p.status === 'DELETED') return null;
  return (
    <span className={p.status === 'CHANGES_REQUESTED' ? s.chipWarn : s.chip}>
      {t.mine.status[p.status]}
    </span>
  );
}

export const RoomChip = ({ room }: { room: BoardRoom | null }) =>
  room && <span className={s.chip}>{BOARD_ROOM_LABEL[room]}</span>;

/** What happens next, or what the moderator wrote. */
export function StatusBox({ p }: { p: Own }) {
  const text =
    p.status === 'PENDING_REVIEW'
      ? (p.hasMedia ? t.mine.waitingBox : t.mine.resentBox)[p.kind]
      : p.reviewNote && p.status === 'CHANGES_REQUESTED'
        ? t.mine.fromModerator(p.reviewNote)
        : p.reviewNote && p.status === 'HIDDEN'
          ? `${t.mine.fromModerator(p.reviewNote)} · ${BOARD_TEXTS.appeal}`
          : null;
  if (!text) return null;
  return (
    <p className="whitespace-pre-line break-words rounded-[12px] bg-surface-subtle px-4 py-[14px] text-[14px] text-ink-muted">
      {text}
    </p>
  );
}
