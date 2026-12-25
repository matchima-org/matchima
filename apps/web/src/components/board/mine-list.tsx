import { type BoardMineItem, type BoardNoticeView, boardNoticeText } from '@matchima/shared';
import Link from 'next/link';
import { board as t } from '@/i18n/th-board';
import { mineHref, newThreadHref, threadHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { When } from './author';
import { DeleteButton } from './delete-button';
import { RoomChip, StatusBox, StatusChip } from './status';
import * as s from './styles';

/** One of the member's own threads or replies, or a thread they saved (MC-Board-Mine). */
export function MineItem({ p, saved = false }: { p: BoardMineItem; saved?: boolean }) {
  const reply = p.kind === 'REPLY';
  const open = `${threadHref(p.threadId)}${reply && p.status === 'PUBLISHED' ? `#r-${p.id}` : ''}`;
  const fix = !saved && (p.status === 'DRAFT' || p.status === 'CHANGES_REQUESTED');
  return (
    <li>
      <article className={s.card} data-testid="mine" data-status={p.status}>
        <div className="flex items-start justify-between gap-[10px]">
          <span className={s.row}>
            {!saved && <StatusChip p={p} />}
            <RoomChip room={p.room} />
          </span>
          <When at={p.at} className={cn(s.meta, 'flex-none pt-1')} />
        </div>
        <h2 className="break-words font-sans text-[18px] font-bold leading-[1.45] md:text-[19px]">
          {p.title || (reply && !p.open ? t.mine.threadOff : p.excerpt) || t.mine.status.DRAFT}
        </h2>
        {reply && (
          <p className="line-clamp-2 break-words text-[14px] text-ink-muted md:text-[15px]">
            {p.excerpt}
          </p>
        )}
        {!saved && <StatusBox p={p} />}
        <div className={s.row}>
          {p.open && (
            <Link href={open} prefetch={false} className={s.btnGhostSm}>
              {t.mine.open}
            </Link>
          )}
          {fix && (!reply || p.open) && (
            <Link
              href={
                reply ? `${threadHref(p.threadId)}?edit=${p.id}#reply` : newThreadHref({ id: p.id })
              }
              prefetch={false}
              className={s.btnGhostSm}
            >
              {t.mine.fix}
            </Link>
          )}
          {saved ? (
            <DeleteButton
              path={`/board/posts/${p.id}/save`}
              label={t.mine.unsave}
              ask={null}
              what={p.title}
              className="ml-auto"
            />
          ) : (
            <DeleteButton
              path={`/board/posts/${p.id}`}
              label={t.mine.delete[p.kind]}
              ask={t.mine.deleteAsk[p.kind]}
              what={p.title || p.excerpt}
              className="ml-auto"
            />
          )}
        </div>
      </article>
    </li>
  );
}

/** One notice (MC-Board-Notif). It opens the thread, or the list that says what to do about it. */
export function Notice({ n }: { n: BoardNoticeView }) {
  const decided = n.kind === 'CHANGES_REQUESTED' || n.kind === 'HIDDEN';
  const href = decided
    ? mineHref(n.postKind === 'THREAD' ? 'threads' : 'replies')
    : n.threadId && threadHref(n.threadId);
  const text = boardNoticeText(n.kind, n.postKind, n.temporary);
  const detail = n.detail && (n.kind === 'REPLY' ? t.mine.replied(n.detail) : n.detail);
  return (
    <li
      data-testid="notice"
      data-read={n.read}
      className={cn(
        s.card,
        'relative flex-row items-center gap-[14px] focus-within:border-kasaya-deep hover:border-kasaya-deep',
      )}
    >
      <span className="flex w-[10px] flex-none">
        {!n.read && (
          <span
            role="img"
            aria-label={t.mine.unread}
            className="h-[10px] w-[10px] rounded-full bg-kasaya-deep"
          />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <b className="text-[14px] md:text-[15px]">
          {href ? (
            <Link
              href={href}
              prefetch={false}
              className="text-ink no-underline after:absolute after:inset-0 after:rounded-[18px] after:content-[''] hover:text-ink"
            >
              {text}
            </Link>
          ) : (
            text
          )}
        </b>
        <span className={cn(s.meta, 'break-words')}>
          {n.title || t.mine.threadOff}
          {detail && ` · ${detail}`}
        </span>
      </span>
      {/* One line on the boards; real dates are longer than [เวลา], so a phone stacks them. */}
      <span className="flex flex-none flex-col items-end gap-1 md:flex-row md:items-center md:gap-[14px]">
        {n.kind === 'CHANGES_REQUESTED' && <span className={s.chipWarn}>{t.mine.needFix}</span>}
        {n.kind === 'HIDDEN' && <span className={s.chipWarn}>{t.mine.hidden}</span>}
        <When at={n.at} className={s.meta} />
      </span>
    </li>
  );
}
