import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  LiveAdminCounts,
  LiveAdminRoom,
  LiveAdminRooms,
  LiveAdminRow,
  LiveHostRow,
  LiveLog,
  LiveMemberRef,
  LiveReports,
  LiveRoomInput,
} from '@matchima/shared';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { LIVE, type LiveConfig } from '../../config/live';
import type { Actor } from '../../domain/actor';
import { CLOCK, DAY_MS, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { placesOf, providerCap } from '../../domain/live-state-machine';
import { assertBoardModerator } from '../../domain/permissions';
import { ActorService } from '../auth/actor.service';
import { tagView } from '../board/board-views';
import { LiveLifecycleService } from './live-lifecycle.service';
import { LiveSyncService } from './live-sync.service';
import { adminStatus, hostIds, hostsOf, ROOM, type RoomRow } from './live-views';

const ROWS = 20;
const MEMBERS_FOUND = 10;
/** บันทึกการปิดไมค์และเชิญออก (MC-Admin-Live). The rest of what hosts do is in /admin/audit. */
const LOGGED = ['live.mute', 'live.mute_all', 'live.down', 'live.remove'];

const PERSON = { id: true, displayName: true, createdAt: true } as const;
const ref = (u: { id: string; displayName: string; createdAt: Date }): LiveMemberRef => ({
  id: u.id,
  name: u.displayName,
  since: u.createdAt.toISOString(),
});
const invalid = (message: string) => new DomainError('VALIDATION', message);

/** /admin/live (MC-Admin-Live): the schedule, who may be a host, what listeners reported, what hosts did. */
@Injectable()
export class LiveAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly actors: ActorService,
    private readonly lifecycle: LiveLifecycleService,
    private readonly sync: LiveSyncService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(LIVE) private readonly live: LiveConfig,
  ) {}

  async counts(actor: Actor): Promise<LiveAdminCounts> {
    assertBoardModerator(actor);
    const [hosts, reports] = await Promise.all([
      this.prisma.roleAssignment.count({ where: { role: 'LIVE_HOST', revokedAt: null } }),
      this.prisma.liveReport.count({ where: { ackAt: null } }),
    ]);
    return { hosts, reports };
  }

  // ---- ตารางห้อง ----------------------------------------------------------------------------------------------------

  /** What is open and what comes next first, then what is over, the latest on top. */
  async rooms(actor: Actor, page: number): Promise<LiveAdminRooms> {
    assertBoardModerator(actor);
    const ahead: Prisma.LiveRoomWhereInput = { status: { not: 'ENDED' } };
    const [open, ended] = await Promise.all([
      this.prisma.liveRoom.count({ where: ahead }),
      this.prisma.liveRoom.count({ where: { status: 'ENDED' } }),
    ]);
    const skip = (page - 1) * ROWS;
    const first = await this.prisma.liveRoom.findMany({
      where: ahead,
      include: ROOM,
      orderBy: [{ status: 'desc' }, { startsAt: 'asc' }, { id: 'asc' }],
      skip,
      take: ROWS,
    });
    const rest = await this.prisma.liveRoom.findMany({
      where: { status: 'ENDED' },
      include: ROOM,
      orderBy: [{ startsAt: 'desc' }, { id: 'asc' }],
      skip: Math.max(0, skip - open),
      take: ROWS - first.length,
    });
    const rows = [...first, ...rest];
    const holders = await this.actors.liveHosts(this.prisma, hostIds(rows));
    return {
      items: rows.map((r) => this.row(r, holders)),
      total: open + ended,
      page,
      pageSize: ROWS,
      listenerLimit: this.live.maxListeners,
    };
  }

  private row(r: RoomRow, holders: Set<string>): LiveAdminRow {
    return {
      id: r.id,
      title: r.title,
      startsAt: r.startsAt.toISOString(),
      // Who hosted a room that is over stays on record, also after they gave the role back.
      hosts: (r.status === 'ENDED'
        ? r.invites.filter((i) => i.seat === 'HOST').map((i) => i.user)
        : hostsOf(r, holders)
      ).map((u) => u.displayName),
      listeners: r.status === 'LIVE' ? r._count.people : r.listeners,
      status: adminStatus(r, holders),
    };
  }

  async room(actor: Actor, id: string): Promise<LiveAdminRoom> {
    assertBoardModerator(actor);
    const r = await this.prisma.liveRoom.findUnique({ where: { id }, include: ROOM });
    if (!r) throw new DomainError('NOT_FOUND', 'ไม่พบห้องนี้');
    const holders = await this.actors.liveHosts(this.prisma, hostIds([r]));
    const seat = (s: 'HOST' | 'SPEAKER') => r.invites.filter((i) => i.seat === s);
    return {
      ...this.row(r, holders),
      room: r.room,
      openedAt: r.openedAt?.toISOString() ?? null,
      endedAt: r.endedAt?.toISOString() ?? null,
      endReason: r.endReason,
      hostRefs: seat('HOST').map((i) => ({ ...ref(i.user), active: holders.has(i.userId) })),
      speakerRefs: seat('SPEAKER').map((i) => ref(i.user)),
      tags: r.tags.map(tagView),
      maxListeners: placesOf(r.maxListeners, this.live.maxListeners),
    };
  }

  /** กำหนดห้องใหม่ */
  async schedule(actor: Actor, v: LiveRoomInput) {
    assertBoardModerator(actor);
    const id = await this.prisma.$transaction(async (tx) => {
      const startsAt = this.when(v.startsAt);
      const maxListeners = this.places(v);
      await this.checkPeople(tx, v);
      const room = await tx.liveRoom.create({
        data: { title: v.title, room: v.room, startsAt, maxListeners, createdById: actor.userId },
      });
      await this.fill(tx, room.id, v);
      await this.audit.record(tx, {
        actor,
        action: 'live.schedule',
        entityType: 'LiveRoom',
        entityId: room.id,
        after: { status: room.status, title: v.title, startsAt, hosts: v.hostIds, maxListeners },
      });
      return room.id;
    });
    return { id };
  }

  /** The same form for a room that has not opened yet: also how a room without a host gets one. */
  async edit(actor: Actor, id: string, v: LiveRoomInput) {
    assertBoardModerator(actor);
    const limit = this.live.maxListeners;
    const resized = await this.prisma.$transaction(async (tx) => {
      const room = await this.lifecycle.lock(tx, id);
      const moved = new Date(v.startsAt).getTime() !== room.startsAt.getTime();
      const startsAt = moved ? this.when(v.startsAt) : room.startsAt;
      const maxListeners = this.places(v);
      await this.checkPeople(tx, v);
      await this.lifecycle.apply(tx, room, 'EDIT', actor, {
        meta: { title: v.title, startsAt, hosts: v.hostIds, maxListeners },
      });
      const named = await tx.liveInvite.count({ where: { roomId: id } });
      await tx.liveRoom.update({
        where: { id },
        data: { title: v.title, room: v.room, startsAt, maxListeners },
      });
      await tx.liveInvite.deleteMany({ where: { roomId: id } });
      await tx.liveSuttaTag.deleteMany({ where: { roomId: id } });
      // A host who already went in to open the room, and is not its host any more.
      await tx.livePerson.deleteMany({ where: { roomId: id, userId: { notIn: v.hostIds } } });
      await this.fill(tx, id, v);
      return (
        providerCap(placesOf(room.maxListeners, limit), named) !==
        providerCap(placesOf(maxListeners, limit), v.hostIds.length + v.speakerIds.length)
      );
    });
    // The sound provider holds the number of the room it made before this edit, if a host has been in already.
    if (resized) await this.sync.renew(id);
    return { id };
  }

  /**
   * ยกเลิกห้อง (PO 2026-12-25, MO-13-7): until the room opens, by whoever may schedule one. The room is over from here
   * on and cannot open again; those who asked to be told are told in the same transaction.
   */
  async cancel(actor: Actor, id: string) {
    assertBoardModerator(actor);
    await this.prisma.$transaction(async (tx) => {
      const room = await this.lifecycle.lock(tx, id);
      await this.lifecycle.apply(tx, room, 'CANCEL', actor, {
        meta: { title: room.title, startsAt: room.startsAt },
      });
    });
    // A host may already be inside, waiting to open it.
    await this.sync.shut(id);
    return { id };
  }

  /**
   * จำนวนผู้เข้าห้องสูงสุด as the form sent it (PO 2026-12-25, MO-13-19). The most a room may be given is the owner's
   * number, LIVE_ROOM_MAX_LISTENERS; a room the form gave none has none of its own and follows that number.
   */
  private places(v: LiveRoomInput): number | null {
    const limit = this.live.maxListeners;
    if (v.maxListeners !== undefined && v.maxListeners > limit)
      throw invalid(`จำนวนผู้เข้าห้องสูงสุดต้องไม่เกิน ${limit} คน`);
    return v.maxListeners ?? null;
  }

  private when(raw: string) {
    const at = new Date(raw);
    const ahead = at.getTime() - this.clock.now().getTime();
    // An hour back leaves room for "now"; a year ahead catches a Buddhist year typed into a Christian one.
    if (ahead < -3600_000) throw invalid('เลือกวันและเวลาที่ยังไม่ผ่านไป');
    if (ahead > 366 * DAY_MS) throw invalid('เลือกวันภายใน 1 ปีข้างหน้า (ปี ค.ศ.)');
    return at;
  }

  private async checkPeople(tx: Tx, v: LiveRoomInput) {
    const holders = await this.actors.liveHosts(tx, v.hostIds);
    if (holders.size !== v.hostIds.length)
      throw invalid('ผู้ดูแลห้องต้องได้รับแต่งตั้งก่อน ดูที่แท็บผู้ดูแลห้องที่แต่งตั้ง');
    const members = await tx.user.count({ where: { id: { in: v.speakerIds }, status: 'ACTIVE' } });
    if (members !== v.speakerIds.length) throw invalid('ไม่พบบัญชีของผู้พูดที่เชิญ');
  }

  private async fill(tx: Tx, roomId: string, v: LiveRoomInput) {
    const seats = [
      ...v.hostIds.map((userId) => ({ userId, seat: 'HOST' as const })),
      ...v.speakerIds.map((userId) => ({ userId, seat: 'SPEAKER' as const })),
    ];
    await tx.liveInvite.createMany({
      data: seats.map((s, position) => ({ ...s, roomId, position })),
    });
    await tx.liveSuttaTag.createMany({
      data: v.tags.map((t, position) => ({ ...t, roomId, position })),
    });
  }

  // ---- ผู้ดูแลห้องที่แต่งตั้ง ------------------------------------------------------------------------------------------

  async hosts(actor: Actor): Promise<LiveHostRow[]> {
    assertBoardModerator(actor);
    const rows = await this.prisma.roleAssignment.findMany({
      where: { role: 'LIVE_HOST', revokedAt: null },
      include: { user: { select: PERSON }, grantedBy: { select: { displayName: true } } },
      orderBy: [{ grantedAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => ({
      ...ref(r.user),
      grantedAt: r.grantedAt.toISOString(),
      grantedBy: r.grantedBy?.displayName ?? null,
    }));
  }

  async appoint(actor: Actor, userId: string) {
    assertBoardModerator(actor);
    await this.prisma.$transaction(async (tx) => {
      const [user] = await tx.$queryRaw<{ status: string }[]>`
        SELECT status::text FROM "User" WHERE id = ${userId} FOR UPDATE`;
      if (user?.status !== 'ACTIVE') throw new DomainError('NOT_FOUND', 'ไม่พบบัญชีนี้');
      if ((await this.actors.liveHosts(tx, [userId])).size)
        throw new DomainError('CONFLICT', 'บัญชีนี้เป็นผู้ดูแลห้องอยู่แล้ว');
      await tx.roleAssignment.create({
        data: { userId, role: 'LIVE_HOST', grantedById: actor.userId },
      });
      await this.role(tx, actor, 'appoint', userId);
    });
    return { ok: true };
  }

  /** Counts at once: the member loses the seat and the microphone in every room they are hosting. */
  async revoke(actor: Actor, userId: string) {
    assertBoardModerator(actor);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.roleAssignment.updateMany({
        where: { userId, role: 'LIVE_HOST', revokedAt: null },
        data: { revokedAt: this.clock.now() },
      });
      if (!count) throw new DomainError('NOT_FOUND', 'บัญชีนี้ไม่ได้เป็นผู้ดูแลห้อง');
      await this.role(tx, actor, 'revoke', userId);
    });
    const hosting = await this.prisma.liveRoom.findMany({
      where: { status: 'LIVE', people: { some: { userId, seat: 'HOST' } } },
      select: { id: true },
    });
    await Promise.all(hosting.map((r) => this.sync.room(r.id)));
    return { ok: true };
  }

  private role(tx: Tx, actor: Actor, what: 'appoint' | 'revoke', userId: string) {
    return this.audit.record(tx, {
      actor,
      action: `live.host.${what}`,
      entityType: 'User',
      entityId: userId,
    });
  }

  /** Finds a member by ชื่อที่แสดง, to appoint a host or to invite a speaker. */
  async members(actor: Actor, q: string): Promise<LiveMemberRef[]> {
    assertBoardModerator(actor);
    const users = await this.prisma.user.findMany({
      where: { status: 'ACTIVE', displayName: { contains: q, mode: 'insensitive' } },
      select: PERSON,
      orderBy: [{ displayName: 'asc' }, { createdAt: 'asc' }],
      take: MEMBERS_FOUND,
    });
    return users.map(ref);
  }

  // ---- รายการที่ผู้ฟังแจ้ง / บันทึกการปิดไมค์และเชิญออก ---------------------------------------------------------------

  /** Every report, the open ones first. Who reported is not in the answer. */
  async reports(actor: Actor, page: number): Promise<LiveReports> {
    assertBoardModerator(actor);
    const [rows, total] = await Promise.all([
      this.prisma.liveReport.findMany({
        include: {
          target: { select: { displayName: true } },
          ackBy: { select: { displayName: true } },
          room: { select: { id: true, title: true } },
        },
        orderBy: [{ ackAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * ROWS,
        take: ROWS,
      }),
      this.prisma.liveReport.count(),
    ]);
    return {
      items: rows.map((r) => ({
        id: r.id,
        reason: r.reason,
        name: r.target.displayName,
        room: r.room,
        at: r.createdAt.toISOString(),
        ackAt: r.ackAt?.toISOString() ?? null,
        ackBy: r.ackBy?.displayName ?? null,
      })),
      total,
      page,
      pageSize: ROWS,
    };
  }

  async acknowledge(actor: Actor, reportId: string) {
    assertBoardModerator(actor);
    await this.prisma.$transaction(async (tx) => {
      const r = await tx.liveReport.findUnique({ where: { id: reportId } });
      if (!r) throw new DomainError('NOT_FOUND', 'ไม่พบรายการนี้');
      const { count } = await tx.liveReport.updateMany({
        where: { id: reportId, ackAt: null },
        data: { ackAt: this.clock.now(), ackById: actor.userId },
      });
      if (count)
        await this.audit.record(tx, {
          actor,
          action: 'live.report_ack',
          entityType: 'LiveRoom',
          entityId: r.roomId,
          meta: { reportId },
        });
    });
    return { ok: true };
  }

  async log(actor: Actor, page: number): Promise<LiveLog> {
    assertBoardModerator(actor);
    const where = { entityType: 'LiveRoom', action: { in: LOGGED } };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * ROWS,
        take: ROWS,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    const target = (r: { meta: Prisma.JsonValue }) =>
      (r.meta as { target?: string } | null)?.target ?? null;
    const [users, rooms] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          id: { in: rows.flatMap((r) => [r.actorId, target(r)]).filter((x) => x !== null) },
        },
        select: { id: true, displayName: true },
      }),
      this.prisma.liveRoom.findMany({
        where: { id: { in: rows.map((r) => r.entityId) } },
        select: { id: true, title: true },
      }),
    ]);
    const name = new Map(users.map((u) => [u.id, u.displayName]));
    const title = new Map(rooms.map((r) => [r.id, r.title]));
    return {
      items: rows.map((r) => ({
        id: r.id,
        at: r.createdAt.toISOString(),
        action: r.action,
        by: name.get(r.actorId ?? '') ?? null,
        who: name.get(target(r) ?? '') ?? null,
        room: { id: r.entityId, title: title.get(r.entityId) ?? '' },
      })),
      total,
      page,
      pageSize: ROWS,
    };
  }
}
