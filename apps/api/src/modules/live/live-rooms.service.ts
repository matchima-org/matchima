import { Inject, Injectable } from '@nestjs/common';
import type { LivePerson, LiveRoom } from '@prisma/client';
import {
  LIVE_CONSENT_VERSION,
  LIVE_PEOPLE_SHOWN,
  type LiveHandInput,
  type LiveHostView,
  type LiveJoinView,
  type LiveListView,
  type LiveRemindInput,
  type LiveReportInput,
  type LiveRoomCard,
  type LiveStateView,
} from '@matchima/shared';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { LIVE, type LiveConfig } from '../../config/live';
import { SYSTEM, type Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { ActorService } from '../auth/actor.service';
import { memberId } from '../board/board.service';
import { LIVE_AUDIO, type LiveAudioProvider } from './audio/live-audio.provider';
import { LiveLifecycleService } from './live-lifecycle.service';
import { LiveSyncService, sound } from './live-sync.service';
import { hostIds, ROOM, roomCard, type RoomRow } from './live-views';

/** The schedule is written by hand, room by room; this only keeps a mistake from filling a page. */
const ROOMS_SHOWN = 100;

const notFound = () => new DomainError('NOT_FOUND', 'ไม่พบห้องนี้');
const REMOVED = 'ผู้ดูแลห้องเชิญคุณออกจากห้องนี้แล้ว';
const NAMED = { user: { select: { displayName: true } } } as const;

/** What visitors and members do: see the rooms, ask to be told, come in, listen, raise a hand, tell a host. */
@Injectable()
export class LiveRoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly actors: ActorService,
    private readonly lifecycle: LiveLifecycleService,
    private readonly sync: LiveSyncService,
    @Inject(LIVE_AUDIO) private readonly audio: LiveAudioProvider,
    @Inject(LIVE) private readonly live: LiveConfig,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  // ---- open to everyone (owner decision 5) ------------------------------------------------------------------------

  async list(viewer: Actor | null): Promise<LiveListView> {
    const [live, scheduled] = await Promise.all([
      this.prisma.liveRoom.findMany({
        where: { status: 'LIVE' },
        include: ROOM,
        orderBy: [{ openedAt: 'desc' }, { id: 'asc' }],
        take: ROOMS_SHOWN,
      }),
      this.prisma.liveRoom.findMany({
        where: { status: 'SCHEDULED' },
        include: ROOM,
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        take: ROOMS_SHOWN,
      }),
    ]);
    const cards = await this.cards([...live, ...scheduled], viewer);
    return {
      live: cards.filter((c) => c.status === 'LIVE'),
      // A room cannot open without a host, so it is not announced until the team has found one.
      scheduled: cards.filter((c) => c.status === 'SCHEDULED' && c.hosts.length > 0),
    };
  }

  async room(id: string, viewer: Actor | null): Promise<LiveRoomCard> {
    const r = await this.prisma.liveRoom.findUnique({ where: { id }, include: ROOM });
    if (!r) throw notFound();
    return (await this.cards([r], viewer))[0]!;
  }

  private async cards(rooms: RoomRow[], viewer: Actor | null): Promise<LiveRoomCard[]> {
    const userId = viewer?.kind === 'USER' ? viewer.userId : null;
    const [holders, asked] = await Promise.all([
      this.actors.liveHosts(this.prisma, hostIds(rooms)),
      userId
        ? this.prisma.liveReminder.findMany({
            where: { userId, roomId: { in: rooms.map((r) => r.id) } },
            select: { roomId: true, line: true },
          })
        : [],
    ]);
    const reminder = new Map(asked.map((a) => [a.roomId, { line: a.line }]));
    return rooms.map((r) =>
      roomCard(r, holders, userId ? { userId, reminder: reminder.get(r.id) ?? null } : null),
    );
  }

  // ---- signed-in members ------------------------------------------------------------------------------------------

  /** LINE is opt-in, room by room. The consent text the member saw is recorded with the change, as in ลานสนทนา. */
  async remind(actor: Actor, id: string, v: LiveRemindInput) {
    const userId = memberId(actor);
    const key = { roomId_userId: { roomId: id, userId } };
    const line = v.on && v.line;
    await this.prisma.$transaction(async (tx) => {
      const room = await this.lifecycle.lock(tx, id);
      const was = await tx.liveReminder.findUnique({ where: key });
      if (v.on) {
        if (room.status !== 'SCHEDULED')
          throw new DomainError('INVALID_TRANSITION', 'ห้องนี้เปิดไปแล้ว');
        if (line && !(await tx.user.count({ where: { id: userId, lineUserId: { not: null } } })))
          throw new DomainError('VALIDATION', 'บัญชีนี้ยังไม่ได้เชื่อม LINE');
        await tx.liveReminder.upsert({
          where: key,
          create: { roomId: id, userId, line },
          update: { line },
        });
      } else if (was) await tx.liveReminder.delete({ where: key });
      if (line !== !!was?.line)
        await this.audit.record(tx, {
          actor,
          action: 'live.line',
          entityType: 'User',
          entityId: userId,
          meta: { on: line, roomId: id, consentVersion: LIVE_CONSENT_VERSION },
        });
    });
    return { reminder: v.on ? { line } : null };
  }

  /**
   * A pass into the room. Before the room opens it is for its hosts only, who have to be inside to open it (owner
   * decision 2). Whoever comes in again comes in to listen; only a host keeps the seat.
   */
  async join(actor: Actor, id: string): Promise<LiveJoinView> {
    const userId = memberId(actor);
    const me = await this.prisma.$transaction(async (tx) => {
      const room = await this.lifecycle.lock(tx, id);
      if (room.status === 'ENDED') throw new DomainError('INVALID_TRANSITION', 'ห้องนี้จบแล้ว');
      const key = { roomId_userId: { roomId: id, userId } };
      const [holders, was, invite] = await Promise.all([
        this.actors.liveHosts(tx, [userId]),
        tx.livePerson.findUnique({ where: key }),
        tx.liveInvite.findUnique({ where: key }),
      ]);
      if (was?.removedAt) throw new DomainError('FORBIDDEN', REMOVED);
      const host = holders.has(userId) && (was ?? invite)?.seat === 'HOST';
      if (room.status === 'SCHEDULED' && !host) throw new DomainError('FORBIDDEN', 'ห้องนี้ยังไม่เปิด');
      const seat = host ? ('HOST' as const) : ('LISTENER' as const);
      return tx.livePerson.upsert({
        where: key,
        create: { roomId: id, userId, seat },
        update: { seat, handAt: null },
      });
    });
    const token = await sound(async () => {
      if (me.seat === 'HOST') await this.audio.openRoom(id);
      return this.audio.token(id, me.id);
    });
    return { url: this.audio.url, token, me: me.id };
  }

  /** เปิดห้อง: only a host of this room, and only once the provider sees them in it. */
  async open(actor: Actor, id: string) {
    const userId = memberId(actor);
    const seen = await sound(() => this.audio.people(id));
    await this.prisma.$transaction(async (tx) => {
      const room = await this.lifecycle.lock(tx, id);
      const me = await this.person(tx, id, userId);
      const holders = await this.actors.liveHosts(tx, [userId]);
      await this.lifecycle.apply(tx, room, 'OPEN', actor, {
        standing: {
          host: me?.seat === 'HOST' && holders.has(userId),
          inRoom: seen.some((s) => s.id === me?.id),
        },
      });
    });
    await this.sync.room(id);
    return { ok: true };
  }

  async hand(actor: Actor, id: string, v: LiveHandInput) {
    const userId = memberId(actor);
    const confirmed = await this.prisma.$transaction(async (tx) => {
      const me = this.inside(await this.lifecycle.lock(tx, id), await this.person(tx, id, userId));
      if (v.up && me.seat !== 'LISTENER')
        throw new DomainError('INVALID_TRANSITION', 'คุณอยู่บนเวทีแล้ว');
      if (v.up && !me.confirmedAt && !v.confirm)
        throw new DomainError('VALIDATION', 'ต้องยืนยันข้อปฏิบัติก่อนขึ้นพูด');
      const now = this.clock.now();
      const first = !me.confirmedAt && v.confirm;
      await tx.livePerson.update({
        where: { id: me.id },
        data: {
          handAt: v.up ? (me.handAt ?? now) : null,
          ...(first && { confirmedAt: now, consentVersion: first.version }),
        },
      });
      return !!first;
    });
    // A host who has just confirmed may speak from now on.
    if (confirmed) await this.sync.room(id);
    return { ok: true };
  }

  /** แจ้งผู้ดูแลห้อง (owner decision 8). The AuditLog row does not name who reported; no answer of this api does. */
  async report(actor: Actor, id: string, v: LiveReportInput) {
    const userId = memberId(actor);
    await this.prisma.$transaction(async (tx) => {
      this.inside(await this.lifecycle.lock(tx, id), await this.person(tx, id, userId));
      const target = await tx.livePerson.findFirst({ where: { id: v.person, roomId: id } });
      if (!target) throw new DomainError('NOT_FOUND', 'ไม่พบผู้นี้ในห้องแล้ว');
      if (target.userId === userId) throw new DomainError('FORBIDDEN', 'แจ้งตนเองไม่ได้');
      const about = { roomId: id, reporterId: userId, targetId: target.userId };
      if (await tx.liveReport.count({ where: { ...about, ackAt: null } })) return;
      const r = await tx.liveReport.create({ data: { ...about, reason: v.reason } });
      await this.audit.record(tx, {
        actor: SYSTEM,
        action: 'live.report',
        entityType: 'LiveRoom',
        entityId: id,
        meta: { reportId: r.id, reason: v.reason, target: target.userId, reporter: 'withheld' },
      });
    });
    return { ok: true };
  }

  /** What the page of the room shows, read every few seconds. Only for people the api let in. */
  async state(actor: Actor, id: string): Promise<LiveStateView> {
    const userId = memberId(actor);
    const known = await this.prisma.liveRoom.findUnique({
      where: { id },
      select: { status: true },
    });
    if (known?.status === 'LIVE') await this.sync.fresh(id);
    const room = await this.prisma.liveRoom.findUnique({
      where: { id },
      include: {
        people: {
          where: { present: true, removedAt: null },
          include: NAMED,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        },
      },
    });
    if (!room) throw notFound();
    const { status, openedAt } = room;
    const openFor = openedAt
      ? Math.floor(((room.endedAt ?? this.clock.now()).getTime() - openedAt.getTime()) / 1000)
      : 0;
    if (status !== 'LIVE')
      return { status, openFor, people: [], listeners: 0, me: null, host: null };
    const me = this.inside(room, await this.person(this.prisma, id, userId));
    const [hosts, speakers, listeners] = (['HOST', 'SPEAKER', 'LISTENER'] as const).map((s) =>
      room.people.filter((p) => p.seat === s),
    ) as [typeof room.people, typeof room.people, typeof room.people];
    return {
      status,
      openFor,
      people: [...hosts, ...speakers, ...listeners.slice(0, LIVE_PEOPLE_SHOWN)].map((p) => ({
        id: p.id,
        name: p.user.displayName,
        seat: p.seat,
        mic: p.micOn,
        hand: !!p.handAt,
      })),
      listeners: listeners.length,
      me: { id: me.id, seat: me.seat, hand: !!me.handAt, confirmed: !!me.confirmedAt },
      host: me.seat === 'HOST' ? await this.hostView(room, me, room.people) : null,
    };
  }

  private async hostView(
    room: LiveRoom,
    me: LivePerson,
    people: (LivePerson & { user: { displayName: string } })[],
  ): Promise<LiveHostView | null> {
    const [holders, invites, reports] = await Promise.all([
      this.actors.liveHosts(
        this.prisma,
        people.map((p) => p.userId),
      ),
      this.prisma.liveInvite.findMany({ where: { roomId: room.id, seat: 'SPEAKER' } }),
      this.prisma.liveReport.findMany({
        where: { roomId: room.id, ackAt: null },
        include: { target: { select: { displayName: true } } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    if (!holders.has(me.userId)) return null;
    const invited = new Set(invites.map((i) => i.userId));
    return {
      graceSeconds: this.live.graceSeconds,
      hands: people
        .filter((p) => p.handAt)
        .sort((a, b) => a.handAt!.getTime() - b.handAt!.getTime())
        .map((p) => ({
          id: p.id,
          name: p.user.displayName,
          at: p.handAt!.toISOString(),
          invited: invited.has(p.userId),
        })),
      reports: reports.map((r) => ({
        id: r.id,
        reason: r.reason,
        name: r.target.displayName,
        at: r.createdAt.toISOString(),
      })),
      others: people
        .filter((p) => p.id !== me.id && holders.has(p.userId))
        .map((p) => ({ id: p.id, name: p.user.displayName })),
    };
  }

  private person(db: Tx, roomId: string, userId: string) {
    return db.livePerson.findUnique({ where: { roomId_userId: { roomId, userId } } });
  }

  private inside(room: LiveRoom, me: LivePerson | null): LivePerson {
    if (room.status !== 'LIVE')
      throw new DomainError(
        'INVALID_TRANSITION',
        room.status === 'ENDED' ? 'ห้องนี้จบแล้ว' : 'ห้องนี้ยังไม่เปิด',
      );
    if (!me) throw new DomainError('FORBIDDEN', 'เข้าห้องก่อน');
    if (me.removedAt) throw new DomainError('FORBIDDEN', REMOVED);
    return me;
  }
}
