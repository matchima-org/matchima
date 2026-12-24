import type { LiveStateView } from '@matchima/shared';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { live as t } from '@/i18n/th-live';
import type { SoundEvents } from '@/lib/live/sound';

const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => {
  const router = { refresh };
  return { useRouter: () => router };
});

const bff = vi.hoisted(() => vi.fn());
vi.mock('@/lib/bff-client', async (orig) => ({
  ...(await orig<typeof import('@/lib/bff-client')>()),
  bff,
}));
const sound = vi.hoisted(() => ({
  events: null as unknown,
  able: true,
  join: vi.fn((_url: string, _token: string) => Promise.resolve()),
  hear: vi.fn((_stage: ReadonlySet<string>) => undefined),
  leave: vi.fn(),
  mic: vi.fn((_on: boolean, _id?: string) => Promise.resolve()),
  play: vi.fn(() => Promise.resolve()),
}));
vi.mock('@/lib/live/sound', async (orig) => ({
  ...(await orig<typeof import('@/lib/live/sound')>()),
  canListen: () => sound.able,
  RoomSound: class {
    join = sound.join;
    hear = sound.hear;
    leave = sound.leave;
    mic = sound.mic;
    play = sound.play;
    constructor(events: SoundEvents) {
      sound.events = events;
    }
  },
}));

import { BffError } from '@/lib/bff-client';
import { useLiveRoom } from './use-live-room';

const events = () => sound.events as SoundEvents;
const state = (over: Partial<LiveStateView> = {}, me: object = {}): LiveStateView => ({
  status: 'LIVE',
  openFor: 60,
  people: [
    { id: 'h', name: 'ผู้ดูแล', seat: 'HOST', mic: true, hand: false },
    { id: 'me', name: 'ฉัน', seat: 'LISTENER', mic: false, hand: false },
  ],
  listeners: 1,
  me: { id: 'me', seat: 'LISTENER', hand: false, confirmed: false, ...me } as LiveStateView['me'],
  host: null,
  ...over,
});

