import { Inject, Injectable } from '@nestjs/common';
import type { LivePerson } from '@prisma/client';
import type { LiveHostActionInput } from '@matchima/shared';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import type { Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import {
  actsAsHost,
  giver,
  seatAction,
  type LiveSeatState,
  type SeatChange,
} from '../../domain/live-state-machine';
import { ActorService } from '../auth/actor.service';
import { memberId } from '../board/board.service';
import { LIVE_AUDIO, type LiveAudioProvider } from './audio/live-audio.provider';
import { LiveLifecycleService } from './live-lifecycle.service';
import { LiveSyncService, sound } from './live-sync.service';

/** Longer than the provider may take to answer (5 s a call), because a mute waits for it inside the transaction. */
const PATIENT = { timeout: 20_000 };

const seatState = (p: LivePerson, holdsRole: boolean): LiveSeatState => ({
  id: p.id,
  seat: p.seat,
  present: p.present,
  handUp: !!p.handAt,
  confirmed: !!p.confirmedAt,
  removed: !!p.removedAt,
  holdsRole,
});

/**
 * What a ผู้ดูแลห้อง does in a live room (owner decision 3). Every action writes one AuditLog row: who, to whom, in which
 * room, when, and never a word of what was said (owner decision 7).
 *
 * Seats are written here first and carried out at the provider straight after, by LiveSyncService; if it does not
 * answer, the next sweep does it. Turning a microphone off changes nothing here, so that one waits for the provider:
 * a mute that did not happen leaves no row and tells the host to try again.
 */
@Injectable()
export class LiveHostService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly actors: ActorService,
    private readonly lifecycle: LiveLifecycleService,
    private readonly sync: LiveSyncService,
    @Inject(LIVE_AUDIO) private readonly audio: LiveAudioProvider,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async act(actor: Actor, roomId: string, v: LiveHostActionInput) {
    const userId = memberId(actor);
    const ended = await this.prisma.$transaction(async (tx) => {
      const room = await this.lifecycle.lock(tx, roomId);
      if (v.action === 'CLOSE') {
        const standing = { host: actsAsHost(await this.me(tx, roomId, userId)), inRoom: true };
        await this.lifecycle.apply(tx, room, 'CLOSE', actor, { standing });
        return true;
      }
      if (room.status !== 'LIVE') throw new DomainError('INVALID_TRANSITION', 'ห้องนี้ไม่ได้เปิดอยู่');
      const me = await this.me(tx, roomId, userId);
      if ('person' in v) await this.onPerson(tx, actor, roomId, me, v);
      else await this.muteAll(tx, actor, roomId, me);
      return false;
    }, PATIENT);
    await (ended ? this.sync.shut(roomId) : this.sync.room(roomId));
    return { ok: true };
  }

  /** รับทราบ: takes a report off the host's list. The team still sees it in /admin, with who took it. */
  async acknowledge(actor: Actor, roomId: string, reportId: string) {
    const userId = memberId(actor);
    await this.prisma.$transaction(async (tx) => {
      await this.lifecycle.lock(tx, roomId);
      if (!actsAsHost(await this.me(tx, roomId, userId)))
        throw new DomainError('FORBIDDEN', 'เฉพาะผู้ดูแลห้องของห้องนี้');
      const { count } = await tx.liveReport.updateMany({
        where: { id: reportId, roomId, ackAt: null },
        data: { ackAt: this.clock.now(), ackById: userId },
      });
      if (count) await this.log(tx, actor, roomId, 'report_ack', { reportId });
    });
    return { ok: true };
  }

  private async me(tx: Tx, roomId: string, userId: string): Promise<LiveSeatState | null> {
    const p = await tx.livePerson.findUnique({ where: { roomId_userId: { roomId, userId } } });
    return p && seatState(p, (await this.actors.liveHosts(tx, [userId])).has(userId));
  }

  private async onPerson(
    tx: Tx,
    actor: Actor,
    roomId: string,
    me: LiveSeatState | null,
    v: Extract<LiveHostActionInput, { person: string }>,
  ) {
    const p = await tx.livePerson.findFirst({ where: { id: v.person, roomId } });
    if (!p) throw new DomainError('NOT_FOUND', 'ไม่พบผู้นี้ในห้องแล้ว');
    const holds = (await this.actors.liveHosts(tx, [p.userId])).has(p.userId);
    const change = seatAction(v.action, me, seatState(p, holds));
    await this.seat(tx, p.id, change);
    if (v.action === 'HANDOVER') await this.seat(tx, me!.id, giver);
    await this.log(tx, actor, roomId, v.action.toLowerCase(), { target: p.userId });
    if (change.mute) await sound(() => this.audio.mute(roomId, p.id));
  }

  private async muteAll(tx: Tx, actor: Actor, roomId: string, me: LiveSeatState | null) {
    if (!actsAsHost(me)) throw new DomainError('FORBIDDEN', 'เฉพาะผู้ดูแลห้องของห้องนี้');
    const stage = await tx.livePerson.findMany({
      where: { roomId, present: true, seat: { not: 'LISTENER' }, id: { not: me.id } },
    });
    await this.log(tx, actor, roomId, 'mute_all', { targets: stage.map((p) => p.userId) });
    await sound(() => Promise.all(stage.map((p) => this.audio.mute(roomId, p.id))));
  }

  private async seat(tx: Tx, id: string, c: SeatChange) {
    await tx.livePerson.update({
      where: { id },
      data: {
        seat: c.seat,
        ...(!c.handUp && { handAt: null }),
        ...(c.removed && { removedAt: this.clock.now(), present: false }),
        ...((c.mute || c.seat === 'LISTENER') && { micOn: false }),
      },
    });
  }

  private log(tx: Tx, actor: Actor, roomId: string, what: string, meta: Record<string, unknown>) {
    return this.audit.record(tx, {
      actor,
      role: 'LIVE_HOST',
      action: `live.${what}`,
      entityType: 'LiveRoom',
      entityId: roomId,
      meta,
    });
  }
}
