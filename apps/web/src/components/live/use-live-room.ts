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
import { canListen, RoomSound, SILENCE, type SoundNow } from '@/lib/live/sound';
import { onStage } from '@/lib/live/text';

/** How often the room is asked for again. A host sees raised hands sooner; what changes the sound asks at once. */
const EVERY_MS = { host: 3_000, other: 5_000 };
/** Spread of the questions a change sets off, so a full room does not ask in the same instant. */
const SPREAD_MS = 400;
/** After this a question counts as lost; the next one is not kept waiting behind it. */
const ANSWER_MS = 15_000;

export type Out = 'removed' | 'elsewhere' | 'lost' | 'signedOut' | 'unsupported';
export type Visit = { at: 'joining' } | { at: 'in' } | { at: 'out'; why: Out; message: string };

const words = (e: unknown) => (e instanceof BffError ? e.message : t.errors.generic);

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
  /** The hand went down by the member's own press, so its going down says nothing about the host. */
  const lowered = useRef(false);
  const ask = useRef<() => Promise<void>>(() => Promise.resolve());

  /** One request at a time: a session is renewed by the first that finds it expired, and a renewal works only once. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const call = useCallback(
    <T>(path: string, init?: Parameters<typeof bff>[1]): Promise<T> => {
      const mine = queue.current.then(() =>
        bff<T>(`/live/rooms/${encodeURIComponent(id)}${path}`, {
          ...init,
          signal: AbortSignal.timeout(ANSWER_MS),
        }),
      );
      queue.current = mine.catch(() => undefined);
      return mine;
    },
    [id],
  );

  useEffect(() => {
    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const end = (why: Out, message: string) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      sound.current?.leave();
      setNow(SILENCE);
      setVisit({ at: 'out', why, message });
    };
    /** The page of a room that has ended comes from the server. */
    const ended = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      sound.current?.leave();
      router.refresh();
    };
    const failed = (e: unknown) => {
      if (!(e instanceof BffError)) return end('lost', t.out.lost);
      if (e.status === 401) return end('signedOut', t.out.signedOut);
      if (e.status === 403) return end('removed', e.message);
      if (e.status === 404 || e.status === 409) return ended();
      end('lost', e.status === 503 ? e.message : t.out.lost);
    };

    const take = (s: LiveStateView) => {
      if (over) return;
      if (s.status !== 'LIVE') return ended();
      const was = last.current?.me;
      const me = s.me;
      if (was && me) {
        if (was.seat !== me.seat)
          setNotice(
            me.seat === 'SPEAKER'
              ? t.status.allowed
              : me.seat === 'HOST'
                ? t.status.handed
                : was.seat === 'HOST'
                  ? t.status.gave
                  : t.status.down,
          );
        else if (was.hand && !me.hand && !lowered.current) setNotice(t.status.declined);
      }
      lowered.current = false;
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
        change: (n) => !over && setNow(n),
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
        if (over) return;
        if (opening)
          await call('/open', { method: 'POST' }).catch((e: unknown) => {
            // the other host of this room was faster
            if (!(e instanceof BffError && e.status === 409)) throw e;
          });
        take(await call<LiveStateView>('/state'));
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
  const pressed = useRef(new Set<string>());
  /** Something the member pressed: tells them when it did not work, and shows at once what it changed. */
  const act = useCallback(
    async (path: string, json: unknown): Promise<boolean> => {
      const what = path + JSON.stringify(json);
      if (pressed.current.has(what)) return false;
      pressed.current.add(what);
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
    leave: () => sound.current?.leave(),
    play: () => sound.current?.play(),
    /** `first`: with the three lines of MC-Live-Join, asked once in each room. */
    raise: async (first: boolean) => {
      const ok = await act('/hand', { up: true, ...(first && { confirm }) });
      if (ok) setNotice(t.status.raised);
      return ok;
    },
    lower: () => {
      lowered.current = true;
      return act('/hand', { up: false });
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
        setError(e instanceof DOMException ? t.join.denied : t.errors.generic);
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
