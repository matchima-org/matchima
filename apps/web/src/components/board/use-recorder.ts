'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { board as t } from '@/i18n/th-board';

const MB = 1024 * 1024;
/** What the api takes, best first: Chrome and Firefox make WebM, Safari makes MP4. */
const TYPES = [
  ['audio/webm;codecs=opus', 'webm'],
  ['audio/mp4', 'm4a'],
  ['audio/ogg;codecs=opus', 'ogg'],
] as const;

const pickType = () =>
  typeof MediaRecorder === 'undefined'
    ? null
    : (TYPES.find(([type]) => MediaRecorder.isTypeSupported(type)) ?? null);

/** Sound recorded in the browser (owner decision 6). It stops by itself at the owner's limit. */
export function useRecorder(
  limit: { maxMinutes: number; maxMb: number } | null,
  onDone: (file: File, seconds: number) => void,
) {
  const [seconds, setSeconds] = useState<number | null>(null);
  const [error, setError] = useState('');
  const rec = useRef<{ r: MediaRecorder; stream: MediaStream; keep: boolean } | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  const stop = useCallback((keep: boolean) => {
    const now = rec.current;
    if (!now) return;
    now.keep = keep;
    if (now.r.state !== 'inactive') now.r.stop();
  }, []);

  // closing the page or the form gives the microphone back
  useEffect(() => () => stop(false), [stop]);

  const start = async () => {
    if (!limit || rec.current) return;
    setError('');
    const type = pickType();
    if (!type || !navigator.mediaDevices?.getUserMedia) return setError(t.form.errors.mic);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setError(t.form.errors.mic);
    }
    const max = limit.maxMinutes * 60;
    // speech needs no more than 64 kbit/s; less when the longest sound would not fit the size limit
    const bits = Math.min(64_000, Math.floor((limit.maxMb * MB * 8 * 0.9) / max));
    const r = new MediaRecorder(stream, { mimeType: type[0], audioBitsPerSecond: bits });
    const parts: Blob[] = [];
    const began = Date.now();
    const elapsed = () => Math.min(max, (Date.now() - began) / 1000);
    const tick = setInterval(() => {
      setSeconds(elapsed());
      if (elapsed() >= max) stop(true);
    }, 250);
    rec.current = { r, stream, keep: false };
    r.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data);
    };
    r.onstop = () => {
      clearInterval(tick);
      stream.getTracks().forEach((x) => x.stop());
      const { keep } = rec.current!;
      rec.current = null;
      setSeconds(null);
      const length = Math.max(1, Math.round(elapsed()));
      if (keep && parts.length)
        done.current(
          new File(parts, `${t.form.recordName}.${type[1]}`, { type: type[0].split(';')[0] }),
          length,
        );
    };
    r.start(1000);
    setSeconds(0);
  };

  return { recording: seconds !== null, seconds: seconds ?? 0, error, start, stop };
}
