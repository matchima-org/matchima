import type { LiveEndReason, LivePersonAction, LiveRoomStatus, LiveSeat } from '@matchima/shared';
import type { Actor } from './actor';
import { DomainError } from './errors';

/**
 * The only place the status of a room of ห้องสนทนาสด, or anyone's seat in it, may change. Pure: no I/O.
 *
 *   SCHEDULED ─EDIT→ SCHEDULED        the team changes what is on the schedule
 *   SCHEDULED ─OPEN→ LIVE             a ผู้ดูแลห้อง of this room, once they are in it (owner decisions 1 and 2)
 *   LIVE ─CLOSE→ ENDED                a ผู้ดูแลห้อง who sits in the room as one
 *   LIVE ─HOST_GONE→ ENDED            by itself, no ผู้ดูแลห้อง there for longer than the grace (owner decision 2)
 *   SCHEDULED ─EXPIRE→ ENDED          by itself, nobody opened it long after its time
 *   SCHEDULED ─CANCEL→ ENDED          the team takes it off the schedule, until it opens (PO 2026-12-25, MO-13-7)
 *
 * ENDED is the end: a room never opens twice, and there is nothing to play back. A cancelled room is ENDED with the
 * reason CANCELLED, so it cannot open again either: the team schedules a new one.
 */
export type LiveEvent = 'EDIT' | 'OPEN' | 'CLOSE' | 'HOST_GONE' | 'EXPIRE' | 'CANCEL';

/** A room nobody opened leaves the schedule this long after its time. */
export const UNOPENED_HOURS = 12;

export interface LiveSnapshot {
  id: string;
  status: LiveRoomStatus;
  startsAt: Date;
  /** Since when no host has been in the room; null while one is there. */
  hostGoneAt: Date | null;
  /** Why it is over; only read to say the right thing about a room that is. */
  endReason?: LiveEndReason | null;
}

/** What someone is told who asks something of a room that is over. */
export const overMessage = (room: Pick<LiveSnapshot, 'endReason'>): string =>
  room.endReason === 'CANCELLED' ? 'ห้องนี้ถูกยกเลิกแล้ว' : 'ห้องนี้จบแล้ว';

/** What the api knows about the member who acts, in this room, at this moment. */
export interface LiveStanding {
  /** Holds the role ผู้ดูแลห้อง now, and is a host of this room. */
  host: boolean;
  /** The sound provider says they are in the room. */
  inRoom: boolean;
}

export interface LiveTransition {
  event: LiveEvent;
  from: LiveRoomStatus;
  to: LiveRoomStatus;
  endReason: LiveEndReason | null;
}

const FROM: Record<LiveEvent, LiveRoomStatus> = {
  EDIT: 'SCHEDULED',
  OPEN: 'SCHEDULED',
  CLOSE: 'LIVE',
  HOST_GONE: 'LIVE',
  EXPIRE: 'SCHEDULED',
  CANCEL: 'SCHEDULED',
};

const forbidden = (msg: string): never => {
  throw new DomainError('FORBIDDEN', msg);
};
const HOSTS_ONLY = 'เฉพาะผู้ดูแลห้องของห้องนี้';

