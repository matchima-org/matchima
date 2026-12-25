import { Inject, Injectable } from '@nestjs/common';
import type { BoardPost, Prisma } from '@prisma/client';
import type { BoardDecisionKind } from '@matchima/shared';
import { AuditService } from '../../common/audit.service';
import type { Tx } from '../../common/prisma.service';
import type { Actor } from '../../domain/actor';
import { boardSeen, boardTransition, type BoardEvent } from '../../domain/board-state-machine';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { BoardNoticesService } from './board-notices.service';

const DECISIONS = new Set<BoardEvent>(['APPROVE', 'REQUEST_CHANGES', 'HIDE']);

/**
 * The only code that writes BoardPost.status. The status, the reports it answers, the decision row, the AuditLog row
 * and the notices are written in the caller's transaction, with the thread and the post locked.
 */
@Injectable()
export class BoardLifecycleService {
  constructor(
    private readonly audit: AuditService,
    private readonly notices: BoardNoticesService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Always thread first, then reply, so two transactions never wait for each other. */
  async lock(tx: Tx, id: string) {
    const ref = await tx.boardPost.findUnique({ where: { id }, select: { threadId: true } });
    if (!ref) throw new DomainError('NOT_FOUND', 'ไม่พบกระทู้หรือคำตอบนี้');
    for (const row of [ref.threadId, id])
      if (row) await tx.$queryRaw`SELECT id FROM "BoardPost" WHERE id = ${row} FOR UPDATE`;
    return tx.boardPost.findUniqueOrThrow({
      where: { id },
      include: {
        thread: { select: { id: true, status: true, authorId: true } },
        media: { where: { deletedAt: null }, select: { id: true } },
        reports: { where: { closedAt: null }, select: { reason: true, createdAt: true } },
        decisions: { orderBy: { createdAt: 'desc' }, take: 1, select: { decision: true } },
      },
    });
  }

  async apply(
    tx: Tx,
    id: string,
    event: BoardEvent,
    actor: Actor,
    opts: { note?: string; version?: number; seen?: string } = {},
  ): Promise<BoardPost> {
    const now = this.clock.now();
    const p = await this.lock(tx, id);
    const reported = p.reports.length > 0;
    const r = boardTransition(
      {
        id: p.id,
        status: p.status,
        authorId: p.authorId,
        hasMedia: p.media.length > 0,
        reported,
        approved: !!p.approvedAt,
        sentBack: p.decisions[0]?.decision === 'REQUEST_CHANGES',
      },
      event,
      actor,
    );
    if (opts.version !== undefined && opts.version !== p.version)
      throw new DomainError('CONFLICT', 'เนื้อหาเปลี่ยนไปแล้ว กรุณาโหลดใหม่แล้วตรวจอีกครั้ง');
    if (opts.seen !== undefined && opts.seen !== boardSeen(p))
      throw new DomainError('CONFLICT', 'รายการนี้เปลี่ยนไปหลังจากที่เปิดดู กรุณาโหลดใหม่แล้วตรวจอีกครั้ง');

    const data: Prisma.BoardPostUpdateInput = { status: r.to };
    if (event === 'SUBMIT') Object.assign(data, { submittedAt: now, approvedAt: null });
    if (event === 'APPROVE') data.approvedAt = now;
    if (event === 'REQUEST_CHANGES' || event === 'HIDE') data.approvedAt = null;
    if (event === 'DELETE') data.deletedAt = now;
    const firstTime = r.to === 'PUBLISHED' && !p.publishedAt;
    // The first day in public is kept: a post that was corrected does not jump to the top of the list again.
    if (firstTime) Object.assign(data, { publishedAt: now, lastActivityAt: now });
    else if (r.to === 'PENDING_REVIEW' && !p.lastActivityAt) data.lastActivityAt = now;
    const after = await tx.boardPost.update({ where: { id }, data });

    if (r.closesReports && reported)
      await tx.boardReport.updateMany({
        where: { postId: id, closedAt: null },
        data: { closedAt: now },
      });
    const temporary = event === 'HIDE' && reported && !r.closesReports;
    // Codes only: the words of members and moderators stay in their own tables.
    await this.audit.record(tx, {
      actor,
      action: `board.${event.toLowerCase()}`,
      entityType: 'BoardPost',
      entityId: id,
      before: { status: r.from },
      after: { status: r.to },
      meta: {
        kind: p.kind,
        ...(p.room && { room: p.room }),
        ...(reported && { reports: [...new Set(p.reports.map((x) => x.reason))] }),
        ...(temporary && { temporary }),
      },
    });
    if (DECISIONS.has(event) && actor.kind === 'MODERATOR') {
      const d = await tx.boardDecision.create({
        data: {
          postId: id,
          moderatorId: actor.userId,
          decision: event as BoardDecisionKind,
          note: opts.note || null,
          temporary,
          version: p.version,
          fromStatus: r.from,
          toStatus: r.to,
        },
      });
      await this.notices.decided(tx, after, d);
    }
    if (p.thread && (r.from === 'PUBLISHED' || r.to === 'PUBLISHED')) {
      await this.touchThread(tx, p.thread.id);
      if (r.to === 'PUBLISHED' && p.thread.status === 'PUBLISHED')
        await this.notices.replied(tx, p.thread, after);
    }
    return after;
  }

  /** The thread moves by the time of its latest public reply; hiding or deleting that reply moves it back. */
  private async touchThread(tx: Tx, threadId: string) {
    const [thread, last] = await Promise.all([
      tx.boardPost.findUniqueOrThrow({ where: { id: threadId }, select: { publishedAt: true } }),
      tx.boardPost.findFirst({
        where: { threadId, status: 'PUBLISHED' },
        orderBy: { publishedAt: 'desc' },
        select: { publishedAt: true },
      }),
    ]);
    if (!thread.publishedAt) return;
    const at = last?.publishedAt && last.publishedAt > thread.publishedAt ? last : thread;
    await tx.boardPost.update({
      where: { id: threadId },
      data: { lastActivityAt: at.publishedAt },
    });
  }
}
