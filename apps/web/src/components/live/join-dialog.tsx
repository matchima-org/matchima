'use client';
import { LIVE_SPEAK_CONFIRMATIONS, LIVE_TEXTS } from '@matchima/shared';
import { useId, useState } from 'react';
import { Sheet } from '@/components/board/sheet';
import * as s from '@/components/board/styles';
import { live as t } from '@/i18n/th-live';
import { cn } from '@/lib/cn';
import { hasMicrophone, inLine } from '@/lib/live/sound';
import { thaiNum } from '@/lib/thai-num';
import { OpenElsewhere } from './open-elsewhere';
import { useMicTest } from './use-mic-test';

/**
 * ก่อนขึ้นพูด (MC-Live-Join): the three lines, the microphone and its test, once per member in each room (owner decision
 * 6). A member raises a hand with it; a host turns their own microphone on.
 */
export function JoinDialog({
  open,
  onOpenChange,
  returnTo,
  host,
  error,
  onSend,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnTo: React.RefObject<HTMLElement | null>;
  host: boolean;
  /** What the api said when it refused. */
  error: string;
  /** With the microphone that was tested. */
  onSend: (deviceId: string) => Promise<void>;
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      returnTo={returnTo}
      title={t.join.title}
      lead={host ? t.join.leadHost : t.join.lead}
      close={t.join.close}
    >
      <JoinForm host={host} error={error} onSend={onSend} onCancel={() => onOpenChange(false)} />
    </Sheet>
  );
}

function JoinForm({
  host,
  error,
  onSend,
  onCancel,
}: {
  host: boolean;
  error: string;
  onSend: (deviceId: string) => Promise<void>;
  onCancel: () => void;
}) {
  const id = useId();
  const mic = useMicTest();
  const [ticks, setTicks] = useState<boolean[]>(LIVE_SPEAK_CONFIRMATIONS.map(() => false));
  const [missing, setMissing] = useState('');
  const [busy, setBusy] = useState(false);
  const usable = hasMicrophone();
  const on = mic.state === 'on';
  const trouble =
    mic.state === 'denied' ? t.join.denied : mic.state === 'none' ? t.join.none : null;
  const said =
    mic.state === 'asking'
      ? t.join.asking
      : mic.heard
        ? t.join.heard
        : mic.noMeter && !trouble
          ? t.join.noMeter
          : '';

  const send = async () => {
    if (busy) return;
    if (!ticks.every(Boolean)) return setMissing(t.join.tick);
    if (!mic.tested) return setMissing(t.join.testFirst);
    setMissing('');
    setBusy(true);
    mic.stop();
    await onSend(mic.device);
    setBusy(false);
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-[14px]"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      {LIVE_SPEAK_CONFIRMATIONS.map((line, i) => (
        <label key={line} className="flex items-start gap-[10px] text-[14px] leading-[1.6]">
          <input
            type="checkbox"
            checked={ticks[i]}
            onChange={(e) => {
              setTicks(ticks.map((x, j) => (j === i ? e.target.checked : x)));
              setMissing('');
            }}
            className="mt-[2px] h-5 w-5 flex-none accent-kasaya-deep"
          />
          {line}
        </label>
      ))}

      {usable ? (
        <div className="flex flex-col gap-2">
          <div className="flex min-h-[46px] flex-wrap items-center gap-x-2 rounded-[12px] border border-line bg-surface px-[14px] text-[14px] text-ink-muted focus-within:border-kasaya-deep">
            <label htmlFor={`${id}-mic`}>{t.join.mic}</label>
            <select
              id={`${id}-mic`}
              value={mic.device}
              onChange={(e) => mic.choose(e.target.value)}
              className="min-h-touch min-w-0 max-w-full flex-1 cursor-pointer truncate bg-surface text-ink"
            >
              {mic.devices.length ? (
                mic.devices.map((d, i) => (
                  <option key={d.id || i} value={d.id}>
                    {d.label || t.join.noName(thaiNum(i + 1))}
                  </option>
                ))
              ) : (
                <option value="">{t.join.own}</option>
              )}
            </select>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                setMissing('');
                if (on) mic.stop();
                else void mic.start();
              }}
              className="inline-flex min-h-touch items-center font-bold text-kasaya-deep hover:underline"
            >
              {on ? t.join.stop : t.join.test}
            </button>
          </div>
          {on && (
            <>
              <span
                aria-hidden="true"
                data-testid="mic-level"
                className="h-2 overflow-hidden rounded-full bg-surface-subtle"
              >
                <span
                  className="block h-full rounded-full bg-kasaya transition-[width] duration-100"
                  style={{ width: `${Math.min(100, Math.round(mic.level * 140))}%` }}
                />
              </span>
              <span className={s.meta}>{t.join.speak}</span>
            </>
          )}
          <span role="status" className={cn(said ? s.meta : 'sr-only')}>
            {said}
          </span>
          {trouble && (
            <span role="alert" className="text-[14px] text-alert">
              {trouble}
            </span>
          )}
        </div>
      ) : (
        <OpenElsewhere title={t.unsupported.mic} />
      )}
      {/* LINE's own browser may refuse the microphone without asking the member */}
      {usable && mic.state === 'denied' && inLine(navigator.userAgent) && (
        <OpenElsewhere title={t.unsupported.mic} />
      )}

      <p className={cn(s.meta, 'whitespace-pre-line')}>{LIVE_TEXTS.audioConsent}</p>
      {(missing || error) && (
        <span role="alert" className="text-[14px] text-alert">
          {missing || error}
        </span>
      )}
      <div className="flex flex-wrap justify-end gap-[10px]">
        <button type="button" onClick={onCancel} className={s.btnGhostSm}>
          {t.join.cancel}
        </button>
        <button type="submit" disabled={!usable || busy} aria-busy={busy} className={s.btnSm}>
          {host ? t.join.sendHost : t.join.send}
        </button>
      </div>
    </form>
  );
}
