import { Inject, Injectable } from '@nestjs/common';
import { checkVideoLink, type BoardMediaInput, type BoardMediaView } from '@matchima/shared';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { BOARD, type BoardConfig } from '../../config/board';
import type { Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { DocumentsService } from '../documents/documents.service';
import { isAudio, sniff } from '../documents/file-sniff';
import { audioSeconds } from './audio-length';
import { BoardLifecycleService } from './board-lifecycle.service';
import { mediaView } from './board-views';
import type { FileToSend } from './send-file';

/** Uploads that never made it into a post: the newest ones are kept while the form is open, older ones are dropped. */
const KEEP_LOOSE = 30;
const MB = 1024 * 1024;
/**
 * A brake against filling the bucket, not a limit of the product: files one member may send in any 24 hours, attached
 * or not, taken out again or not. It is far above what a person attaches (every post with a file waits for a moderator),
 * and it is needed because no file is ever removed from the bucket (DECISIONS MO-11-24).
 */
export const FILES_PER_DAY = 100;
const DAY_MS = 24 * 3600_000;

const notFound = () => new DomainError('NOT_FOUND', 'ไม่พบสื่อนี้');

@Injectable()
export class BoardMediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly docs: DocumentsService,
    private readonly audit: AuditService,
    private readonly lifecycle: BoardLifecycleService,
    @Inject(BOARD) private readonly board: BoardConfig,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Refuses the part of the form the owner has not opened (no storage, no limit set, no video domain). */
  private limit<K extends 'image' | 'audio'>(kind: K): NonNullable<BoardConfig[K]> {
    const l = this.board[kind];
    if (!l)
      throw new DomainError('VALIDATION', kind === 'image' ? 'ขณะนี้แนบรูปไม่ได้' : 'ขณะนี้แนบเสียงไม่ได้');
    return l as NonNullable<BoardConfig[K]>;
  }

  async upload(
    userId: string,
    kind: 'IMAGE' | 'AUDIO',
    file: Buffer,
    opts: { filename: string; recordedSec?: number },
  ): Promise<BoardMediaView> {
    const max = kind === 'IMAGE' ? this.limit('image') : this.limit('audio');
    if (file.length > max.maxMb * MB)
      throw new DomainError('VALIDATION', `ไฟล์ใหญ่เกิน ${max.maxMb} MB`);
    const durationSec = kind === 'AUDIO' ? this.checkLength(file, opts.recordedSec) : null;
    // Counted on the clock that stamps the row below: the database's own time may differ from this server's.
    const now = this.clock.now();
    const sent = await this.prisma.boardMedia.count({
      where: {
        ownerId: userId,
        kind: { not: 'VIDEO_LINK' },
        createdAt: { gte: new Date(now.getTime() - DAY_MS) },
      },
    });
    if (sent >= FILES_PER_DAY)
      throw new DomainError('VALIDATION', 'ใน 24 ชั่วโมงนี้แนบไฟล์ครบจำนวนแล้ว กรุณาลองใหม่ภายหลัง');
    const doc = await this.docs.store(
      userId,
      kind === 'IMAGE' ? 'BOARD_IMAGE' : 'BOARD_AUDIO',
      file,
    );
    const m = await this.prisma.boardMedia.create({
      data: {
        kind,
        ownerId: userId,
        documentId: doc.id,
        durationSec,
        name: kind === 'AUDIO' ? opts.filename.replace(/\.[^.]*$/, '').slice(0, 100) || null : null,
        createdAt: now,
      },
    });
    await this.dropOldLoose(userId);
    return mediaView(m);
  }

  /** Length from the file itself; the recorder's clock only when the file does not say. */
  private checkLength(file: Buffer, recordedSec?: number): number | null {
    const { maxMinutes } = this.limit('audio');
    const type = sniff(file);
    const s = (type && isAudio(type) ? audioSeconds(file, type) : null) ?? recordedSec ?? null;
    // Half a second over is the recorder closing its file, not a longer sound.
    if (s !== null && s > maxMinutes * 60 + 0.5)
      throw new DomainError('VALIDATION', `เสียงยาวเกิน ${maxMinutes} นาที`);
    return s === null ? null : Math.max(1, Math.round(s));
  }

  private async dropOldLoose(ownerId: string) {
    const old = await this.prisma.boardMedia.findMany({
      where: { ownerId, postId: null, deletedAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: KEEP_LOOSE,
      select: { id: true },
    });
    if (old.length)
      await this.prisma.boardMedia.updateMany({
        where: { id: { in: old.map((m) => m.id) }, postId: null },
        data: { deletedAt: this.clock.now() },
      });
  }

  /** Makes the media of a post exactly `media`, in that order. Only the member's own uploads can be attached. */
  async attach(tx: Tx, postId: string, ownerId: string, media: BoardMediaInput[]) {
    const files = media.flatMap((m) => (m.kind === 'VIDEO_LINK' ? [] : [m]));
    const images = files.filter((m) => m.kind === 'IMAGE').length;
    if (images > 0) {
      const { maxCount } = this.limit('image');
      if (images > maxCount) throw new DomainError('VALIDATION', `แนบรูปได้ไม่เกิน ${maxCount} รูป`);
    }
    if (files.length > images) this.limit('audio');

    const known = new Map(
      (
        await tx.boardMedia.findMany({
          where: {
            id: { in: files.map((m) => m.id) },
            ownerId,
            deletedAt: null,
            OR: [{ postId: null }, { postId }],
          },
          select: { id: true, kind: true },
        })
      ).map((m) => [m.id, m.kind]),
    );
    if (files.some((m) => known.get(m.id) !== m.kind))
      throw new DomainError('VALIDATION', 'ไม่พบไฟล์ที่แนบ กรุณาแนบใหม่');

    // Links are written again each time; files that were taken out of the form are dropped.
    await tx.boardMedia.updateMany({
      where: { postId, deletedAt: null, id: { notIn: files.map((m) => m.id) } },
      data: { deletedAt: this.clock.now() },
    });
    for (const [position, m] of media.entries()) {
      if (m.kind === 'VIDEO_LINK') {
        const link = checkVideoLink(m.url, this.board.videoHosts);
        if (!link)
          throw new DomainError(
            'VALIDATION',
            this.board.videoHosts.length
              ? `รับเฉพาะลิงก์วิดีโอจาก ${this.board.videoHosts.join(', ')}`
              : 'ขณะนี้แนบลิงก์วิดีโอไม่ได้',
          );
        await tx.boardMedia.create({
          data: { kind: 'VIDEO_LINK', ownerId, postId, position, ...link, caption: m.caption },
        });
      } else
        await tx.boardMedia.update({
          where: { id: m.id },
          data:
            m.kind === 'IMAGE'
              ? { postId, position, caption: m.caption }
              : { postId, position, transcript: m.transcript, ...(m.name && { name: m.name }) },
        });
    }
  }

  /**
   * The file, after the status check. The public sees files of public posts only; the member always sees their own;
   * a moderator sees what is or was in front of the team, never a draft.
   */
  async open(id: string, viewer: Actor | null): Promise<FileToSend> {
    const m = await this.prisma.boardMedia.findUnique({
      where: { id },
      include: { document: true, post: { include: { thread: { select: { status: true } } } } },
    });
    if (!m?.document || m.deletedAt || m.post?.status === 'DELETED') throw notFound();
    const p = m.post;
    const isPublic = p?.status === 'PUBLISHED' && (!p.thread || p.thread.status === 'PUBLISHED');
    const allowed =
      viewer?.kind === 'MODERATOR'
        ? !!p && ['PENDING_REVIEW', 'PUBLISHED', 'HIDDEN'].includes(p.status)
        : isPublic || (viewer?.kind === 'USER' && viewer.userId === m.ownerId);
    if (!allowed) throw notFound();
    const body = await this.docs.read(m.document);
    if (!body) throw notFound();
    return { body, mimeType: m.document.mimeType, isPublic };
  }

  /** Own media, at any time (owner decision 12). The post itself stays as it is. */
  async remove(actor: Actor, id: string) {
    const userId = actor.kind === 'USER' ? actor.userId : null;
    await this.prisma.$transaction(async (tx) => {
      const m = await tx.boardMedia.findUnique({ where: { id } });
      if (!m || m.deletedAt || m.ownerId !== userId) throw notFound();
      const drop = () =>
        tx.boardMedia.update({ where: { id }, data: { deletedAt: this.clock.now() } });
      if (!m.postId) return drop();
      const p = await this.lifecycle.lock(tx, m.postId);
      if (p.status === 'DELETED') throw notFound();
      await drop();
      await tx.boardPost.update({ where: { id: p.id }, data: { version: { increment: 1 } } });
      await this.audit.record(tx, {
        actor,
        action: 'board.media.delete',
        entityType: 'BoardPost',
        entityId: p.id,
        meta: { mediaId: id, kind: m.kind },
      });
      const sentBack = p.decisions[0]?.decision === 'REQUEST_CHANGES';
      if (p.status === 'PENDING_REVIEW' && p.media.length === 1 && !sentBack)
        await this.lifecycle.apply(tx, p.id, 'CLEAR_MEDIA', actor);
    });
  }
}