/** Validates the event for this room and actor and returns the resulting status. Throws DomainError otherwise. */
export function liveTransition(
  room: LiveSnapshot,
  event: LiveEvent,
  actor: Actor,
  ctx: { now: Date; graceSeconds: number; standing?: LiveStanding },
): LiveTransition {
  const invalid = (msg: string): never => {
    throw new DomainError('INVALID_TRANSITION', msg, {
      roomId: room.id,
      status: room.status,
      event,
    });
  };
  switch (event) {
    // Whoever may put a room on the schedule may take it off.
    case 'EDIT':
    case 'CANCEL':
      if (actor.kind !== 'MODERATOR') forbidden('เฉพาะทีมงานในหลังบ้าน');
      break;
    case 'OPEN':
    case 'CLOSE':
      if (actor.kind !== 'USER' || !ctx.standing?.host) forbidden(HOSTS_ONLY);
      break;
    case 'HOST_GONE':
    case 'EXPIRE':
      if (actor.kind !== 'SYSTEM') forbidden('ระบบเท่านั้น');
      break;
  }
  if (room.status !== FROM[event])
    return invalid(
      room.status === 'ENDED'
        ? overMessage(room)
        : room.status === 'LIVE'
          ? 'ห้องนี้เปิดอยู่แล้ว'
          : 'ห้องนี้ยังไม่เปิด',
    );

  const to = (status: LiveRoomStatus, endReason: LiveEndReason | null = null): LiveTransition => ({
    event,
    from: room.status,
    to: status,
    endReason,
  });
  switch (event) {
    case 'EDIT':
      return to('SCHEDULED');
    case 'OPEN':
      if (!ctx.standing?.inRoom) return invalid('ผู้ดูแลห้องต้องเข้าห้องก่อน ห้องจึงเปิดได้');
      return to('LIVE');
    case 'CLOSE':
      return to('ENDED', 'HOST_CLOSED');
    case 'HOST_GONE': {
      const gone = room.hostGoneAt && ctx.now.getTime() - room.hostGoneAt.getTime();
      if (gone === null || gone <= ctx.graceSeconds * 1000) return invalid('ผู้ดูแลห้องยังไม่พ้นเวลา');
      return to('ENDED', 'HOST_ABSENT');
    }
    case 'EXPIRE':
      if (ctx.now.getTime() - room.startsAt.getTime() < UNOPENED_HOURS * 3600_000)
        return invalid('ยังไม่พ้นเวลาของห้อง');
      return to('ENDED', 'NOT_OPENED');
    case 'CANCEL':
      return to('ENDED', 'CANCELLED');
  }
}

/**
 * The door of a live room (PO 2026-12-25, MO-13-19). A room has so many places for listeners. Whoever the team named
 * for the room comes in whatever the count, and so does whoever holds a place already: nobody is sent out because a
 * room is full, and a second window is not a second place. Everyone else comes in while a place is free, also someone
 * who was inside, left, and comes back (MO-14-6). There is no waiting list: the answer is to try again later.
 */
export interface LiveDoor {
  /** Named by the team for this room: a host of it who holds the role now, or a speaker invited to it. */
  named: boolean;
  /** Holds a place already: in the room, or given a pass a moment ago. */
  inside: boolean;
  /**
   * Places taken: everyone who holds one and is not named. A listener a host lets speak for a while keeps theirs, so
   * the stage never makes the room bigger than the team set it.
   */
  taken: number;
  /** จำนวนผู้เข้าห้องสูงสุด of the room. */
  places: number;
}

/** ห้องเต็ม */
export const roomFull = (d: Pick<LiveDoor, 'taken' | 'places'>): boolean => d.taken >= d.places;

/** true = not let in, and told that the room is full. */
export const doorShut = (d: LiveDoor): boolean => !d.named && !d.inside && roomFull(d);

/**
 * How many places for listeners a room has. `own` is what the team gave this room; `limit` is the owner's number
 * (LIVE_ROOM_MAX_LISTENERS): what a room has when the team gave it none, and the most any room takes. A limit the owner
 * lowers later counts at once, for the rooms already on the schedule as well. No number is built in.
 */
export const placesOf = (own: number | null, limit: number): number =>
  Math.min(own ?? limit, limit);

/**
 * The most people the sound provider lets into the room at once: every place for a listener, and everyone the team
 * named for the room. The api never lets in more than that, so the provider never refuses anyone the api let in.
 */
export const providerCap = (places: number, named: number): number => places + named;

/** One person in a room, as the stage rules see them. */
export interface LiveSeatState {
  id: string;
  seat: LiveSeat;
  /** In the room now. */
  present: boolean;
  handUp: boolean;
  /** Confirmed the three lines in this room. */
  confirmed: boolean;
  removed: boolean;
  /** Holds the role ผู้ดูแลห้อง now. */
  holdsRole: boolean;
}

