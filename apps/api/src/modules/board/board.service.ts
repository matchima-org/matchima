import { Inject, Injectable } from '@nestjs/common';
import type { BoardPost, Prisma } from '@prisma/client';
import {
  BOARD_CONSENT_VERSION,
  BOARD_ROOMS,
  tagsInBody,
  type BoardConfigView,
  type BoardEditView,
  type BoardList,
  type BoardListQuery,
  type BoardMediaInput,
  type BoardReaderView,
  type BoardReplyInput,
  type BoardReplyView,
  type BoardReportInput,
  type BoardRoom,
  type BoardTagInput,
  type BoardThreadInput,
  type BoardThreadView,
  type BoardWriteResult,
} from '@matchima/shared';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { BOARD, type BoardConfig } from '../../config/board';
import { SYSTEM, type Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { BoardLifecycleService } from './board-lifecycle.service';
import { BoardMediaService } from './board-media.service';
import { BoardNoticesService } from './board-notices.service';
import {
  CARD,
  IN_ORDER,
  LIVE_MEDIA,
  mediaView,
  postTime,
  tagView,
  threadCard,
} from './board-views';

export const THREADS_PER_PAGE = 10;
export const REPLIES_PER_PAGE = 50;
const READER_ITEMS = 10;

export const memberId = (a: Actor) => {
  if (a.kind !== 'USER') throw new DomainError('FORBIDDEN', 'เฉพาะสมาชิก');
  return a.userId;
};
const notFound = () => new DomainError('NOT_FOUND', 'ไม่พบกระทู้หรือคำตอบนี้');

/** Reading, writing, anumodana, saving and reporting. Decisions are in board-queue.service.ts. */
@Injectable()
export class BoardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly lifecycle: BoardLifecycleService,
    private readonly media: BoardMediaService,
    private readonly notices: BoardNoticesService,
    @Inject(BOARD) private readonly board: BoardConfig,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  config(): BoardConfigView {
    const { image, audio, videoHosts, readerDelayHours } = this.board;
    return { image, audio, videoHosts, readerDelayHours };
  }

  // ---- reading ---------------------------------------------------------------------------------------------------

  /** Public threads by time. A signed-in member also gets their own threads that still wait for the media check. */
  async list(q: BoardListQuery, viewer: Actor | null): Promise<BoardList> {
    const me = viewer?.kind === 'USER' ? viewer.userId : null;
    const live = { deletedAt: null };
    const threads: Prisma.BoardPostWhereInput = {
      kind: 'THREAD',
      ...(me
        ? { OR: [{ status: 'PUBLISHED' }, { status: 'PENDING_REVIEW', authorId: me }] }
        : { status: 'PUBLISHED' }),
    };
    const where: Prisma.BoardPostWhereInput = {
      ...threads,
      ...(q.room && { room: q.room }),
      ...(q.filter === 'image' && { media: { some: { ...live, kind: 'IMAGE' } } }),
      ...(q.filter === 'audio' && { media: { some: { ...live, kind: 'AUDIO' } } }),
      ...(q.filter === 'video' && { media: { some: { ...live, kind: 'VIDEO_LINK' } } }),
      ...(q.sutta
        ? { tags: { some: { path: q.sutta } } }
        : q.filter === 'sutta' && { tags: { some: {} } }),
    };
    const [rows, total, rooms] = await Promise.all([
      this.prisma.boardPost.findMany({
        where,
        include: CARD,
        orderBy: [
          q.sort === 'new' ? { publishedAt: 'desc' } : { lastActivityAt: 'desc' },
          { id: 'desc' },
        ],
        skip: (q.page - 1) * THREADS_PER_PAGE,
        take: THREADS_PER_PAGE,
      }),
      this.prisma.boardPost.count({ where }),
      this.prisma.boardPost.groupBy({
        by: ['room'],
        where: threads,
        _count: { _all: true },
      }),
    ]);
    const count = (r: BoardRoom) => rooms.find((x) => x.room === r)?._count._all ?? 0;
    return {
      items: rows.map(threadCard),
      total,
      page: q.page,
      pageSize: THREADS_PER_PAGE,
      rooms: Object.fromEntries(BOARD_ROOMS.map((r) => [r, count(r)])) as Record<BoardRoom, number>,
    };
  }

  /** A public thread for everyone; one that is not public (draft, waiting, sent back, hidden) only for its author. */
  async thread(id: string, page: number, viewer: Actor | null): Promise<BoardThreadView> {
    const me = viewer?.kind === 'USER' ? viewer.userId : null;
    const t = await this.prisma.boardPost.findUnique({
      where: { id },
      include: { author: { select: { displayName: true } }, media: LIVE_MEDIA, tags: IN_ORDER },
    });
    if (!t || t.kind !== 'THREAD' || t.status === 'DELETED') throw notFound();
    if (t.status !== 'PUBLISHED' && t.authorId !== me) throw notFound();

    const seen: Prisma.BoardPostWhereInput = {
      threadId: id,
      OR: [
        { status: 'PUBLISHED' },
        // hidden while the team checks a report: its place stays, its content does not
        { status: 'HIDDEN', reports: { some: { closedAt: null } } },
        ...(me ? [{ status: 'PENDING_REVIEW' as const, authorId: me }] : []),
      ],
    };
    const [replies, total, sameRoom] = await Promise.all([
      this.prisma.boardPost.findMany({
        where: seen,
        include: { author: { select: { displayName: true } }, media: LIVE_MEDIA, tags: IN_ORDER },
        orderBy: [{ publishedAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
        skip: (page - 1) * REPLIES_PER_PAGE,
        take: REPLIES_PER_PAGE,
      }),
      this.prisma.boardPost.count({ where: seen }),
      t.room // a draft may not have its room yet
        ? this.prisma.boardPost.findMany({
            where: { kind: 'THREAD', status: 'PUBLISHED', room: t.room, id: { not: id } },
            orderBy: [{ lastActivityAt: 'desc' }, { id: 'desc' }],
            take: 3,
            select: { id: true, title: true },
          })
        : [],
    ]);
    const mine = await this.myMarks(me, [id, ...replies.map((r) => r.id)]);
    const view = (p: (typeof replies)[number]) => ({
      id: p.id,
      status: p.status,
      author: p.author.displayName,
      mine: p.authorId === me,
      at: postTime(p),
      body: p.body,
      media: p.media.map(mediaView),
      tags: p.tags.map(tagView),
      anumodana: mine.anumodana.has(p.id),
      reported: mine.reported.has(p.id),
    });
    return {
      ...view(t),
      room: t.room,
      title: t.title ?? '',
      saved: mine.saved,
      replies: {
        items: replies.map((r): BoardReplyView =>
          r.status === 'HIDDEN'
            ? { id: r.id, author: r.author.displayName, at: postTime(r), hidden: true }
            : { ...view(r), hidden: false },
        ),
        total,
        page,
        pageSize: REPLIES_PER_PAGE,
      },
      sameRoom: sameRoom.map((x) => ({ id: x.id, title: x.title ?? '' })),
    };
  }

  private async myMarks(me: string | null, ids: string[]) {
    if (!me) return { anumodana: new Set<string>(), reported: new Set<string>(), saved: false };
    const where = { userId: me, postId: { in: ids } };
    const [a, r, s] = await Promise.all([
      this.prisma.boardAnumodana.findMany({ where, select: { postId: true } }),
      this.prisma.boardReport.findMany({
        where: { reporterId: me, postId: { in: ids }, closedAt: null },
        select: { postId: true },
      }),
      this.prisma.boardSave.count({ where: { userId: me, postId: ids[0] } }),
    ]);
    return {
      anumodana: new Set(a.map((x) => x.postId)),
      reported: new Set(r.map((x) => x.postId)),
      saved: s > 0,
    };
  }

  /**
   * "กระทู้ที่อ้างข้อนี้" in the reading room (owner decision 10). Same rule as shownInReader() in the domain, which
   * a test holds this query to. Only a thread's own tags count, not those of its replies.
   */
  async reader(path: string): Promise<BoardReaderView> {
    const delay = this.board.readerDelayHours;
    const where: Prisma.BoardPostWhereInput = {
      kind: 'THREAD',
      status: 'PUBLISHED',
      tags: { some: { path } },
      OR: [
        { approvedAt: { not: null } },
        ...(delay === null
          ? []
          : [
              {
                reportedAt: null,
                publishedAt: { lte: new Date(this.clock.now().getTime() - delay * 3600_000) },
              },
            ]),
      ],
    };
    const [rows, total] = await Promise.all([
      this.prisma.boardPost.findMany({
        where,
        include: CARD,
        orderBy: [{ lastActivityAt: 'desc' }, { id: 'desc' }],
        take: READER_ITEMS,
      }),
      this.prisma.boardPost.count({ where }),
    ]);
    return { total, items: rows.map(threadCard), readerDelayHours: delay };
  }

  // ---- writing ---------------------------------------------------------------------------------------------------

  private async ownEditable(tx: Tx, id: string, kind: BoardPost['kind'], userId: string) {
    const p = await this.lifecycle.lock(tx, id);
    if (p.authorId !== userId || p.kind !== kind || p.status === 'DELETED') throw notFound();
    if (p.status !== 'DRAFT' && p.status !== 'CHANGES_REQUESTED')
      throw new DomainError('INVALID_TRANSITION', 'แก้ได้เฉพาะร่าง หรือรายการที่ผู้ตรวจขอให้แก้');
    return p;
  }

  /** Tags are what stands in the text: one whose label was removed from the text is not kept. */
  private async content(
    tx: Tx,
    postId: string,
    ownerId: string,
    v: { body: string; tags: BoardTagInput[]; media: BoardMediaInput[] },
  ) {
    await tx.boardSuttaTag.deleteMany({ where: { postId } });
    const tags = tagsInBody(v.body, v.tags).map((t, position) => ({ ...t, postId, position }));
    if (tags.length) await tx.boardSuttaTag.createMany({ data: tags });
    await this.media.attach(tx, postId, ownerId, v.media);
  }

  private consent(media: unknown[]) {
    const now = this.clock.now();
    return {
      consentVersion: BOARD_CONSENT_VERSION,
      rulesAcceptedAt: now,
      mediaConsentAt: media.length ? now : null,
    };
  }

  /** New thread, own draft, or own thread a moderator sent back. `submit: false` only saves. */
  async saveThread(
    actor: Actor,
    v: BoardThreadInput,
    id: string | null,
  ): Promise<BoardWriteResult> {
    const userId = memberId(actor);
    return this.prisma.$transaction(async (tx) => {
      const data = {
        room: v.room,
        title: v.title,
        body: v.body,
        ...(v.submit && this.consent(v.media)),
      };
      let postId = id;
      if (postId) {
        const p = await this.ownEditable(tx, postId, 'THREAD', userId);
        // What a moderator sent back keeps its room and title at all times (also a database rule).
        if (p.status === 'CHANGES_REQUESTED' && (!v.room || !v.title))
          throw new DomainError('VALIDATION', 'เลือกห้องและใส่หัวข้อก่อนบันทึก');
        await tx.boardPost.update({
          where: { id: postId },
          data: { ...data, version: { increment: 1 } },
        });
      } else {
        const p = await tx.boardPost.create({
          data: { kind: 'THREAD', authorId: userId, ...data },
        });
        postId = p.id;
      }
      await this.content(tx, postId, userId, v);
      const after = v.submit
        ? await this.lifecycle.apply(tx, postId, 'SUBMIT', actor)
        : await tx.boardPost.findUniqueOrThrow({ where: { id: postId } });
      return { id: postId, threadId: postId, status: after.status };
    });
  }

  async reply(actor: Actor, threadId: string, v: BoardReplyInput): Promise<BoardWriteResult> {
    const userId = memberId(actor);
    return this.prisma.$transaction(async (tx) => {
      const t = await this.lifecycle.lock(tx, threadId);
      if (t.kind !== 'THREAD' || t.status !== 'PUBLISHED') throw notFound();
      const p = await tx.boardPost.create({
        data: {
          kind: 'REPLY',
          threadId,
          authorId: userId,
          body: v.body,
          ...this.consent(v.media),
        },
      });
      await this.content(tx, p.id, userId, v);
      const after = await this.lifecycle.apply(tx, p.id, 'SUBMIT', actor);
      return { id: p.id, threadId, status: after.status };
    });
  }

  /** Own reply that a moderator sent back: corrected and sent again. */
  async resendReply(actor: Actor, id: string, v: BoardReplyInput): Promise<BoardWriteResult> {
    const userId = memberId(actor);
    return this.prisma.$transaction(async (tx) => {
      const p = await this.ownEditable(tx, id, 'REPLY', userId);
      await tx.boardPost.update({
        where: { id },
        data: { body: v.body, version: { increment: 1 }, ...this.consent(v.media) },
      });
      await this.content(tx, id, userId, v);
      const after = await this.lifecycle.apply(tx, id, 'SUBMIT', actor);
      return { id, threadId: p.threadId!, status: after.status };
    });
  }

  /** What the form needs to go on with a draft or a post that was sent back. */
  async edit(actor: Actor, id: string): Promise<BoardEditView> {
    const userId = memberId(actor);
    const p = await this.prisma.boardPost.findUnique({
      where: { id },
      include: {
        media: LIVE_MEDIA,
        tags: IN_ORDER,
        decisions: { orderBy: { createdAt: 'desc' }, take: 1, select: { note: true } },
      },
    });
    if (!p || p.authorId !== userId || (p.status !== 'DRAFT' && p.status !== 'CHANGES_REQUESTED'))
      throw notFound();
    return {
      id: p.id,
      kind: p.kind,
      status: p.status,
      threadId: p.threadId,
      room: p.room,
      title: p.title ?? '',
      body: p.body,
      tags: p.tags.map(tagView),
      media: p.media.map(mediaView),
      reviewNote: p.status === 'CHANGES_REQUESTED' ? (p.decisions[0]?.note ?? null) : null,
    };
  }

  /** Own thread or reply, at any time (owner decision 12). */
  async remove(actor: Actor, id: string) {
    memberId(actor);
    await this.prisma.$transaction(async (tx) => {
      const p = await tx.boardPost.findUnique({ where: { id }, select: { authorId: true } });
      if (!p || actor.kind !== 'USER' || p.authorId !== actor.userId) throw notFound();
      await this.lifecycle.apply(tx, id, 'DELETE', actor);
    });
  }

  // ---- anumodana, save, report -----------------------------------------------------------------------------------

  /** A post everyone can read right now, or 404. */
  private async publicPost(tx: Tx, id: string) {
    const p = await tx.boardPost.findUnique({
      where: { id },
      include: { thread: { select: { status: true } } },
    });
    if (p?.status !== 'PUBLISHED' || (p.thread && p.thread.status !== 'PUBLISHED'))
      throw notFound();
    return p;
  }

  async anumodana(actor: Actor, id: string, on: boolean) {
    const userId = memberId(actor);
    await this.prisma.$transaction(async (tx) => {
      const p = await this.publicPost(tx, id);
      if (p.authorId === userId)
        throw new DomainError('FORBIDDEN', 'ปุ่มอนุโมทนาใช้กับข้อความของสมาชิกท่านอื่น');
      const key = { postId: id, userId };
      if (!on) return void (await tx.boardAnumodana.deleteMany({ where: key }));
      const r = await tx.boardAnumodana.createMany({ data: [key], skipDuplicates: true });
      if (r.count) await this.notices.anumodana(tx, p);
    });
    return { on };
  }

  async save(actor: Actor, id: string, on: boolean) {
    const userId = memberId(actor);
    await this.prisma.$transaction(async (tx) => {
      const key = { postId: id, userId };
      if (!on) return void (await tx.boardSave.deleteMany({ where: key }));
      const p = await this.publicPost(tx, id);
      if (p.kind !== 'THREAD') throw notFound();
      await tx.boardSave.createMany({ data: [key], skipDuplicates: true });
    });
    return { on };
  }

  /**
   * Owner decision 13: a report only puts the post in front of a moderator. It never hides anything by itself, however
   * many there are. Who reported stays in BoardReport: the AuditLog row does not name them.
   */
  async report(actor: Actor, id: string, v: BoardReportInput) {
    const userId = memberId(actor);
    await this.prisma.$transaction(async (tx) => {
      await this.lifecycle.lock(tx, id);
      const p = await this.publicPost(tx, id);
      if (p.authorId === userId) throw new DomainError('FORBIDDEN', 'แจ้งข้อความของตนเองไม่ได้');
      if (await tx.boardReport.count({ where: { postId: id, reporterId: userId, closedAt: null } }))
        return;
      const r = await tx.boardReport.create({
        data: { postId: id, reporterId: userId, reason: v.reason, detail: v.detail || null },
      });
      if (!p.reportedAt)
        await tx.boardPost.update({ where: { id }, data: { reportedAt: this.clock.now() } });
      await this.audit.record(tx, {
        actor: SYSTEM,
        action: 'board.report',
        entityType: 'BoardPost',
        entityId: id,
        meta: { reportId: r.id, reason: v.reason, reporter: 'withheld' },
      });
    });
    return { ok: true };
  }
}
