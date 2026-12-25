'use client';
import {
  BOARD_TEXT_LIMITS,
  BoardDecisionInput,
  type BoardDecisionKind,
  type BoardQueueRow,
} from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { board } from '@/i18n/th-board';
import { adminBff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';

const t = board.admin;
const btn =
  "relative min-h-[34px] rounded-[8px] px-3 text-[13px] font-semibold after:absolute after:-inset-y-[5px] after:inset-x-0 after:content-[''] disabled:opacity-50";

/** อนุมัติ · ขอให้แก้ · ซ่อน (MC-Admin-Board). Every one tells the poster and writes the Audit Log (api). */
export function DecisionForm({
  id,
  version,
  seen,
  state,
  after,
}: {
  id: string;
  version: number;
  /** What this page shows of the item, as the api's own word: a decision on a page that is no longer true is refused. */
  seen: string;
  state: BoardQueueRow['state'];
  after: string;
}) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);

  const decide = async (decision: BoardDecisionKind) => {
    const v = BoardDecisionInput.safeParse({
      decision,
      note: note.trim() || undefined,
      version,
      seen,
    });
    if (!v.success) {
      field.current?.focus();
      return setError(v.error.issues[0]!.message);
    }
    setBusy(true);
    setError('');
    try {
      await adminBff(`/admin/board/posts/${id}/decision`, { json: v.data });
      setNote('');
      router.push(after);
      router.refresh();
    } catch (e) {
      setError(e instanceof BffError ? e.message : board.errors.generic);
      // someone else decided first, a report came in, or the author changed the text: show what stands there now
      if (e instanceof BffError && e.status === 409) router.refresh();
    } finally {
      setBusy(false);
    }
  };
  const actions: [BoardDecisionKind, string, boolean][] = [
    ['APPROVE', t.approve, state === 'APPROVED'],
    ['REQUEST_CHANGES', t.requestChanges, false],
    ['HIDE', t.hide, state === 'HIDDEN'],
  ];
  return (
    <div className="flex flex-col gap-3">
      {state === 'TEMP_HIDDEN' && <p className="text-[13px] text-ink-muted">{t.tempHidden}</p>}
      <label className="flex flex-col gap-1 text-[13px] font-semibold">
        {t.note}
        <textarea
          ref={field}
          rows={2}
          value={note}
          maxLength={BOARD_TEXT_LIMITS.note}
          onChange={(e) => {
            setNote(e.target.value);
            setError('');
          }}
          className="w-full rounded-[8px] border border-border bg-surface px-[10px] py-2 text-[14px] font-normal"
        />
      </label>
      {error && (
        <p role="alert" className="text-[14px] text-alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-[6px]">
        {actions.map(([decision, label, off]) => (
          <button
            key={decision}
            type="button"
            disabled={busy || off}
            onClick={() => void decide(decision)}
            className={cn(
              btn,
              decision === 'APPROVE'
                ? 'bg-kasaya-deep text-surface'
                : 'border border-line bg-surface text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
