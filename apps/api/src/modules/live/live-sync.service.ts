import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import type { LivePerson, LiveRoom } from '@prisma/client';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { LIVE, type LiveConfig } from '../../config/live';
import { SYSTEM } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { maySpeak, UNOPENED_HOURS } from '../../domain/live-state-machine';
import { ActorService } from '../auth/actor.service';
import { LIVE_AUDIO, type LiveAudioProvider, type LiveSeen } from './audio/live-audio.provider';
import { LiveLifecycleService } from './live-lifecycle.service';
import { LiveNoticesService } from './live-notices.service';

/** Pages ask for the state every few seconds; the provider is asked at most this often on their behalf. */
const FRESH_MS = 1_000;

interface Orders {
  out: string[];
  speak: { id: string; on: boolean }[];
}

/**
 * Keeps the sound provider in line with the api, every two seconds for each live room (owner decisions 2 and 3).
 *
 * The provider says who is there; the api's own record says who may be there and who may speak. A pass or a right that
 * someone kept from earlier therefore works for two seconds at most: a self-hosted LiveKit does not cancel by itself
 * the passes it accepted, so whoever comes back with one is sent out, or loses the microphone, here. It also closes a
 * room that has had no host for too long.
 */
@Injectable()
export class LiveSyncService implements OnApplicationBootstrap {
  private readonly log = new Logger(LiveSyncService.name);
  private readonly running = new Map<string, Promise<void>>();
  private readonly waiting = new Map<string, Promise<void>>();
  private readonly doneAt = new Map<string, number>();
  /** Rooms that are over but whose sound could not be ended yet. */
  private readonly unclosed = new Set<string>();
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly actors: ActorService,
    private readonly lifecycle: LiveLifecycleService,
    private readonly notices: LiveNoticesService,
    @Inject(LIVE_AUDIO) private readonly audio: LiveAudioProvider,
    @Inject(LIVE) private readonly live: LiveConfig,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  @Interval('live-sync', 2_000)
  async tick() {
    if (!this.live.enabled || !this.env.JOBS_ENABLED || this.busy) return;
    this.busy = true;
    await this.safely(() => this.sweep());
    this.busy = false;
  }

  @Interval('live-tidy', 60_000)
  async tidyTick() {
    if (this.live.enabled && this.env.JOBS_ENABLED) await this.safely(() => this.tidy());
  }

  /**
   * What the process before this one still had to end at the provider was only in its memory (`unclosed`). So the first
   * tidy runs at the start and not a minute later. The start does not wait for it.
   */
  onApplicationBootstrap() {
    void this.tidyTick();
  }

  async sweep() {
    const open = await this.prisma.liveRoom.findMany({
      where: { status: 'LIVE' },
      select: { id: true },
    });
    await Promise.all([
      ...open.map((r) => this.safely(() => this.room(r.id))),
      ...[...this.unclosed].map((id) => this.shut(id)),
    ]);
  }

  /** Rooms nobody opened leave the schedule, and rooms that are over leave the provider, also after a restart. */
  async tidy() {
    const late = await this.prisma.liveRoom.findMany({
      where: {
        status: 'SCHEDULED',
        startsAt: { lte: new Date(this.clock.now().getTime() - UNOPENED_HOURS * 3600_000) },
      },
      select: { id: true },
    });
    for (const r of late)
      await this.safely(() =>
        this.prisma.$transaction(async (tx) => {
          const room = await this.lifecycle.lock(tx, r.id);
          if (room.status === 'SCHEDULED') await this.lifecycle.apply(tx, room, 'EXPIRE', SYSTEM);
        }),
      );
    // The notice of a cancelled room is shown until the time it was planned for, not longer.
    await this.safely(() => this.notices.forget());
    const over = await this.prisma.liveRoom.findMany({
      where: { id: { in: await this.audio.openRooms() }, status: 'ENDED' },
      select: { id: true },
    });
    for (const r of over) await this.shut(r.id);
  }

  /**
   * Brings one room in line. The run this returns starts after the call, so it knows of whatever was saved just before
   * it; calls that wait at the same time share one run.
   */
  room(id: string): Promise<void> {
    const waiting = this.waiting.get(id);
    if (waiting) return waiting;
    const run = (this.running.get(id) ?? Promise.resolve()).then(() => {
      this.waiting.delete(id);
      const now = this.reconcile(id);
      const settled = now
        .catch(() => undefined)
        .then(() => {
          this.doneAt.set(id, Date.now());
          if (this.running.get(id) === settled) this.running.delete(id);
        });
      this.running.set(id, settled);
      return now;
    });
    this.waiting.set(id, run);
    return run;
  }

  /** The same, for pages that ask often. */
  async fresh(id: string) {
    if (Date.now() - (this.doneAt.get(id) ?? 0) >= FRESH_MS) await this.safely(() => this.room(id));
  }