export interface SeatChange {
  seat: LiveSeat;
  handUp: boolean;
  removed: boolean;
  /** The provider turns the microphone off. */
  mute: boolean;
}

/** May this person act as a host of a live room? Checked for every action, so a role taken back counts at once. */
export const actsAsHost = (p: LiveSeatState | null): p is LiveSeatState =>
  !!p && p.seat === 'HOST' && p.holdsRole && p.present && !p.removed;

/**
 * What a ผู้ดูแลห้อง does to one person (owner decision 3). Nobody gets on the stage any other way: not by raising a
 * hand, not by having been invited, not by asking the provider. HANDOVER also takes the giver's own seat; see `giver`.
 */
export function seatAction(
  action: LivePersonAction,
  host: LiveSeatState | null,
  target: LiveSeatState,
): SeatChange {
  if (!actsAsHost(host)) return forbidden(HOSTS_ONLY);
  const invalid = (msg: string): never => {
    throw new DomainError('INVALID_TRANSITION', msg, { action, seat: target.seat });
  };
  const self = host.id === target.id;
  if (target.removed) return invalid('ถูกเชิญออกจากห้องแล้ว');
  const keep: SeatChange = {
    seat: target.seat,
    handUp: target.handUp,
    removed: false,
    mute: false,
  };
  switch (action) {
    case 'ALLOW':
      if (target.seat !== 'LISTENER') return invalid('อยู่บนเวทีแล้ว');
      if (!target.handUp) return invalid('เอามือลงแล้ว');
      if (!target.present) return invalid('ออกจากห้องไปแล้ว');
      if (!target.confirmed) return invalid('ยังไม่ได้ยืนยันข้อปฏิบัติก่อนขึ้นพูด');
      return { ...keep, seat: 'SPEAKER', handUp: false };
    case 'DECLINE':
      if (!target.handUp) return invalid('เอามือลงแล้ว');
      return { ...keep, handUp: false };
    case 'MUTE':
      if (target.seat === 'LISTENER') return invalid('ไม่ได้อยู่บนเวที');
      return { ...keep, mute: true };
    case 'DOWN':
      if (target.seat === 'HOST') return forbidden('เชิญผู้ดูแลห้องลงไม่ได้');
      if (target.seat === 'LISTENER') return invalid('ไม่ได้อยู่บนเวที');
      return { ...keep, seat: 'LISTENER', handUp: false };
    case 'REMOVE':
      if (target.seat === 'HOST') return forbidden('เชิญผู้ดูแลห้องออกไม่ได้');
      return { ...keep, seat: 'LISTENER', handUp: false, removed: true };
    case 'HANDOVER':
      if (self) return invalid('เลือกผู้ดูแลอีกคน');
      if (!target.present) return invalid('ผู้ดูแลที่เลือกไม่ได้อยู่ในห้อง');
      if (!target.holdsRole) return forbidden('ส่งต่อได้เฉพาะผู้ที่ได้รับแต่งตั้งเป็นผู้ดูแลห้อง');
      return { ...keep, seat: 'HOST', handUp: false };
  }
}

/** Whoever hands the room over sits down with the listeners; the room always keeps a host. */
export const giver: SeatChange = { seat: 'LISTENER', handUp: false, removed: false, mute: false };

/**
 * Who may send sound right now. The provider is brought in line with this, whatever it says itself. Everyone who speaks
 * has confirmed the three lines in this room first, a host as well (owner decision 6).
 */
export const maySpeak = (
  p: Pick<LiveSeatState, 'seat' | 'removed' | 'holdsRole' | 'confirmed'>,
): boolean =>
  !p.removed && p.confirmed && (p.seat === 'SPEAKER' || (p.seat === 'HOST' && p.holdsRole));
