'use client';
import { useRef, useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { clock } from '@/lib/board/text';
import * as s from './styles';

const SPEEDS = [1, 1.25, 1.5, 2];

/** Sound of a post (MC-Board-Thread): play, position, speed. Nothing is loaded before play is pressed. */
export function AudioPlayer({
  src,
  name,
  seconds,
}: {
  src: string;
  name: string;
  seconds: number | null;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(seconds);
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState(false);
  const total = length ?? 0;

  const toggle = async () => {
    const a = audio.current;
    if (!a) return;
    if (!a.paused) return a.pause();
    setFailed(false);
    a.playbackRate = speed;
    try {
      await a.play();
    } catch (e) {
      // pressing pause before the sound has started is not a failure
      if (!(e instanceof DOMException && e.name === 'AbortError')) setFailed(true);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-[14px] rounded-[14px] border border-line bg-surface-subtle px-4 py-[14px]">
      {/* the poster's own words stand under the player as a transcript */}
      <audio
        ref={audio}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => {
          setPlaying(false);
          setFailed(true);
        }}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          // a sound recorded in the browser often carries no length of its own
          if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration);
        }}
      >
        <track kind="captions" />
      </audio>
      <button
        type="button"
        onClick={() => void toggle()}
        aria-label={`${playing ? t.thread.pause : t.thread.play}: ${name}`}
        className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-kasaya-deep text-surface"
      >
        <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d={playing ? 'M5 4h3.5v12H5zM11.5 4H15v12h-3.5z' : 'M6 4l11 6-11 6z'} />
        </svg>
      </button>
      <div className="flex min-w-0 flex-[1_1_150px] flex-col">
        <b className="break-words text-[14px] md:text-[15px]">{name}</b>
        {failed ? (
          <span role="alert" className="text-[13px] text-alert">
            {t.thread.soundError}
          </span>
        ) : (
          total > 0 && (
            <input
              type="range"
              aria-label={`${t.thread.seek}: ${name}`}
              aria-valuetext={`${clock(at)} / ${clock(total)}`}
              min={0}
              max={total}
              step={1}
              value={Math.min(at, total)}
              onChange={(e) => {
                const to = Number(e.target.value);
                setAt(to);
                if (audio.current) audio.current.currentTime = to;
              }}
              className="h-5 w-full cursor-pointer accent-kasaya"
            />
          )
        )}
      </div>
      <span className={`${s.meta} tabular-nums`}>
        {clock(at)}
        {total > 0 && ` / ${clock(total)}`}
      </span>
      <button
        type="button"
        aria-label={t.thread.speed(`${speed}x`)}
        onClick={() => {
          const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!;
          setSpeed(next);
          if (audio.current) audio.current.playbackRate = next;
        }}
        className={`${s.chip} relative after:absolute after:-inset-2 after:content-['']`}
      >
        {speed}x
      </button>
    </div>
  );
}
