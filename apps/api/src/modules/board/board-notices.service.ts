import { Injectable } from '@nestjs/common';
import type { BoardDecision, BoardPost } from '@prisma/client';
import type { BoardNoticeKind, BoardPostKind } from '@matchima/shared';
import type { Tx } from '../../common/prisma.service';
import { OutboxService } from '../notifications/outbox.service';

const DECIDED = {
  APPROVE: 'APPROVED',
  REQUEST_CHANGES: 'CHANGES_REQUESTED',
  HIDE: 'HIDDEN',
} as const satisfies Record<BoardDecision['decision'], BoardNoticeKind>;

/**
 * Notices of ลานสนทนา (owner decision 11). The result of every check is always written for /me/board. LINE goes
 * through the existing outbox, only for a member who turned it on, and carries a fixed sentence and a link.
 */
@Injectable()
export class BoardNoticesService {
  constructor(private readonly outbox: OutboxService) {}

  /** Every decision of a moderator tells the poster (owner decision 3). */
  async decided(tx: Tx, post: BoardPost, d: BoardDecision) {
    const kind = DECIDED[d.decision];
    const n = await tx.boardNotice.create({
      data: { userId: post.authorId, kind, postId: post.id, decisionId: d.id },
    });
    await this.line(tx, n.id, post.authorId, kind, post.kind, d.temporary);
  }

  /** A reply became public: tell the author of the thread, once, unless they answered themselves. */
  async replied(tx: Tx, thread: Pick<BoardPost, 'id' | 'authorId'>, reply: BoardPost) {
    if (thread.authorId === reply.authorId) return;
    if (await tx.boardNotice.count({ where: { kind: 'REPLY', replyId: reply.id } })) return;
    const n = await tx.boardNotice.create({
      data: { userId: thread.authorId, kind: 'REPLY', postId: thread.id, replyId: reply.id },
    });
    await this.line(tx, n.id, thread.authorId, 'REPLY', 'THREAD', false);
  }

  /**
   * Once per post, however many members press the button: no number and no name. Never sent to LINE. Two members who
   * press at the same moment both find no notice yet, so the database decides (board_one_anumodana_notice) and the
   * second one simply adds nothing.
   */
  async anumodana(tx: Tx, post: Pick<BoardPost, 'id' | 'authorId'>) {
    await tx.boardNotice.createMany({
      data: [{ userId: post.authorId, kind: 'ANUMODANA', postId: post.id }],
      skipDuplicates: true,
    });
  }

  private async line(
    tx: Tx,
    noticeId: string,
    userId: string,
    kind: Exclude<BoardNoticeKind, 'ANUMODANA'>,
    post: BoardPostKind,
    temporary: boolean,
  ) {
    const s = await tx.userSettings.findUnique({
      where: { userId },
      select: { notifyBoard: true },
    });
    if (!s?.notifyBoard) return;
    await this.outbox.enqueue(tx, [
      {
        userId,
        key: `board:${noticeId}`,
        payload: { template: 'board.notice', kind, post, temporary },
      },
    ]);
  }
}
