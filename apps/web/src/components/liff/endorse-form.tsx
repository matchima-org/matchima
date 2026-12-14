'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';
import { Checkbox, Field } from '../ui/field';
import { Notice, primaryCls, secondaryCls, StickyBar } from './frame';

const t = th.liff.endorse;
/** Version of the endorsement statement shown; the final wording is pending the monk advisor (DECISIONS_PENDING P6-4). */
const STATEMENT_VERSION = 'v1-draft';

/** UI-T3-Endorse actions. ENDORSE goes through the api state machine (SM); return/decline need a note to the writer. */
export function EndorseForm({ needId }: { needId: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [mode, setMode] = useState<'RETURN' | 'DECLINE' | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: 'ENDORSE' | 'RETURN' | 'DECLINE') {
    setBusy(true);
    setError(null);
    try {
      await bff(`/sangha/needs/${needId}/endorsement`, {
        json: { decision, note: note.trim() || undefined, statementVersion: STATEMENT_VERSION },
      });
      router.push('/liff/temple/endorse');
      router.refresh();
    } catch (e) {
      setError(e instanceof BffError ? e.message : th.errors.generic);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Checkbox
        label={t.confirm}
        checked={confirm}
        onChange={(e) => setConfirm(e.target.checked)}
      />
      <span className="text-[13px] text-ink-muted">{t.statementNote}</span>
      <StickyBar>
        {error && <Notice tone="alert">{error}</Notice>}
        <button
          type="button"
          disabled={!confirm || busy}
          onClick={() => decide('ENDORSE')}
          className={primaryCls}
        >
          {t.endorse}
        </button>
        {mode ? (
          <div className="flex flex-col gap-2">
            <Field label={t.note}>
              <textarea
                rows={3}
                value={note}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
                className="rounded-md border border-border bg-surface p-3 text-[16px] font-normal"
              />
            </Field>
            <button
              type="button"
              disabled={!note.trim() || busy}
              onClick={() => decide(mode)}
              className={secondaryCls}
            >
              {mode === 'RETURN' ? t.ret : t.decline}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setMode('RETURN')} className={secondaryCls}>
              {t.ret}
            </button>
            <button type="button" onClick={() => setMode('DECLINE')} className={secondaryCls}>
              {t.decline}
            </button>
          </div>
        )}
      </StickyBar>
    </div>
  );
}
