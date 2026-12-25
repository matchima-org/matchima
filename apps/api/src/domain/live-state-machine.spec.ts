import { LIVE_PERSON_ACTIONS } from '@matchima/shared';
import type { Actor } from './actor';
import { DomainError } from './errors';
import {
  actsAsHost,
  doorShut,
  liveTransition,
  maySpeak,
  overMessage,
  placesOf,
  providerCap,
  roomFull,
  seatAction,
  UNOPENED_HOURS,
  type LiveDoor,
  type LiveEvent,
  type LiveSeatState,
  type LiveSnapshot,
} from './live-state-machine';

const now = new Date('2026-12-24T12:00:00Z');
const ago = (s: number) => new Date(now.getTime() - s * 1000);
const room = (over: Partial<LiveSnapshot> = {}): LiveSnapshot => ({
  id: 'r1',
  status: 'SCHEDULED',
  startsAt: ago(0),
  hostGoneAt: null,
  ...over,
});
const member: Actor = { kind: 'USER', userId: 'u1', memberships: [] };
const team: Actor = { kind: 'MODERATOR', userId: 'm1' };
const verifier: Actor = { kind: 'VERIFIER', userId: 'v1' };
const system: Actor = { kind: 'SYSTEM' };
const host = { host: true, inRoom: true };
const go = (
  r: LiveSnapshot,
  event: LiveEvent,
  actor: Actor,
  standing?: { host: boolean; inRoom: boolean },
) => liveTransition(r, event, actor, { now, graceSeconds: 60, standing });
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as DomainError).code;
  }
  return 'ok';
};

describe('live room status', () => {
  it('opens only for a host of the room who is already in it (owner decisions 1 and 2)', () => {
    expect(go(room(), 'OPEN', member, host)).toMatchObject({ from: 'SCHEDULED', to: 'LIVE' });
    expect(code(() => go(room(), 'OPEN', member, { host: true, inRoom: false }))).toBe(
      'INVALID_TRANSITION',
    );
    expect(code(() => go(room(), 'OPEN', member, { host: false, inRoom: true }))).toBe('FORBIDDEN');
    expect(code(() => go(room(), 'OPEN', member))).toBe('FORBIDDEN');
    for (const a of [team, verifier, system])
      expect(code(() => go(room(), 'OPEN', a, host))).toBe('FORBIDDEN');
  });
  it('closes by a host, and never opens again', () => {
    const live = room({ status: 'LIVE' });
    expect(go(live, 'CLOSE', member, host)).toMatchObject({
      to: 'ENDED',
      endReason: 'HOST_CLOSED',
    });
    expect(code(() => go(live, 'CLOSE', member, { host: false, inRoom: true }))).toBe('FORBIDDEN');
    expect(code(() => go(live, 'CLOSE', team))).toBe('FORBIDDEN');
    const ended = room({ status: 'ENDED' });
    for (const e of ['OPEN', 'CLOSE'] as const)
      expect(code(() => go(ended, e, member, host))).toBe('INVALID_TRANSITION');
    expect(code(() => go(ended, 'EDIT', team))).toBe('INVALID_TRANSITION');
  });
  it('closes by itself only after the grace has passed without a host', () => {
    const live = (gone: number | null) =>
      room({ status: 'LIVE', hostGoneAt: gone === null ? null : ago(gone) });
    expect(code(() => go(live(null), 'HOST_GONE', system))).toBe('INVALID_TRANSITION');
    expect(code(() => go(live(59), 'HOST_GONE', system))).toBe('INVALID_TRANSITION');
    expect(code(() => go(live(60), 'HOST_GONE', system))).toBe('INVALID_TRANSITION');
    expect(go(live(61), 'HOST_GONE', system)).toMatchObject({
      to: 'ENDED',
      endReason: 'HOST_ABSENT',
    });
    expect(code(() => go(live(61), 'HOST_GONE', member, host))).toBe('FORBIDDEN');
  });
  it('the team changes a room only while it is on the schedule', () => {
    expect(go(room(), 'EDIT', team).to).toBe('SCHEDULED');
    expect(code(() => go(room({ status: 'LIVE' }), 'EDIT', team))).toBe('INVALID_TRANSITION');
    for (const a of [member, verifier])
      expect(code(() => go(room(), 'EDIT', a, host))).toBe('FORBIDDEN');
  });
  it('a room nobody opened leaves the schedule after its time, not before', () => {
    const at = (h: number) => room({ startsAt: ago(h * 3600) });
    expect(code(() => go(at(UNOPENED_HOURS - 1), 'EXPIRE', system))).toBe('INVALID_TRANSITION');
    expect(go(at(UNOPENED_HOURS), 'EXPIRE', system)).toMatchObject({
      to: 'ENDED',
      endReason: 'NOT_OPENED',
    });
    expect(code(() => go(room({ status: 'LIVE' }), 'EXPIRE', system))).toBe('INVALID_TRANSITION');
  });
  // PO 2026-12-25 (MO-13-7): a room can be cancelled until it opens, by whoever may schedule one
  it('the team cancels a room until it opens, also one whose time has passed or that has no host', () => {
    for (const r of [room(), room({ startsAt: ago(3 * 3600) }), room({ startsAt: ago(-86_400) })])
      expect(go(r, 'CANCEL', team)).toEqual({
        event: 'CANCEL',
        from: 'SCHEDULED',
        to: 'ENDED',
        endReason: 'CANCELLED',
      });
  });
  it('nobody but the team cancels: not a host of the room, a Verifier, or the system', () => {
    for (const a of [member, verifier, system]) {
      expect(code(() => go(room(), 'CANCEL', a, host))).toBe('FORBIDDEN');
      // and they are not told whether there was anything to cancel
      expect(code(() => go(room({ status: 'LIVE' }), 'CANCEL', a, host))).toBe('FORBIDDEN');
    }
  });
  it('a room that is open or over cannot be cancelled', () => {
    expect(code(() => go(room({ status: 'LIVE' }), 'CANCEL', team))).toBe('INVALID_TRANSITION');
    for (const endReason of ['HOST_CLOSED', 'HOST_ABSENT', 'NOT_OPENED', 'CANCELLED'] as const)
      expect(code(() => go(room({ status: 'ENDED', endReason }), 'CANCEL', team))).toBe(
        'INVALID_TRANSITION',
      );
  });
  it('a cancelled room is over for good: nothing opens, changes or closes it, and it says why', () => {
    const cancelled = room({ status: 'ENDED', endReason: 'CANCELLED' });
    for (const e of ['OPEN', 'CLOSE'] as const)
      expect(code(() => go(cancelled, e, member, host))).toBe('INVALID_TRANSITION');
    expect(code(() => go(cancelled, 'EDIT', team))).toBe('INVALID_TRANSITION');
    for (const e of ['HOST_GONE', 'EXPIRE'] as const)
      expect(code(() => go(cancelled, e, system))).toBe('INVALID_TRANSITION');
    const said = (r: LiveSnapshot) => {
      try {
        go(r, 'OPEN', member, host);
      } catch (e) {
        return (e as DomainError).message;
      }
      return '';
    };
    expect(said(cancelled)).toBe('ห้องนี้ถูกยกเลิกแล้ว');
    expect(said(room({ status: 'ENDED', endReason: 'HOST_CLOSED' }))).toBe('ห้องนี้จบแล้ว');
    expect(overMessage({ endReason: null })).toBe('ห้องนี้จบแล้ว');
    expect(overMessage({})).toBe('ห้องนี้จบแล้ว');
  });
});

