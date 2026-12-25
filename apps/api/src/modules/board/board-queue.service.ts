import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  BOARD_QUEUE_TABS,
  type BoardDecisionInput,
  type BoardQueueDetail,
  type BoardQueueQuery,
  type BoardQueueRow,
  type BoardQueueTab,
  type BoardQueueView,
} from '@matchima/shared';
import { PrismaService } from '../../common/prisma.service';
import { BOARD, type BoardConfig } from '../../config/board';
import type { Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { boardSeen } from '../../domain/board-state-machine';
import { DomainError } from '../../domain/errors';
import { assertBoardModerator } from '../../domain/permissions';
import { BoardLifecycleService } from './board-lifecycle.service';
import { IN_ORDER, LIVE_MEDIA, mediaSummary, mediaView, tagView } from './board-views';

const ROWS_PER_PAGE = 20;

const ROW = {
  author: { select: { displayName: true } },
  thread: { select: { title: true, room: true } },
  media: LIVE_MEDIA,
  reports: { where: { closedAt: null }, orderBy: { createdAt: 'asc' } },
  decisions: { orderBy: { createdAt: 'desc' }, take: 1 },
} satisfies Prisma.BoardPostInclude;
type Row = Prisma.BoardPostGetPayload<{ include: typeof ROW }>;

const OPEN_REPORT = { some: { closedAt: null } };

/** คิวตรวจ (MC-Admin-Board). Who reported a post is not in any answer; a moderator sees the reasons only. */
@Injectable()
export class BoardQueueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lifecycle: BoardLifecycleService,
    @Inject(BOARD) private readonly board: BoardConfig,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private where(tab: BoardQueueTab): Prisma.BoardPostWhereInput {
    const inThread = {
      OR: [{ threadId: null }, { thread: { status: { not: 'DELETED' as const } } }],
    };
    switch (tab) {
      case 'review':
        return { status: 'PENDING_REVIEW', ...inThread };
      case 'reported':
        return { status: { in: ['PUBLISHED', 'HIDDEN'] }, reports: OPEN_REPORT, ...inThread };
      case 'reader':
        return { ...this.waitingForReader(), reports: { none: { closedAt: null } } };
      case 'hidden':
        return { status: 'HIDDEN', reports: { none: { closedAt: null } }, ...inThread };
      case 'approved':
        return { status: 'PUBLISHED', approvedAt: { not: null }, ...inThread };
    }
  }

  /** The other half of BoardService.reader(): public, tagged, and not in the reading room yet. */
  private waitingForReader(): Prisma.BoardPostWhereInput {
    const delay = this.board.readerDelayHours;
    return {
      kind: 'THREAD',
      status: 'PUBLISHED',
      tags: { some: {} },
      approvedAt: null,
      ...(delay !== null && {
        OR: [
          { reportedAt: { not: null } },
          { publishedAt: { gt: new Date(this.clock.now().getTime() - delay * 3600_000) } },
        ],
      }),
    };
  }

  async list(actor: Actor, q: BoardQueueQuery): Promise<BoardQueueView> {
    assertBoardModerator(actor);
    const order: Record<BoardQueueTab, Prisma.BoardPostOrderByWithRelationInput> = {
      review: { submittedAt: 'asc' },
      reported: { reportedAt: 'asc' },
      reader: { publishedAt: 'asc' },
      hidden: { updatedAt: 'desc' },
      approved: { approvedAt: 'desc' },
    };
    const [rows, ...totals] = await Promise.all([
      this.prisma.boardPost.findMany({
        where: this.where(q.tab),
        include: ROW,
        orderBy: [order[q.tab], { id: 'asc' }],
        skip: (q.page - 1) * ROWS_PER_PAGE,
        take: ROWS_PER_PAGE,
      }),
      ...BOARD_QUEUE_TABS.map((t) => this.prisma.boardPost.count({ where: this.where(t) })),
    ]);
    const counts = Object.fromEntries(
      BOARD_QUEUE_TABS.map((t, i) => [t, totals[i]!]),
    ) as BoardQueueView['counts'];
    return {
      items: rows.map((p) => row(p, q.tab)),
      total: counts[q.tab],
      page: q.page,
      pageSize: ROWS_PER_PAGE,
      counts,
    };
  }

  /** What stands in front of the team, or stood there: never a draft, never a deleted post. */
  async detail(actor: Actor, id: string): Promise<BoardQueueDetail> {
    assertBoardModerator(actor);
    const p = await this.prisma.boardPost.findUnique({
      where: { id },
      include: { ...ROW, tags: IN_ORDER },
    });
    if (!p || !['PENDING_REVIEW', 'PUBLISHED', 'HIDDEN'].includes(p.status))
      throw new DomainError('NOT_FOUND', 'รายการนี้ไม่อยู่ในคิวแล้ว');
    return {
      ...row(p, null),
      threadId: p.threadId ?? p.id,
      version: p.version,
      seen: boardSeen(p),
      room: p.room ?? p.thread?.room ?? null,
      body: p.body,
      tags: p.tags.map(tagView),
      files: p.media.map(mediaView),
      details: p.reports.map((r) => ({
        reason: r.reason,
        detail: r.detail,
        at: r.createdAt.toISOString(),
      })),
      canDecide: p.authorId !== actor.userId,
    };
  }

  async decide(actor: Actor, id: string, v: BoardDecisionInput) {
    assertBoardModerator(actor);
    const p = await this.prisma.$transaction((tx) =>
      this.lifecycle.apply(tx, id, v.decision, actor, {
        note: v.note,
        version: v.version,
        seen: v.seen,
      }),
    );
    return { id, status: p.status };
  }
}

function row(p: Row, tab: BoardQueueTab | null): BoardQueueRow {
  const reported = p.reports.length > 0;
  const last = p.decisions[0];
  const at =
    p.status === 'PENDING_REVIEW'
      ? p.submittedAt
      : tab === 'approved'
        ? p.approvedAt
        : reported
          ? p.reports[0]!.createdAt
          : p.status === 'HIDDEN'
            ? last?.createdAt
            : (p.approvedAt ?? p.publishedAt);
  return {
    id: p.id,
    kind: p.kind,
    title: p.title ?? p.thread?.title ?? '',
    media: mediaSummary(p.media),
    cause:
      p.status === 'PENDING_REVIEW'
        ? last?.decision === 'REQUEST_CHANGES'
          ? 'RESENT'
          : 'MEDIA'
        : reported
          ? 'REPORTED'
          : tab === 'reader'
            ? 'READER'
            : 'NONE',
    reasons: [...new Set(p.reports.map((r) => r.reason))],
    author: p.author.displayName,
    at: (at ?? p.createdAt).toISOString(),
    state:
      p.status === 'HIDDEN'
        ? reported
          ? 'TEMP_HIDDEN'
          : 'HIDDEN'
        : p.status === 'PENDING_REVIEW' || reported
          ? 'WAITING'
          : p.approvedAt
            ? 'APPROVED'
            : 'PUBLISHED',
  };
}
