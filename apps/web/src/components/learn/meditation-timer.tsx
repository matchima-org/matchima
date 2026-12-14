'use client';
import { useEffect, useRef, useState } from 'react';
import { site } from '@/i18n/th-site';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';

const t = site.timer;

/**
 * Seconds left as mm:ss. Arabic digits on the home card (OnlineHomeV3), Thai digits on the ปฏิบัติ
 * pages (PatipattiHome, PatipattiCourse show ๒๐:๐๐).
 */
export function formatClock(seconds: number, thai = false): string {
  const s = Math.max(0, Math.ceil(seconds));
  const out = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return thai ? thaiNum(out) : out;
}

/**
 * Meditation timer (home card + /patipatti/course). Runs only in the browser, stores nothing:
 * no history, no streaks, no scores (work order §3).
 */
export function MeditationTimer({
  options = [5, 15, 30],
  initial = 15,
  compact = false,
  onDark = false,
  thai = false,
}: {
  options?: number[];
  initial?: number;
  compact?: boolean;
  /** Inside the maroon hero card from 1024px up (PatipattiHome). */
  onDark?: boolean;
  /** Thai digits for the clock and the minute chips. */
  thai?: boolean;
}) {
  const [minutes, setMinutes] = useState(initial);
  const [left, setLeft] = useState(initial * 60);
  const [running, setRunning] = useState(false);
  const endAt = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const rest = ((endAt.current ?? Date.now()) - Date.now()) / 1000;
      setLeft(Math.max(0, rest));
      if (rest <= 0) setRunning(false);
    }, 250);
    return () => clearInterval(id);
  }, [running]);

  const choose = (m: number) => {
    setMinutes(m);
    setLeft(m * 60);
    setRunning(false);
  };
  const toggle = () => {
    if (running) {
      setRunning(false);
      return;
    }
    if (left <= 0) setLeft(minutes * 60);
    endAt.current = Date.now() + (left <= 0 ? minutes * 60 : left) * 1000;
    setRunning(true);
  };
  const started = left < minutes * 60;
  const done = left <= 0;

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label={t.choose} className="flex flex-wrap gap-2">
        {options.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={m === minutes}
            onClick={() => choose(m)}
            className={cn(
              'min-h-touch rounded-full border px-4 text-[15px] font-semibold',
              m === minutes
                ? 'border-kasaya-deep bg-kasaya-deep text-surface'
                : cn(
                    'border-border bg-surface text-ink',
                    onDark && 'lg:border-surface/40 lg:bg-surface/10 lg:text-surface',
                  ),
            )}
          >
            {t.minutes(thai ? thaiNum(String(m)) : String(m))}
          </button>
        ))}
      </div>
      {(!compact || started) && (
        <div className="flex flex-wrap items-center gap-3">
          <span
            aria-label={t.remaining}
            aria-live="off"
            className="min-w-[96px] font-sans text-[32px] font-semibold tabular-nums"
          >
            {formatClock(left, thai)}
          </span>
          <button
            type="button"
            onClick={toggle}
            className="min-h-touch rounded-full bg-kasaya-deep px-5 font-semibold text-surface"
          >
            {running ? t.pause : started && !done ? t.resume : t.start}
          </button>
          {started && (
            <button
              type="button"
              onClick={() => choose(minutes)}
              className="min-h-touch rounded-full border border-border bg-surface px-5 font-semibold text-ink"
            >
              {t.reset}
            </button>
          )}
          <span role="status" className="text-[14px] text-ink-muted">
            {done ? t.done : ''}
          </span>
        </div>
      )}
      {compact && !started && (
        <button
          type="button"
          onClick={toggle}
          className="min-h-touch self-start rounded-full bg-kasaya-deep px-5 font-semibold text-surface"
        >
          {t.start}
        </button>
      )}
    </div>
  );
}
