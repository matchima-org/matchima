'use client';
import {
  LIVE_CONSENT_VERSION,
  type LiveHostActionInput,
  type LiveJoinView,
  type LiveReportInput,
  type LiveStateView,
} from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { live as t } from '@/i18n/th-live';
import { bff, BffError } from '@/lib/bff-client';
import { canListen, micMissing, RoomSound, SILENCE, type SoundNow } from '@/lib/live/sound';
import { onStage } from '@/lib/live/text';

/** How often the room is asked for again. A host sees raised hands sooner; what changes the sound asks at once. */
const EVERY_MS = { host: 3_000, other: 5_000 };
/** Spread of the questions a change sets off, so a full room does not ask in the same instant. */
const SPREAD_MS = 400;
/** After this a question counts as lost; the next one is not kept waiting behind it. */
const ANSWER_MS = 15_000;
/** A host who has just come in can be a moment ahead of the sound server's own list, which the api goes by. */
const OPEN_TRIES = 4;
const OPEN_AGAIN_MS = 500;
/** How long the server's page of a room that is over may take to come. After it this page says something itself. */
export const OVER_PAGE_MS = 8_000;

export type Out = 'removed' | 'elsewhere' | 'lost' | 'signedOut' | 'unsupported' | 'full';
export type Visit = { at: 'joining' } | { at: 'in' } | { at: 'out'; why: Out; message: string };

const words = (e: unknown) => (e instanceof BffError ? e.message : t.errors.generic);

type Me = NonNullable<LiveStateView['me']>;
/**
 * What the member reads when an answer differs from the one before it. `lowered`: they took their hand down themselves.
 * `broke`: the connection was gone in between, which costs the stage and the raised hand without any host's doing.
 */
function changed(was: Me, me: Me, lowered: boolean, broke: boolean): string | null {
  if (was.seat !== me.seat) {
    if (me.seat === 'SPEAKER') return t.status.allowed;
    if (me.seat === 'HOST') return t.status.handed;
    if (was.seat === 'HOST') return t.status.gave;
    return broke ? t.status.cut : t.status.down;
  }
  if (was.hand === me.hand) return null;
  if (me.hand) return t.status.raised;
  if (lowered) return null;
  return broke ? t.status.cut : t.status.declined;
}

/**
 * Being in one live room: comes in, asks the api who is where, plays the stage, and says why it ended. The api decides
 * everything; the sound only follows it (and the sound's own server holds the same rules for this member's pass).
 */