describe('seats in a live room', () => {
  const p = (over: Partial<LiveSeatState> = {}): LiveSeatState => ({
    id: 'p1',
    seat: 'LISTENER',
    present: true,
    handUp: false,
    confirmed: false,
    removed: false,
    holdsRole: false,
    ...over,
  });
  const h = p({ id: 'h1', seat: 'HOST', holdsRole: true });
  const asked = p({ handUp: true, confirmed: true });
  const speaker = p({ seat: 'SPEAKER', confirmed: true });

  it('a host lets a listener speak who raised a hand and confirmed the three lines', () => {
    expect(seatAction('ALLOW', h, asked)).toEqual({
      seat: 'SPEAKER',
      handUp: false,
      removed: false,
      mute: false,
    });
    for (const t of [
      p({ confirmed: true }),
      p({ handUp: true }),
      p({ handUp: true, confirmed: true, present: false }),
      speaker,
    ])
      expect(code(() => seatAction('ALLOW', h, t))).toBe('INVALID_TRANSITION');
  });
  it('only a host acts: not a listener, a speaker, someone who lost the role, left, or was sent out', () => {
    const notHosts = [
      null,
      p({ id: 'x' }),
      p({ id: 'x', seat: 'SPEAKER' }),
      p({ id: 'x', holdsRole: true }), // appointed, but sits here as a listener
      { ...h, holdsRole: false },
      { ...h, present: false },
      { ...h, removed: true },
    ];
    for (const who of notHosts) {
      expect(actsAsHost(who)).toBe(false);
      for (const action of LIVE_PERSON_ACTIONS)
        expect(code(() => seatAction(action, who, asked))).toBe('FORBIDDEN');
    }
    expect(actsAsHost(h)).toBe(true);
  });
  it('declining takes the hand down and changes nothing else', () => {
    expect(seatAction('DECLINE', h, asked)).toMatchObject({ seat: 'LISTENER', handUp: false });
    expect(code(() => seatAction('DECLINE', h, p()))).toBe('INVALID_TRANSITION');
  });
  it('mutes, brings down and sends out', () => {
    expect(seatAction('MUTE', h, speaker)).toMatchObject({ seat: 'SPEAKER', mute: true });
    expect(code(() => seatAction('MUTE', h, p()))).toBe('INVALID_TRANSITION');
    expect(seatAction('DOWN', h, speaker)).toMatchObject({ seat: 'LISTENER', removed: false });
    expect(seatAction('REMOVE', h, speaker)).toMatchObject({ seat: 'LISTENER', removed: true });
    expect(seatAction('REMOVE', h, asked)).toMatchObject({ removed: true, handUp: false });
    expect(code(() => seatAction('ALLOW', h, { ...asked, removed: true }))).toBe(
      'INVALID_TRANSITION',
    );
  });
  it('a host cannot bring down or send out another host', () => {
    const other = p({ id: 'h2', seat: 'HOST', holdsRole: true });
    for (const a of ['DOWN', 'REMOVE'] as const)
      expect(code(() => seatAction(a, h, other))).toBe('FORBIDDEN');
    expect(seatAction('MUTE', h, other).mute).toBe(true);
  });
  it('hands over only to someone in the room who holds the role', () => {
    expect(seatAction('HANDOVER', h, p({ holdsRole: true })).seat).toBe('HOST');
    expect(code(() => seatAction('HANDOVER', h, p()))).toBe('FORBIDDEN');
    expect(code(() => seatAction('HANDOVER', h, h))).toBe('INVALID_TRANSITION');
    expect(code(() => seatAction('HANDOVER', h, p({ holdsRole: true, present: false })))).toBe(
      'INVALID_TRANSITION',
    );
  });
  it('says who may send sound', () => {
    const ready = { ...h, confirmed: true };
    expect(maySpeak(speaker)).toBe(true);
    expect(maySpeak(ready)).toBe(true);
    expect(maySpeak(h)).toBe(false); // a host confirms the three lines too
    expect(maySpeak({ ...ready, holdsRole: false })).toBe(false);
    expect(maySpeak({ ...speaker, removed: true })).toBe(false);
    expect(maySpeak(asked)).toBe(false);
  });
});

