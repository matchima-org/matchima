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
 * Soft bell made in the browser (no file, no network): a sine tone with its overtone, fading over ~3 s.
 * Silent where Web Audio is missing.
 */
export function ringBell() {
  const AC =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  if (!AC) return;
  try {
    const ctx = new AC();
    const now = ctx.currentTime;
    for (const [hz, vol] of [
      [528, 0.25],
      [1056, 0.08],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 3);
    }
    setTimeout(() => void ctx.close(), 3500);
  } catch {
    // no sound is fine
  }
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
  bell = false,
  wide = false,
  allowCustom = true,
  boxed = false,
}: {
  options?: number[];
  initial?: number;
  compact?: boolean;
  /** Inside the maroon hero card from 1024px up (PatipattiHome). */
  onDark?: boolean;
  /** Thai digits for the clock and the minute chips. */
  thai?: boolean;
  /** Ring a bell at start and at the end (PatipattiHome: "มีเสียงระฆังเมื่อเริ่มและเมื่อครบเวลา"). */
  bell?: boolean;
  /** Full-width start button (PatipattiHome hero card). */
  wide?: boolean;
  /** "กำหนดเอง" chip (the course board has only the fixed chips). */
  allowCustom?: boolean;
  /** Clock in a ground-coloured 120px box, 45px bold (PatipattiCourse). */
  boxed?: boolean;
}) {
  const [minutes, setMinutes] = useState(initial);
  const [left, setLeft] = useState(initial * 60);
  const [running, setRunning] = useState(false);
  const [custom, setCustom] = useState(false);
  const endAt = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const rest = ((endAt.current ?? Date.now()) - Date.now()) / 1000;
      setLeft(Math.max(0, rest));
      if (rest <= 0) {
        setRunning(false);
        if (bell) ringBell();
      }
    }, 250);
    return () => clearInterval(id);
  }, [running, bell]);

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
    if (bell && (left <= 0 || left >= minutes * 60)) ringBell();
    endAt.current = Date.now() + (left <= 0 ? minutes * 60 : left) * 1000;
    setRunning(true);
  };
  const started = left < minutes * 60;
  const done = left <= 0;

  const chip = (on: boolean) =>
    cn(
      'min-h-touch rounded-full border text-[14px] md:text-[15px]',
      boxed ? 'px-[14px]' : 'px-[18px] font-bold',
      on
        ? 'border-kasaya-deep bg-kasaya-deep text-surface'
        : cn(
            'border-border bg-surface text-ink',
            onDark && 'md:border-surface/40 md:bg-surface/[.16] md:text-surface',
          ),
    );
  const chips = (
    <div role="radiogroup" aria-label={t.choose} className="flex flex-wrap gap-2">
      {options.map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={!custom && m === minutes}
          onClick={() => {
            setCustom(false);
            choose(m);
          }}
          className={chip(!custom && m === minutes)}
        >
          {t.minutes(thai ? thaiNum(String(m)) : String(m))}
        </button>
      ))}
      {!compact && allowCustom && (
        <button
          type="button"
          role="radio"
          aria-checked={custom}
          onClick={() => setCustom(true)}
          className={chip(custom)}
        >
          {t.custom}
        </button>
      )}
    </div>
  );
  const startButton = (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        'min-h-touch rounded-full bg-kasaya-deep px-5 text-[14px] font-bold text-surface md:text-[15px]',
        wide && !started ? 'min-h-12 w-full' : 'self-start',
        onDark && 'md:bg-brand-cream md:text-maroon-raised',
      )}
    >
      {running ? t.pause : started && !done ? t.resume : wide ? t.startLong : t.start}
    </button>
  );
  const reset = started && (
    <button
      type="button"
      onClick={() => choose(minutes)}
      className="min-h-touch rounded-full border border-border bg-surface px-5 font-semibold text-ink"
    >
      {t.reset}
    </button>
  );
  const clock = (
    <span
      aria-label={t.remaining}
      aria-live="off"
      className={cn(
        'font-sans tabular-nums',
        compact && 'min-w-[96px] text-[32px] font-semibold',
        !compact && !boxed && 'text-[30px] font-bold leading-[1.15] md:text-[38px]',
        !compact &&
          boxed &&
          'flex min-h-[120px] items-center justify-center rounded-[18px] bg-ground text-[45px] font-bold tracking-[.02em]',
      )}
    >
      {formatClock(left, thai)}
    </span>
  );
  const status = (
    <span role="status" className={cn('text-[14px]', onDark ? 'opacity-80' : 'text-ink-muted')}>
      {done ? t.done : ''}
    </span>
  );
  if (compact)
    return (
      <div className="flex flex-col gap-4">
        {chips}
        {started ? (
          <div className="flex flex-wrap items-center gap-3">
            {clock}
            {startButton}
            {reset}
            {status}
          </div>
        ) : (
          startButton
        )}
      </div>
    );
  const note = bell && (
    <span
      className={cn('text-[13px] text-ink-muted md:text-[14px]', onDark && 'md:text-surface/[.82]')}
    >
      {t.bellNote}
    </span>
  );
  return (
    <div className="flex flex-col gap-[14px]">
      {clock}
      {chips}
      {custom && (
        <label className="flex items-center gap-3 text-[15px] font-semibold">
          {t.customLabel}
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={180}
            value={minutes}
            onChange={(e) =>
              choose(Math.min(180, Math.max(1, Math.round(Number(e.target.value)) || 1)))
            }
            className="min-h-touch w-24 rounded-md border border-border bg-surface px-3 text-[17px] text-ink"
          />
        </label>
      )}
      {/* The bell line stands between the minutes and the button (PatipattiHome). */}
      {note}
      <div className="flex flex-wrap items-center gap-3">
        {startButton}
        {reset}
        {status}
      </div>
    </div>
  );
}