describe('useLiveRoom', () => {
  let answer: LiveStateView | Error;
  let asked: string[];
  let atOnce: number;
  let most: number;
  /** Refusals of single calls, by what they ask. */
  let refuse: Record<string, Error>;

  beforeEach(() => {
    vi.useFakeTimers();
    answer = state();
    asked = [];
    refuse = {};
    atOnce = most = 0;
    sound.able = true;
    bff.mockImplementation(async (path: string, init?: { method?: string; json?: unknown }) => {
      const what = path.split('/').pop()!;
      asked.push(what);
      most = Math.max(most, ++atOnce);
      await new Promise((r) => setTimeout(r, 20));
      atOnce -= 1;
      if (refuse[what]) throw refuse[what];
      if (what === 'join') return { url: 'wss://sound.example.com', token: 'pass', me: 'me' };
      if (what !== 'state') return { ok: true, init };
      if (answer instanceof Error) throw answer;
      return answer;
    });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.useRealTimers();
  });
  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const enter = async (opening = false) => {
    const h = renderHook(() => useLiveRoom('r1', opening));
    await pass(200);
    return h;
  };

  it('comes in, plays the stage and asks again every few seconds', async () => {
    const h = await enter();
    expect(asked).toEqual(['join', 'state']);
    expect(sound.join).toHaveBeenCalledExactlyOnceWith('wss://sound.example.com', 'pass');
    expect([...sound.hear.mock.lastCall![0]]).toEqual(['h']);
    expect(h.result.current.visit).toEqual({ at: 'in' });
    await pass(5_100);
    expect(asked).toEqual(['join', 'state', 'state']);
  });

  it('sees raised hands sooner as a host', async () => {
    answer = state(
      { host: { graceSeconds: 60, hands: [], reports: [], others: [] } },
      { seat: 'HOST' },
    );
    await enter();
    await pass(3_100);
    expect(asked).toEqual(['join', 'state', 'state']);
  });

  it('opens the room from the inside, and does not mind that the other host was faster', async () => {
    refuse.open = new BffError(409, 'INVALID_TRANSITION', 'ห้องนี้เปิดอยู่แล้ว');
    const h = await enter(true);
    expect(asked).toEqual(['join', 'open', 'state']);
    expect(h.result.current.visit).toEqual({ at: 'in' });
  });

  it('never sends two requests at once: a session is renewed by one of them and lost by two', async () => {
    const h = await enter();
    await act(async () => {
      events().news();
      const all = [
        h.result.current.raise(true),
        h.result.current.report({ person: 'h', reason: 'OTHER' }),
      ];
      await vi.advanceTimersByTimeAsync(6_000);
      await Promise.all(all);
    });
    expect(asked).toEqual(expect.arrayContaining(['hand', 'state']));
    expect(most).toBe(1);
  });

  it('sends the three lines with the first hand only', async () => {
    const h = await enter();
    const raise = async (first: boolean) => {
      await act(async () => {
        const p = h.result.current.raise(first);
        await vi.advanceTimersByTimeAsync(200);
        await p;
      });
      return (
        bff.mock.calls.filter((c) => String(c[0]).endsWith('/hand')).at(-1)![1] as { json: unknown }
      ).json;
    };
    expect(await raise(true)).toEqual({
      up: true,
      confirm: {
        noClaims: true,
        noHealthAdvice: true,
        othersMayRecord: true,
        version: expect.any(String) as string,
      },
    });
    expect(h.result.current.notice).toBe(t.status.raised);
    expect(await raise(false)).toEqual({ up: true });
  });

  it('tells the member what the host decided', async () => {
    const h = await enter();
    const see = async (me: object, over: Partial<LiveStateView> = {}) => {
      answer = state(over, me);
      await pass(5_100);
      return h.result.current.notice;
    };
    expect(await see({ hand: true })).toBe('');
    expect(await see({ hand: false })).toBe(t.status.declined);
    expect(await see({ seat: 'SPEAKER' })).toBe(t.status.allowed);
    expect(await see({ seat: 'LISTENER' })).toBe(t.status.down);
    expect(await see({ seat: 'HOST' })).toBe(t.status.handed);
    expect(await see({ seat: 'LISTENER' })).toBe(t.status.gave);
    act(() => events().muted());
    expect(h.result.current.notice).toBe(t.status.muted);
  });

  it('does not blame the host for a hand the member took down', async () => {
    const h = await enter();
    answer = state({}, { hand: true });
    await pass(5_100);
    answer = state({}, { hand: false });
    await act(async () => {
      const p = h.result.current.lower();
      await vi.advanceTimersByTimeAsync(200);
      await p;
    });
    expect(h.result.current.notice).toBe('');
  });

  it('shows why a press did not work, and what stands there now', async () => {
    const h = await enter();
    refuse.hand = new BffError(409, 'INVALID_TRANSITION', 'คุณอยู่บนเวทีแล้ว');
    let ok = true;
    await act(async () => {
      const p = h.result.current.raise(false);
      await vi.advanceTimersByTimeAsync(200);
      ok = await p;
    });
    expect(ok).toBe(false);
    expect(h.result.current.error).toBe('คุณอยู่บนเวทีแล้ว');
    expect(asked.at(-1)).toBe('state');
  });

  it('asks the api at once about a voice it does not know', async () => {
    await enter();
    act(() => events().news());
    await pass(500);
    expect(asked).toEqual(['join', 'state', 'state']);
  });

  it('sent away: says so in the words of the api and stops asking', async () => {
    const h = await enter();
    answer = new BffError(403, 'FORBIDDEN', 'ผู้ดูแลห้องเชิญคุณออกจากห้องนี้แล้ว');
    act(() => events().end('removed'));
    await pass(100);
    expect(h.result.current.visit).toEqual({
      at: 'out',
      why: 'removed',
      message: 'ผู้ดูแลห้องเชิญคุณออกจากห้องนี้แล้ว',
    });
    const n = asked.length;
    await pass(60_000);
    expect(asked).toHaveLength(n);
    expect(sound.leave).toHaveBeenCalled();
  });

  it('a room that is over is drawn by the server', async () => {
    const h = await enter();
    answer = state({ status: 'ENDED', people: [], me: null });
    act(() => events().end('closed'));
    await pass(100);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(h.result.current.visit).toEqual({ at: 'in' });
  });

  it('another window took over: stops, without asking anything more', async () => {
    const h = await enter();
    act(() => events().end('elsewhere'));
    await pass(60_000);
    expect(h.result.current.visit).toMatchObject({ at: 'out', why: 'elsewhere' });
    expect(asked).toEqual(['join', 'state']);
  });

  it('connection gone: says so, and comes in again when asked', async () => {
    const h = await enter();
    act(() => events().end('lost'));
    await pass(100);
    expect(h.result.current.visit).toMatchObject({ at: 'out', why: 'lost', message: t.out.lost });
    act(() => h.result.current.again());
    await pass(200);
    expect(h.result.current.visit).toEqual({ at: 'in' });
    expect(sound.join).toHaveBeenCalledTimes(2);
  });

  it('stays through a lost answer or a busy api, and leaves when the session is gone', async () => {
    const h = await enter();
    for (const e of [
      new TypeError('offline'),
      new BffError(503, 'X', ''),
      new BffError(429, 'X', ''),
    ]) {
      answer = e;
      await pass(5_100);
      expect(h.result.current.visit).toEqual({ at: 'in' });
    }
    answer = new BffError(401, 'UNAUTHENTICATED', '');
    await pass(5_100);
    expect(h.result.current.visit).toMatchObject({ at: 'out', why: 'signedOut' });
  });

  it('a browser without live sound is told so before anything is asked', async () => {
    sound.able = false;
    const h = await enter();
    expect(h.result.current.visit).toMatchObject({ at: 'out', why: 'unsupported' });
    expect(asked).toEqual([]);
  });

  it('leaves with the page', async () => {
    const h = await enter();
    h.unmount();
    await pass(60_000);
    expect(sound.leave).toHaveBeenCalled();
    expect(asked).toEqual(['join', 'state']);
  });
});