/** PO 2026-12-25, MO-13-19: จำนวนผู้เข้าห้องสูงสุด. */
describe('the door of a live room', () => {
  const door = (over: Partial<LiveDoor> = {}): LiveDoor => ({
    named: false,
    inside: false,
    taken: 0,
    places: 3,
    ...over,
  });

  it('lets a listener in while a place is free, and not one more', () => {
    for (const taken of [0, 1, 2]) {
      expect(roomFull(door({ taken }))).toBe(false);
      expect(doorShut(door({ taken }))).toBe(false);
    }
    for (const taken of [3, 4, 50]) {
      expect(roomFull(door({ taken }))).toBe(true);
      expect(doorShut(door({ taken }))).toBe(true);
    }
  });
  it('a host of the room and a speaker the team invited always come in', () => {
    expect(doorShut(door({ taken: 3, named: true }))).toBe(false);
    expect(doorShut(door({ taken: 99, named: true }))).toBe(false);
  });
  it('whoever is in the room already is not kept out because it is full', () => {
    expect(doorShut(door({ taken: 3, inside: true }))).toBe(false);
    // more inside than the room takes, after the team gave it fewer places: still nobody is sent out
    expect(doorShut(door({ taken: 5, places: 2, inside: true }))).toBe(false);
    expect(doorShut(door({ taken: 5, places: 2 }))).toBe(true);
  });
  it('a room has the places the team gave it, never more than the number the owner set', () => {
    expect(placesOf(40, 100)).toBe(40);
    expect(placesOf(100, 100)).toBe(100);
    // no number of its own: the owner's
    expect(placesOf(null, 100)).toBe(100);
    // the owner lowered the number after the room was put on the schedule
    expect(placesOf(100, 60)).toBe(60);
    expect(placesOf(null, 1)).toBe(1);
  });
  it('the sound provider takes every listener and everyone the team named, and nobody beyond', () => {
    expect(providerCap(100, 0)).toBe(100);
    expect(providerCap(100, 4)).toBe(104);
    expect(providerCap(1, 1)).toBe(2);
  });
});
