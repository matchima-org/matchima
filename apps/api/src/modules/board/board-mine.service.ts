import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  BOARD_CONSENT_VERSION,
  type BoardMineItem,
  type BoardMineQuery,
  type BoardMineView,
  type BoardNoticeView,
  type Page,
} from '@matchima/shared';
import { AuditService } from '../../common/audit.service';
import { PrismaService } from '../../common/prisma.service';
import type { Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { excerpt, postTime } from './board-views';
import { memberId } from './board.service';

const PER_PAGE = 20;

const ITEM = {
  thread: { select: { title: true, room: true, status: true, authorId: true } },
  media: { where: { deletedAt: null }, select: { id: true } },
  decisions: { orderBy: { createdAt: 'desc' }, take: 1, select: { note: true } },
} satisfies Prisma.BoardPostInclude;
type ItemRow = Prisma.BoardPostGetPayload<{ include: typeof ITEM }>;

/** กระทู้ของฉัน (/me/board): own threads and replies in every state, saved threads and notices. */
@Injectable()
export class BoardMineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async view(actor: Actor, q: BoardMineQuery): Promise<BoardMineView> {
    const userId = memberId(actor);
    const threads = {
      authorId: userId,
      kind: 'THREAD' as const,
      NOT: { status: 'DELETED' as const },
    };
    // A reply under a thread that is gone has nowhere to be shown, so it leaves the list with the thread.
    const replies = {
      authorId: userId,
      kind: 'REPLY' as const,
      NOT: { status: 'DELETED' as const },
      thread: { status: { not: 'DELETED' as const } },
    };
    const saved = { userId, post: { status: 'PUBLISHED' as const } };
    const notices: Prisma.BoardNoticeWhereInput = {
      userId,
      post: { status: { not: 'DELETED' } },
      OR: [{ kind: { not: 'REPLY' } }, { reply: { status: 'PUBLISHED' } }],
    };
    const page = { skip: (q.page - 1) * PER_PAGE, take: PER_PAGE };
    const [user, nThreads, nReplies, nSaved, unread, nNotices] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { lineUserId: true, settings: { select: { notifyBoard: true } } },
      }),
      this.prisma.boardPost.count({ where: threads }),
      this.prisma.boardPost.count({ where: replies }),
      this.prisma.boardSave.count({ where: saved }),
      this.prisma.boardNotice.count({ where: { ...notices, readAt: null } }),
      q.tab === 'notices' ? this.prisma.boardNotice.count({ where: notices }) : 0,
    ]);
    const own = (where: Prisma.BoardPostWhereInput) =>
      this.prisma.boardPost.findMany({
        where,
        include: ITEM,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...page,
      });
    const wrap = <T>(items: T[], total: number): Page<T> => ({
      items,
      total,
      page: q.page,
      pageSize: PER_PAGE,
    });
    let items: BoardMineView['items'] = null;
    if (q.tab === 'threads')
      items = wrap(
        (await own(threads)).map((p) => item(p, userId)),
        nThreads,
      );
    else if (q.tab === 'replies')
      items = wrap(
        (await own(replies)).map((p) => item(p, userId)),
        nReplies,
      );
    else if (q.tab === 'saved') {
      const rows = await this.prisma.boardSave.findMany({
        where: saved,
        include: { post: { include: ITEM } },
        orderBy: { createdAt: 'desc' },
        ...page,
      });
      items = wrap(
        rows.map((r) => item(r.post, userId)),
        nSaved,
      );
    }
    return {
      counts: { threads: nThreads, replies: nReplies, saved: nSaved, notices: unread },
      line: { on: user.settings?.notifyBoard ?? false, linked: !!user.lineUserId },
      items,
      notices:
        q.tab === 'notices' ? wrap(await this.notices(userId, notices, page), nNotices) : null,
    };
  }

  private async notices(
    userId: string,
    where: Prisma.BoardNoticeWhereInput,
    page: { skip: number; take: number },
  ): Promise<BoardNoticeView[]> {
    const rows = await this.prisma.boardNotice.findMany({
      where,
      include: {
        post: { include: { thread: { select: { title: true, status: true, authorId: true } } } },
        reply: { select: { author: { select: { displayName: true } } } },
        decision: { select: { note: true, temporary: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...page,
    });
    return rows.map((n) => ({
      id: n.id,
      kind: n.kind,
      postKind: n.post.kind,
      threadId:
        n.post.kind === 'THREAD'
          ? n.post.id
          : n.post.thread?.status === 'PUBLISHED'
            ? n.post.threadId
            : null,
      title: n.post.title ?? (shown(n.post.thread, userId) ? n.post.thread?.title : null) ?? '',
      detail:
        n.kind === 'REPLY' ? (n.reply?.author.displayName ?? null) : (n.decision?.note ?? null),
      temporary: n.decision?.temporary ?? false,
      at: n.createdAt.toISOString(),
      read: !!n.readAt,
    }));
  }

  /** "ทำเครื่องหมายว่าอ่านแล้วทั้งหมด" */
  async readAll(actor: Actor) {
    await this.prisma.boardNotice.updateMany({
      where: { userId: memberId(actor), readAt: null },
      data: { readAt: this.clock.now() },
    });
    return { ok: true };
  }

  /** LINE is opt-in (owner decision 11). The consent text the member saw is recorded with the change. */
  async setLine(actor: Actor, on: boolean) {
    const userId = memberId(actor);
    await this.prisma.$transaction(async (tx) => {
      await tx.userSettings.upsert({
        where: { userId },
        create: { userId, notifyBoard: on },
        update: { notifyBoard: on },
      });
      await this.audit.record(tx, {
        actor,
        action: 'board.line',
        entityType: 'User',
        entityId: userId,
        meta: { on, consentVersion: BOARD_CONSENT_VERSION },
      });
    });
    return { on };
  }
}

/**
 * A thread that is off the site (waiting, sent back or hidden) is shown to its author and to nobody else. That holds for
 * its title too, also towards a member who answered in it while it was public: the title may be what was hidden, or a
 * new one that no moderator has seen.
 */
const shown = (thread: { status: string; authorId: string } | null | undefined, me: string) =>
  !thread || thread.status === 'PUBLISHED' || thread.authorId === me;

function item(p: ItemRow, me: string): BoardMineItem {
  const sentBack = p.status === 'CHANGES_REQUESTED' || p.status === 'HIDDEN';
  const open = shown(p.thread, me);
  return {
    id: p.id,
    kind: p.kind,
    threadId: p.threadId ?? p.id,
    status: p.status,
    room: p.room ?? p.thread?.room ?? null,
    title: p.title ?? (open ? p.thread?.title : null) ?? '',
    excerpt: excerpt(p.body),
    at: postTime(p),
    hasMedia: p.media.length > 0,
    reviewNote: sentBack ? (p.decisions[0]?.note ?? null) : null,
    open,
  };
}
