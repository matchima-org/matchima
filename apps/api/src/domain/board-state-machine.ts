import type { BoardPostStatus } from '@matchima/shared';
import type { Actor } from './actor';
import { DomainError } from './errors';

/**
 * The only place the status of a thread or reply of ลานสนทนา may change. Pure: no I/O.
 *
 *   DRAFT ─SUBMIT→ PUBLISHED                     text only: shown at once (owner decision 2)
 *   DRAFT ─SUBMIT→ PENDING_REVIEW                picture, sound or video link: a moderator looks first
 *   CHANGES_REQUESTED ─SUBMIT→ PENDING_REVIEW    sent again after a moderator asked for changes: looked at again
 *   PENDING_REVIEW ─CLEAR_MEDIA→ PUBLISHED       the author removed all media: text only again
 *   PENDING_REVIEW | PUBLISHED | HIDDEN ─APPROVE→ PUBLISHED
 *   PENDING_REVIEW | PUBLISHED | HIDDEN ─REQUEST_CHANGES→ CHANGES_REQUESTED
 *   PENDING_REVIEW | PUBLISHED ─HIDE→ HIDDEN     with an open report this is temporary: the report stays open
 *   HIDDEN ─HIDE→ HIDDEN                         only while a report is open: closes it, hidden for good
 *   anything ─DELETE→ DELETED                    by its author at any time (owner decision 12)
 *
 * Nothing here looks at how many people reported a post: only a moderator hides (owner decision 13).
 */
export type BoardEvent =
  'SUBMIT' | 'CLEAR_MEDIA' | 'APPROVE' | 'REQUEST_CHANGES' | 'HIDE' | 'DELETE';

export interface BoardSnapshot {
  id: string;
  status: BoardPostStatus;
  authorId: string;
  /** Pictures, sound or a video link still attached. */
  hasMedia: boolean;
  /** At least one report is still open. */
  reported: boolean;
  /** A moderator approved the present content. */
  approved: boolean;
  /** A moderator's last decision asked for changes: what comes back is looked at again, media or not. */
  sentBack: boolean;
}

export interface BoardTransition {
  event: BoardEvent;
  from: BoardPostStatus;
  to: BoardPostStatus;
  /** The open reports are answered by this event. */
  closesReports: boolean;
}

const FROM: Record<BoardEvent, readonly BoardPostStatus[]> = {
  SUBMIT: ['DRAFT', 'CHANGES_REQUESTED'],
  CLEAR_MEDIA: ['PENDING_REVIEW'],
  APPROVE: ['PENDING_REVIEW', 'PUBLISHED', 'HIDDEN'],
  REQUEST_CHANGES: ['PENDING_REVIEW', 'PUBLISHED', 'HIDDEN'],
  HIDE: ['PENDING_REVIEW', 'PUBLISHED', 'HIDDEN'],
  DELETE: ['DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'CHANGES_REQUESTED', 'HIDDEN'],
};

const forbidden = (msg: string): never => {
  throw new DomainError('FORBIDDEN', msg);
};

/** Validates the event for this post and actor and returns the resulting status. Throws DomainError otherwise. */
export function boardTransition(
  post: BoardSnapshot,
  event: BoardEvent,
  actor: Actor,
): BoardTransition {
  const invalid = (msg = 'รายการนี้เปลี่ยนสถานะไปแล้ว กรุณาโหลดใหม่'): never => {
    throw new DomainError('INVALID_TRANSITION', msg, {
      postId: post.id,
      status: post.status,
      event,
    });
  };
  const isAuthor = actor.kind === 'USER' && actor.userId === post.authorId;

  switch (event) {
    case 'SUBMIT':
    case 'CLEAR_MEDIA':
      if (!isAuthor) forbidden('เฉพาะผู้โพสต์');
      break;
    case 'DELETE':
      // SYSTEM: the account is being anonymised (MO-2-1)
      if (!isAuthor && actor.kind !== 'SYSTEM') forbidden('เฉพาะผู้โพสต์');
      break;
    case 'APPROVE':
    case 'REQUEST_CHANGES':
    case 'HIDE':
      if (actor.kind !== 'MODERATOR') forbidden('เฉพาะผู้ตรวจลานสนทนา');
      if ((actor as { userId: string }).userId === post.authorId)
        forbidden('ตัดสินโพสต์ของตนเองไม่ได้ ให้ผู้ตรวจคนอื่นตรวจ');
      break;
  }

  if (!FROM[event].includes(post.status)) return invalid();
  const go = (to: BoardPostStatus, closesReports = false): BoardTransition => ({
    event,
    from: post.status,
    to,
    closesReports,
  });

  switch (event) {
    case 'SUBMIT':
      return go(
        post.hasMedia || post.sentBack || post.status === 'CHANGES_REQUESTED'
          ? 'PENDING_REVIEW'
          : 'PUBLISHED',
      );
    case 'CLEAR_MEDIA':
      if (post.hasMedia || post.sentBack) return invalid('ยังต้องรอทีมงานตรวจ');
      return go('PUBLISHED');
    case 'APPROVE':
      if (post.status === 'PUBLISHED' && !post.reported && post.approved)
        return invalid('รายการนี้อนุมัติแล้ว');
      return go('PUBLISHED', true);
    case 'REQUEST_CHANGES':
      return go('CHANGES_REQUESTED', true);
    case 'HIDE':
      if (post.status === 'HIDDEN' && !post.reported) return invalid('รายการนี้ซ่อนแล้ว');
      return go('HIDDEN', post.status === 'HIDDEN');
    case 'DELETE':
      return go('DELETED', true);
  }
}

/**
 * What a moderator's decision depends on besides the text itself, as one word: the status, the approval and the open
 * reports. The page of an item carries it and sends it back with the decision. HIDE on a hidden post means "for good",
 * APPROVE answers every open report: decided on a page that is no longer true, either would do something the moderator
 * never saw. So a word that differs refuses the decision.
 */
export function boardSeen(p: {
  status: BoardPostStatus;
  approvedAt: Date | null;
  /** The open reports. */
  reports: { createdAt: Date }[];
}): string {
  const latest = Math.max(0, ...p.reports.map((r) => r.createdAt.getTime()));
  return [p.status, p.approvedAt?.getTime() ?? 0, p.reports.length, latest].join('.');
}

export interface ReaderCandidate {
  status: BoardPostStatus;
  publishedAt: Date | null;
  approvedAt: Date | null;
  reportedAt: Date | null;
}

/**
 * Owner decision 10: a thread shows in the reading room when a moderator approved it, or when it has been public for
 * BOARD_READER_DELAY_HOURS and nobody ever reported it. With no delay set, approval is the only way in.
 */
export function shownInReader(p: ReaderCandidate, now: Date, delayHours: number | null): boolean {
  if (p.status !== 'PUBLISHED' || !p.publishedAt) return false;
  if (p.approvedAt) return true;
  if (delayHours === null || p.reportedAt) return false;
  return p.publishedAt.getTime() + delayHours * 3600_000 <= now.getTime();
}
