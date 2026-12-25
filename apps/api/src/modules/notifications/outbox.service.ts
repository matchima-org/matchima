import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { Prisma } from '@prisma/client';
import { BOARD, type BoardConfig } from '../../config/board';
import { ENV } from '../../config/config.module';
import { LIVE, type LiveConfig } from '../../config/live';
import type { Env } from '../../config/env';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { CLOCK, type Clock } from '../../domain/clock';
import { NOTIFIER, PermanentNotifyError, retryUuid, type Notifier } from './notifier';
import { render, type Links, type NotificationPayload } from './templates';

export interface OutboxItem {
  userId: string;
  payload: NotificationPayload;
  /** unique per (event, recipient): enqueuing the same key twice is a no-op */
  key: string;
}

export const MAX_ATTEMPTS = 8;
/** 1, 2, 4 … minutes, capped at 6 hours. */
export const backoffMs = (attempts: number) =>
  Math.min(60_000 * 2 ** Math.max(0, attempts - 1), 6 * 3600_000);
/** While one worker sends a row, others skip it until this lease ends. */
const LEASE_MS = 5 * 60_000;

/**
 * Transactional outbox for LINE notifications.
 * - enqueue() runs inside the business transaction (the message exists if and only if the change committed)
 * - deliver() claims due rows with an optimistic lock, sends, then marks SENT / FAILED (retry with backoff) / DEAD
 * Idempotent twice over: unique idempotencyKey per event+recipient, and a stable LINE retry key per row.
 */
@Injectable()
export class OutboxService {
  private readonly log = new Logger(OutboxService.name);
  private readonly links: Links;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(NOTIFIER) private readonly notifier: Notifier,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
    @Inject(BOARD) private readonly board: BoardConfig,
    @Inject(LIVE) private readonly live: LiveConfig,
  ) {
    this.links = { web: env.WEB_ORIGIN.replace(/\/$/, ''), liff: env.LIFF_URL.replace(/\/$/, '') };
  }

  /** Only users reachable on LINE get a row (Verifiers sign in by email and have no LINE id). */
  async enqueue(tx: Tx, items: OutboxItem[]) {
    if (!items.length) return 0;
    const reachable = new Set(
      (
        await tx.user.findMany({
          where: {
            id: { in: [...new Set(items.map((i) => i.userId))] },
            lineUserId: { not: null },
          },
          select: { id: true },
        })
      ).map((u) => u.id),
    );
    const data = items
      .filter((i) => reachable.has(i.userId))
      .map((i) => ({
        userId: i.userId,
        template: i.payload.template,
        payload: i.payload as unknown as Prisma.InputJsonValue,
        idempotencyKey: i.key,
        nextAttemptAt: this.clock.now(),
      }));
    if (!data.length) return 0;
    return (await tx.notificationOutbox.createMany({ data, skipDuplicates: true })).count;
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async tick() {
    if (!this.env.JOBS_ENABLED) return;
    const r = await this.deliver();
    if (r.failed + r.dead) this.log.warn(`sent=${r.sent} failed=${r.failed} dead=${r.dead}`);
  }

  async deliver(limit = 50) {
    const now = this.clock.now();
    const due = await this.prisma.notificationOutbox.findMany({
      where: { status: { in: ['PENDING', 'FAILED'] }, nextAttemptAt: { lte: now } },
      orderBy: { nextAttemptAt: 'asc' },
      take: limit,
      include: { user: { select: { lineUserId: true } } },
    });
    const out = { sent: 0, failed: 0, dead: 0 };
    for (const row of due) {
      const claimed = await this.prisma.notificationOutbox.updateMany({
        where: { id: row.id, status: row.status, attempts: row.attempts },
        data: { attempts: { increment: 1 }, nextAttemptAt: new Date(now.getTime() + LEASE_MS) },
      });
      if (claimed.count !== 1) continue; // another worker has it
      const attempts = row.attempts + 1;
      try {
        await this.send(row.id, row.user.lineUserId, row.payload as unknown as NotificationPayload);
        await this.prisma.notificationOutbox.update({
          where: { id: row.id },
          data: { status: 'SENT', sentAt: this.clock.now(), lastError: null },
        });
        out.sent++;
      } catch (e) {
        const permanent = e instanceof PermanentNotifyError || attempts >= MAX_ATTEMPTS;
        await this.prisma.notificationOutbox.update({
          where: { id: row.id },
          data: {
            status: permanent ? 'DEAD' : 'FAILED',
            lastError: (e instanceof Error ? e.message : 'error').slice(0, 200),
            nextAttemptAt: new Date(now.getTime() + backoffMs(attempts)),
          },
        });
        if (permanent) out.dead++;
        else out.failed++;
      }
    }
    return out;
  }

  private async send(id: string, lineUserId: string | null, payload: NotificationPayload) {
    // The user may have been anonymised (PDPA) after the row was queued.
    if (!lineUserId) throw new PermanentNotifyError('no LINE user');
    // Queued before the owner closed the board: its link would answer 404.
    if (payload.template === 'board.notice' && !this.board.enabled)
      throw new PermanentNotifyError('board is off');
    if (
      (payload.template === 'live.opened' || payload.template === 'live.cancelled') &&
      !this.live.enabled
    )
      throw new PermanentNotifyError('live rooms are off');
    if (payload.template === 'richmenu.sangha' || payload.template === 'richmenu.member') {
      const sangha = payload.template === 'richmenu.sangha';
      const id = sangha ? this.env.RICHMENU_SANGHA_ID : this.env.RICHMENU_MEMBER_ID;
      if (!id) {
        const name = sangha ? 'RICHMENU_SANGHA_ID' : 'RICHMENU_MEMBER_ID';
        if (this.env.NOTIFIER === 'line') throw new PermanentNotifyError(`${name} not set`);
        return this.notifier.linkRichMenu(
          lineUserId,
          sangha ? 'fake-sangha-menu' : 'fake-member-menu',
        );
      }
      return this.notifier.linkRichMenu(lineUserId, id);
    }
    const text = render(payload, this.links);
    if (text) await this.notifier.push(lineUserId, text, retryUuid(id));
  }

  /** Verifier ops view: failed/dead rows first. No message text (amounts, names) — template + error only. */
  list(status?: 'PENDING' | 'SENT' | 'FAILED' | 'DEAD') {
    return this.prisma.notificationOutbox.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: {
        id: true,
        userId: true,
        template: true,
        status: true,
        attempts: true,
        lastError: true,
        nextAttemptAt: true,
        sentAt: true,
        createdAt: true,
      },
    });
  }

  /** Puts a DEAD row back in the queue (e.g. after fixing RICHMENU_SANGHA_ID). */
  async retry(id: string) {
    const r = await this.prisma.notificationOutbox.updateMany({
      where: { id, status: 'DEAD' },
      data: { status: 'FAILED', attempts: 0, nextAttemptAt: this.clock.now() },
    });
    return r.count === 1;
  }
}
