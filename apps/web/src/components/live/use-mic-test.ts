'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { micMissing } from '@/lib/live/sound';

export type MicState = 'idle' | 'asking' | 'on' | 'denied' | 'none';
/** Loud enough to be a voice and not the hum of a room, of 1. */
const HEARD = 0.06;
const LOOK_MS = 100;
/** How much of the sound a look sees: 170 ms at 48 kHz, more than lies between two looks, so a short word is not missed. */
const WINDOW = 8192;

/**
 * เลือกและทดสอบไมโครโฟน (MC-Live-Join). The sound only moves a bar on this page: it goes to nobody, is not played back and
 * is not kept. The microphone is let go when the test stops or the window closes.
 */
export function useMicTest() {
  const [state, setState] = useState<MicState>('idle');
  const [devices, setDevices] = useState<{ id: string; label: string }[]>([]);
  const [device, setDevice] = useState('');
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState(false);
  /** The microphone has worked at least once here. */
  const [tested, setTested] = useState(false);
  const running = useRef<(() => void) | null>(null);
  const turn = useRef(0);

  const stop = useCallback(() => {
    turn.current += 1;
    running.current?.();
    running.current = null;
    setLevel(0);
    setState((x) => (x === 'on' || x === 'asking' ? 'idle' : x));
  }, []);
  useEffect(() => stop, [stop]);

  const start = useCallback(
    async (id: string) => {
      stop();
      const mine = turn.current;
      setState('asking');
      setHeard(false);
      let release = () => undefined as void;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: id ? { deviceId: { exact: id } } : true,
        });
        release = () => stream.getTracks().forEach((x) => x.stop());
        // closed or pressed again while the browser was still asking
        if (mine !== turn.current) return release();
        const ctx = new AudioContext();
        // Safari starts it asleep when the browser had to ask first
        void ctx.resume();
        const ear = ctx.createAnalyser();
        ear.fftSize = WINDOW;
        ctx.createMediaStreamSource(stream).connect(ear);
        const wave = new Uint8Array(ear.fftSize);
        const timer = setInterval(() => {
          ear.getByteTimeDomainData(wave);
          const peak = wave.reduce((max, x) => Math.max(max, Math.abs(x - 128)), 0) / 128;
          setLevel(peak);
          if (peak > HEARD) setHeard(true);
        }, LOOK_MS);
        running.current = () => {
          clearInterval(timer);
          release();
          void ctx.close();
        };
        setState('on');
        setTested(true);
        setDevice(stream.getAudioTracks()[0]?.getSettings().deviceId ?? id);
        // names of the microphones are known only once one of them may be used
        const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (mine !== turn.current) return;
        setDevices(
          all
            .filter((x) => x.kind === 'audioinput')
            .map((x) => ({ id: x.deviceId, label: x.label })),
        );
      } catch (e) {
        release();
        if (mine === turn.current) setState(micMissing(e) ? 'none' : 'denied');
      }
    },
    [stop],
  );

  return {
    state,
    devices,
    device,
    level,
    heard,
    tested,
    start: () => start(device),
    choose: (id: string) => {
      setDevice(id);
      void start(id);
    },
    stop,
  };
}