  /**
   * After the team changed how many a room on the schedule takes. The provider fixes that number when the room is made
   * there, so the room is taken away and made anew, with the number of the edit, when a host next comes in; a host who
   * was waiting inside comes in again. Tried once and not kept trying: by the time the provider answers again the room
   * may be open. A room that stays behind with the old number is made anew by the next host who finds it empty
   * (LiveKitProvider.openRoom).
   */
  async renew(id: string) {
    await this.safely(() => this.audio.closeRoom(id));
  }

  /** Ends the sound of a room that is over, and keeps trying while the provider does not answer. */
  async shut(id: string) {
    this.doneAt.delete(id);
    this.unclosed.add(id);
    await this.safely(async () => {
      await this.audio.closeRoom(id);
      this.unclosed.delete(id);
    });
  }

  private async reconcile(id: string) {
    let seen: LiveSeen[] | null = null;
    // Without an answer nobody can say that a host is there: the grace runs, and the room closes when it is over.
    await this.safely(async () => void (seen = await this.audio.people(id)));
    const orders = await this.prisma.$transaction(async (tx) => {
      const room = await this.lifecycle.lock(tx, id);
      if (room.status !== 'LIVE') return room.status === 'ENDED' ? 'shut' : null;
      const { hostThere, ...todo } = await this.compare(tx, room, seen);
      return (await this.watchHost(tx, room, hostThere)) ? 'shut' : todo;
    });
    if (orders === 'shut') return this.shut(id);
    // Taking away comes first.
    for (const person of orders?.out ?? []) await this.safely(() => this.audio.remove(id, person));
    for (const s of orders?.speak ?? [])
      await this.safely(() => this.audio.setSpeaker(id, s.id, s.on));
  }

  private async compare(tx: Tx, room: LiveRoom, seen: LiveSeen[] | null) {
    const orders: Orders & { hostThere: boolean } = { out: [], speak: [], hostThere: false };
    if (!seen) return orders;
    const now = this.clock.now();
    const rows = await tx.livePerson.findMany({ where: { roomId: room.id } });
    const holders = await this.actors.liveHosts(
      tx,
      rows.filter((r) => r.seat === 'HOST').map((r) => r.userId),
    );
    const welcome = new Set(rows.filter((r) => !r.removedAt).map((r) => r.id));
    const at = new Map(seen.map((s) => [s.id, s]));
    orders.out = seen.filter((s) => !welcome.has(s.id)).map((s) => s.id);
    for (const r of rows) {
      const s = r.removedAt ? undefined : at.get(r.id);
      const holdsRole = holders.has(r.userId);
      // A host whose role was taken back sits down. A speaker who leaves the room leaves the stage with it.
      const seat =
        (r.seat === 'HOST' && !holdsRole) || (r.seat === 'SPEAKER' && !s) ? 'LISTENER' : r.seat;
      const may = maySpeak({ seat, holdsRole, removed: !!r.removedAt, confirmed: !!r.confirmedAt });
      const next = {
        seat,
        present: !!s,
        micOn: !!s?.micOn && may,
        handAt: s ? r.handAt : null,
        seenAt: r.seenAt ?? (s ? now : null),
        // The pass has been used: from here on the place is held by being there, and is free the moment they leave.
        passAt: s ? null : r.passAt,
      } satisfies Partial<LivePerson>;
      if ((Object.keys(next) as (keyof typeof next)[]).some((k) => next[k] !== r[k]))
        await tx.livePerson.update({ where: { id: r.id }, data: next });
      if (s && s.canSpeak !== may) orders.speak.push({ id: r.id, on: may });
      if (s && seat === 'HOST') orders.hostThere = true;
    }
    orders.speak.sort((a, b) => Number(a.on) - Number(b.on));
    return orders;
  }

  /** true = the room had no host for longer than the grace and is now closed. */
  private async watchHost(tx: Tx, room: LiveRoom, hostThere: boolean): Promise<boolean> {
    const since = (hostGoneAt: Date | null) =>
      tx.liveRoom.update({ where: { id: room.id }, data: { hostGoneAt } });
    if (hostThere) {
      if (room.hostGoneAt) await since(null);
      return false;
    }
    const now = this.clock.now();
    if (!room.hostGoneAt) {
      await since(now);
      return false;
    }
    if (now.getTime() - room.hostGoneAt.getTime() <= this.live.graceSeconds * 1000) return false;
    await this.lifecycle.apply(tx, room, 'HOST_GONE', SYSTEM);
    return true;
  }

  /** Runs in the background or for someone who cannot help it: a failure is logged and tried again by the next sweep. */
  private async safely(fn: () => Promise<unknown>) {
    try {
      await fn();
    } catch (e) {
      // The message only, never the request: that one holds a key.
      this.log.warn(e instanceof Error ? `${e.name}: ${e.message}` : 'unknown error');
    }
  }
}

/** What someone who waits for the answer is told when the provider did not do it. */
export const soundFailed = () => new DomainError('UNAVAILABLE', 'ติดต่อระบบเสียงไม่ได้ กรุณาลองใหม่อีกครั้ง');

/** For someone who waits for the answer: the provider did not do it, try again. */
export async function sound<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch {
    throw soundFailed();
  }
}
