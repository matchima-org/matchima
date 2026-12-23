'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { bff, BffError } from '@/lib/bff-client';
import * as s from './styles';

const words = (e: unknown) => (e instanceof BffError ? e.message : t.errors.generic);

/** "ทำเครื่องหมายว่าอ่านแล้วทั้งหมด" (MC-Board-Notif). */
export function ReadAll({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <span className={s.row}>
      {error && (
        <span role="alert" className="text-[14px] text-alert">
          {error}
        </span>
      )}
      <button
        type="button"
        disabled={disabled || busy}
        onClick={async () => {
          setBusy(true);
          setError('');
          try {
            await bff('/me/board/notices/read', { method: 'POST' });
            router.refresh();
          } catch (e) {
            setError(words(e));
          } finally {
            setBusy(false);
          }
        }}
        className={s.btnGhostSm}
      >
        {t.mine.readAll}
      </button>
    </span>
  );
}

/** LINE messages are off until the member switches them on (owner decision 11). */
export function LineSwitch({ on: first, linked }: { on: boolean; linked: boolean }) {
  const [on, setOn] = useState(first);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <>
      <label className="flex items-start gap-[10px] text-[14px] leading-[1.6]">
        <input
          type="checkbox"
          checked={on}
          disabled={busy || (!linked && !on)}
          onChange={async (e) => {
            const next = e.target.checked;
            setOn(next);
            setBusy(true);
            setError('');
            try {
              await bff('/me/board/settings', { method: 'PATCH', json: { line: next } });
            } catch (err) {
              setOn(!next);
              setError(words(err));
            } finally {
              setBusy(false);
            }
          }}
          className="mt-[2px] h-5 w-5 flex-none accent-kasaya-deep"
        />
        <span>
          {t.mine.channels.line}
          {!linked && <span className="block text-ink-muted">{t.mine.channels.lineNone}</span>}
        </span>
      </label>
      {error && (
        <span role="alert" className="text-[14px] text-alert">
          {error}
        </span>
      )}
    </>
  );
}