export function useLiveRoom(id: string, opening: boolean) {
  const router = useRouter();
  const [visit, setVisit] = useState<Visit>({ at: 'joining' });
  const [state, setState] = useState<LiveStateView | null>(null);
  const [now, setNow] = useState<SoundNow>(SILENCE);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [round, setRound] = useState(0);
  const sound = useRef<RoomSound | null>(null);
  const last = useRef<LiveStateView | null>(null);
  /** The hand goes down by the member's own press, so its going down says nothing about the host. */
  const lowered = useRef(false);
  /** The room has been open. Whoever comes in again only comes in. */
  const opened = useRef(!opening);
  const ask = useRef<() => Promise<void>>(() => Promise.resolve());

  /** One request at a time: a session is renewed by the first that finds it expired, and a renewal works only once. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const call = useCallback(
    <T>(path: string, init?: Parameters<typeof bff>[1]): Promise<T> => {
      const mine = queue.current.then(async () => {
        // not AbortSignal.timeout: Safari has it from 16 on, and older iPhones stay on 15
        const late = new AbortController();
        const timer = setTimeout(() => late.abort(), ANSWER_MS);
        try {
          return await bff<T>(`/live/rooms/${encodeURIComponent(id)}${path}`, {
            ...init,
            signal: late.signal,
          });
        } finally {
          clearTimeout(timer);
        }
      });
      queue.current = mine.catch(() => undefined);
      return mine;
    },
    [id],
  );

  useEffect(() => {
    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** The connection is gone right now, and has been gone since the last answer. */
    let weak = false;
    let broke = false;
    const end = (why: Out, message: string) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      sound.current?.leave();
      setNow(SILENCE);
      setVisit({ at: 'out', why, message });
    };
    /**
     * The page of a room that has ended comes from the server and takes the place of this one. Should it not come (no
     * connection for it, just now), this page says so and offers to try again: it never just stands still.
     */
    const ended = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      sound.current?.leave();
      router.refresh();
      timer = setTimeout(() => {
        setNow(SILENCE);
        setVisit({ at: 'out', why: 'lost', message: t.out.lost });
      }, OVER_PAGE_MS);
    };
    const failed = (e: unknown) => {
      if (!(e instanceof BffError)) return end('lost', t.out.lost);
      if (e.status === 401) return end('signedOut', t.out.signedOut);
      if (e.status === 403) return end('removed', e.message);
      // Every place was taken between the page and the press. The room is not over: they try again later.
      if (e.code === 'ROOM_FULL') return end('full', e.message);
      if (e.status === 404 || e.status === 409) return ended();
      end('lost', e.status === 503 ? e.message : t.out.lost);
    };

    const take = (s: LiveStateView) => {
      if (over) return;
      if (s.status !== 'LIVE') return ended();
      opened.current = true;
      const was = last.current?.me;
      const text = was && s.me && changed(was, s.me, lowered.current, broke);
      if (text) setNotice(text);
      // an answer that was on its way when they pressed still shows the hand
      if (!s.me?.hand) lowered.current = false;
      broke = weak;
      last.current = s;
      setState(s);
      sound.current?.hear(new Set(s.people.filter(onStage).map((p) => p.id)));
    };
    const plan = () => {
      clearTimeout(timer);
      if (!over)
        timer = setTimeout(() => void look(), last.current?.host ? EVERY_MS.host : EVERY_MS.other);
    };
    const look = async () => {
      if (over) return;
      try {
        take(await call<LiveStateView>('/state'));
      } catch (e) {
        // One lost answer is no reason to leave: the sound says when the connection is gone.
        if (e instanceof BffError && e.status !== 429 && e.status < 500) failed(e);
      }
      plan();
    };
    ask.current = look;
    const soon = () => {
      clearTimeout(timer);
      if (!over) timer = setTimeout(() => void look(), Math.random() * SPREAD_MS);
    };

    const enter = async () => {
      setVisit({ at: 'joining' });
      setNotice('');
      setError('');
      last.current = null;
      if (!canListen()) return end('unsupported', t.unsupported.title);
      const s = new RoomSound({
        change: (n) => {
          if (over) return;
          weak = n.reconnecting;
          broke ||= weak;
          setNow(n);
        },
        news: soon,
        muted: () => !over && setNotice(t.status.muted),
        end: (why) =>
          why === 'elsewhere'
            ? end('elsewhere', t.out.elsewhere)
            : // The api has the last word on why: sent away, closed, or neither.
              void call<LiveStateView>('/state').then(
                (x) => (x.status === 'LIVE' ? end('lost', t.out.lost) : ended()),
                failed,
              ),
      });
      sound.current = s;
      try {
        const pass = await call<LiveJoinView>('/join', { method: 'POST' });
        if (over) return;
        if (!pass.url) return end('lost', t.out.lost);
        await s.join(pass.url, pass.token);
        let start: LiveStateView;
        for (let tries = 1; ; tries += 1) {
          if (over) return;
          if (!opened.current)
            await call('/open', { method: 'POST' }).catch((e: unknown) => {
              // the other host of this room was faster, or the sound server does not list this one yet
              if (!(e instanceof BffError && e.status === 409)) throw e;
            });
          start = await call<LiveStateView>('/state');
          if (start.status !== 'SCHEDULED') break;
          if (tries === OPEN_TRIES) return end('lost', t.out.lost);
          await new Promise((r) => setTimeout(r, OPEN_AGAIN_MS));
        }
        take(start);
        if (over) return;
        setVisit({ at: 'in' });
        plan();
      } catch (e) {
        failed(e);
      }
    };
    // React mounts twice in development; the timer keeps the first, thrown-away mount from entering.
    const first = setTimeout(() => void enter(), 0);
    return () => {
      over = true;
      clearTimeout(first);
      clearTimeout(timer);
      sound.current?.leave();
    };
  }, [id, opening, round, call, router]);

  /** What was pressed and has no answer yet. A second press of the same is the same press. */
  const pressed = useRef(new Map<string, Promise<boolean>>());
  /** Something the member pressed: tells them when it did not work, and shows at once what it changed. */
  const act = useCallback(
    (path: string, json: unknown): Promise<boolean> => {
      const what = path + JSON.stringify(json);
      const same = pressed.current.get(what);
      if (same) return same;
      const work = async () => {
        setError('');
        setNotice('');
        try {
          await call(path, { json });
          return true;
        } catch (e) {
          setError(words(e));
          return false;
        } finally {
          await ask.current();
          pressed.current.delete(what);
        }
      };
      const mine = work();
      pressed.current.set(what, mine);
      return mine;
    },
    [call],
  );
  const confirm = {
    noClaims: true,
    noHealthAdvice: true,
    othersMayRecord: true,
    version: LIVE_CONSENT_VERSION,
  };

  return {
    visit,
    state,
    sound: now,
    notice,
    error,
    /** Said until the member is inside. */
    waiting: opening ? t.status.opening : t.status.joining,
    again: () => setRound((n) => n + 1),
    play: () => sound.current?.play(),
    /** `first`: with the three lines of MC-Live-Join, asked once in each room. */
    raise: (first: boolean) => act('/hand', { up: true, ...(first && { confirm }) }),
    lower: async () => {
      lowered.current = true;
      const ok = await act('/hand', { up: false });
      if (!ok) lowered.current = false;
      return ok;
    },
    /** A host does not raise a hand; they confirm the same lines before their microphone works. */
    confirmHost: () => act('/hand', { up: false, confirm }),
    mic: async (on: boolean, deviceId?: string) => {
      setError('');
      setNotice('');
      try {
        await sound.current?.mic(on, deviceId);
      } catch (e) {
        // the browser says why it gives no microphone; anything else is ours
        setError(
          !(e instanceof DOMException)
            ? t.errors.generic
            : micMissing(e)
              ? t.join.none
              : t.join.denied,
        );
      }
    },
    report: async (input: LiveReportInput) => {
      const ok = await act('/report', input);
      if (ok) setNotice(t.status.reported);
      return ok;
    },
    host: (input: LiveHostActionInput) => act('/host', input),
    acknowledge: (report: string) => act(`/reports/${encodeURIComponent(report)}/ack`, {}),
  };
}
export type LiveRoomNow = ReturnType<typeof useLiveRoom>;
