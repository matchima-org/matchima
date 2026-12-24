import { Inject, Injectable } from '@nestjs/common';
import type { LiveRoom } from '@prisma/client';
import type { Tx } from '../../common/prisma.service';
import { CLOCK, type Clock } from '../../domain/clock';
import { OutboxService } from '../notifications/outbox.service';

/**
 * เตือนฉันเมื่อเปิดห้อง (owner decision 10). On the web the reminder row itself is the notice: the pages of ปฏิเวธ show
 * an open room its owner asked for. LINE goes through the existing outbox, only for a reminder with `line` turned on.
 */
@Injectable()
export class LiveNoticesService {
  constructor(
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
}
