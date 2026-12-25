import { Inject, Injectable } from '@nestjs/common';
import type { LiveRoom, Prisma } from '@prisma/client';
import { AuditService } from '../../common/audit.service';
import type { Tx } from '../../common/prisma.service';
import { LIVE, type LiveConfig } from '../../config/live';
import type { Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { liveTransition, type LiveEvent, type LiveStanding } from '../../domain/live-state-machine';
import { LiveNoticesService } from './live-notices.service';

/**
 * The only code that writes LiveRoom.status. The status, what it does to the people in the room, the AuditLog row and
 * the reminders are written in the caller's transaction, with the room locked.
 */
@Injectable()
export class LiveLifecycleService {
  constructor(
    private readonly audit: AuditService,
    private readonly notices: LiveNoticesService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(LIVE) private readonly live: LiveConfig,
  ) {}

  /** The room, locked. Every change to a room or to a seat in it starts here, so they happen one after another. */
  async lock(tx: Tx, id: string): Promise<LiveRoom> {
    await tx.$queryRaw`SELECT id FROM "LiveRoom" WHERE id = ${id} FOR UPDATE`;
    const room = await tx.liveRoom.findUnique({ where: { id } });
    if (!room) throw new DomainError('NOT_FOUND', 'ไม่พบห้องนี้');
    return room;
  }

  async apply(
    tx: Tx,
    room: LiveRoom,
    event: LiveEvent,
    actor: Actor,
    opts: { standing?: LiveStanding; meta?: Record<string, unknown> } = {},
  ): Promise<LiveRoom> {
    const now = this.clock.now();
    const r = liveTransition(room, event, actor, {
      now,
      graceSeconds: this.live.graceSeconds,
      standing: opts.standing,
    });
    const data: Prisma.LiveRoomUpdateInput = { status: r.to };
    if (event === 'OPEN') Object.assign(data, { openedAt: now, hostGoneAt: null });
    if (r.to === 'ENDED')
      Object.assign(data, {
        endedAt: now,
        endReason: r.endReason,
        hostGoneAt: null,
        listeners: await this.empty(tx, room.id, event === 'CANCEL'),
      });
    const after = await tx.liveRoom.update({ where: { id: room.id }, data });
    await this.audit.record(tx, {
      actor,
      role: actor.kind === 'USER' ? 'LIVE_HOST' : undefined,
      action: `live.${event.toLowerCase()}`,
      entityType: 'LiveRoom',
      entityId: room.id,
      before: { status: r.from },
      after: { status: r.to },
      meta: { ...(r.endReason && { reason: r.endReason }), ...opts.meta },
    });
    if (event === 'OPEN') await this.notices.opened(tx, after);
    if (event === 'CANCEL') await this.notices.cancelled(tx, after);
    return after;
  }

  /**
   * The room is over: how many came to listen is kept, who they were or who asked to be told is not. Only the rows that
   * hold a confirmation given before speaking stay, as the record that it was given.
   *
   * A cancelled room is the one case where the reminders are not dropped here: LiveNoticesService still has to tell
   * those people, and drops them itself.
   */
  private async empty(tx: Tx, roomId: string, keepReminders = false): Promise<number> {
    const listeners = await tx.livePerson.count({
      where: { roomId, seenAt: { not: null }, seat: { not: 'HOST' } },
    });
    await tx.livePerson.deleteMany({ where: { roomId, confirmedAt: null } });
    if (!keepReminders) await tx.liveReminder.deleteMany({ where: { roomId } });
    await tx.livePerson.updateMany({
      where: { roomId },
      data: { present: false, micOn: false, handAt: null, passAt: null },
    });
    return listeners;
  }
}
