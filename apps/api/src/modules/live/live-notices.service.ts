import { Inject, Injectable } from '@nestjs/common';
import type { LiveRoom } from '@prisma/client';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { CLOCK, type Clock } from '../../domain/clock';
import { OutboxService } from '../notifications/outbox.service';

/**
 * เตือนฉันเมื่อเปิดห้อง (owner decision 10). On the web the reminder row itself is the notice: the pages of ปฏิเวธ show
 * an open room its owner asked for. LINE goes through the existing outbox, only for a reminder with `line` turned on.
 *
 * A room the team cancels is told the same two ways (PO 2026-12-25, MO-13-7): the reminder row stays as the notice on
 * the web until the time the room was planned for, and LINE gets one message.
 */
@Injectable()
export class LiveNoticesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** In the transaction that opens the room, so nobody is told about a room that did not open. */
  async opened(tx: Tx, room: LiveRoom) {
    const rows = await tx.liveReminder.findMany({
      where: { roomId: room.id, sentAt: null, line: true },
      select: { userId: true },
    });
    await tx.liveReminder.updateMany({
      where: { roomId: room.id, sentAt: null },
      data: { sentAt: this.clock.now() },
    });
    await this.outbox.enqueue(
      tx,
      rows.map((r) => ({
        userId: r.userId,
        key: `live:${room.id}:${r.userId}`,
        payload: { template: 'live.opened' as const, roomId: room.id, title: room.title },
      })),
    );
  }

  /** In the transaction that cancels the room. Everyone who asked is told once, whatever happens to the room after. */
  async cancelled(tx: Tx, room: LiveRoom) {
    const now = this.clock.now();
    const rows = await tx.liveReminder.findMany({
      where: { roomId: room.id, line: true },
      select: { userId: true },
    });
    // The web shows the notice until the planned time. Past it there is nothing left to show, and who asked is not kept.
    if (room.startsAt.getTime() <= now.getTime())
      await tx.liveReminder.deleteMany({ where: { roomId: room.id } });
    else
      await tx.liveReminder.updateMany({
        where: { roomId: room.id, sentAt: null },
        data: { sentAt: now },
      });
    await this.outbox.enqueue(
      tx,
      rows.map((r) => ({
        userId: r.userId,
        key: `live-cancel:${room.id}:${r.userId}`,
        payload: {
          template: 'live.cancelled' as const,
          roomId: room.id,
          title: room.title,
          startsAt: room.startsAt.toISOString(),
        },
      })),
    );
  }

  /**
   * Reminders of rooms that are over. Only a cancelled room leaves any, as its notice on the web, and only until the
   * time it was planned for: after that, who asked to be told is not kept (MO-13-17).
   */
  async forget(): Promise<number> {
    const { count } = await this.prisma.liveReminder.deleteMany({
      where: { room: { status: 'ENDED', startsAt: { lte: this.clock.now() } } },
    });
    return count;
  }
}
