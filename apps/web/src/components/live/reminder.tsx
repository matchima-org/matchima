'use client';
import { LIVE_TEXTS } from '@matchima/shared';
import Link from 'next/link';
import { useState } from 'react';
import * as s from '@/components/board/styles';
import { live as t } from '@/i18n/th-live';
import { bff, BffError } from '@/lib/bff-client';
import { loginHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';

/**
 * เตือนฉันเมื่อเปิดห้อง (owner decision 10): told on the web, and on LINE only after switching that on too. The consent
 * for LINE messages waits for the lawyer and stands beside the box that needs it.
 */
export function Reminder({
  id,
  title,
  first,
  member,
  next,
}: {
  id: string;
  title: string;
  first: { line: boolean } | null;
  member: boolean;
  /** Where a visitor comes back to after signing in. */
  next: string;
}) {
  const [mine, setMine] = useState(first);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!member)
    return (
      <Link href={loginHref(next)} prefetch={false} className={s.btnGhostSm}>
        {t.remind.ask}
        <span className="sr-only"> {title}</span>
      </Link>
    );

  const save = async (on: boolean, line = false) => {
    const was = mine;
    // the box shows what was pressed at once, and goes back when that could not be saved
    if (was && on) setMine({ line });
    setBusy(true);
    setError('');
    try {
      const r = await bff<{ reminder: { line: boolean } | null }>(
        `/live/rooms/${encodeURIComponent(id)}/remind`,
        { json: { on, line } },
      );
      setMine(r.reminder);
    } catch (e) {
      setMine(was);
      setError(
        e instanceof BffError ? (e.status === 401 ? t.out.signedOut : e.message) : t.errors.generic,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-1">
      {mine ? (
        <>
          <span className={cn(s.row, 'text-[14px]')}>
            <span role="status" className="font-bold text-bodhi">
              {t.remind.on}
            </span>
            <button
              type="button"
              disabled={busy}
              aria-label={`${t.remind.off} ${title}`}
              onClick={() => void save(false)}
              className={s.quiet}
            >
              {t.remind.off}
            </button>
          </span>
          <label className="flex min-h-touch items-center gap-[10px] text-[14px]">
            <input
              type="checkbox"
              checked={mine.line}
              disabled={busy}
              onChange={(e) => void save(true, e.target.checked)}
              className="h-5 w-5 flex-none accent-kasaya-deep"
            />
            {t.remind.line}
          </label>
          <span className={cn(s.meta, 'whitespace-pre-line')}>{LIVE_TEXTS.lineConsent}</span>
        </>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void save(true)}
          className={s.btnGhostSm}
        >
          {t.remind.ask}
          <span className="sr-only"> {title}</span>
        </button>
      )}
      {error && (
        <span role="alert" className="text-[14px] text-alert">
          {error}
        </span>
      )}
    </div>
  );
}
