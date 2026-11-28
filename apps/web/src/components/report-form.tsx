'use client';
import { REPORT_REASONS } from '@sahadhammika/shared';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';

export function ReportForm({
  targetType,
  targetId,
}: {
  targetType: 'NEED' | 'TEMPLE';
  targetId: string;
}) {
  const [reason, setReason] = useState<(typeof REPORT_REASONS)[number]>('FAKE_NEED');
  const [detail, setDetail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  if (state === 'done')
    return (
      <p
        role="status"
        className="rounded-lg border border-line bg-surface p-5 text-center font-semibold"
      >
        {th.report.done}
      </p>
    );
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setState('busy');
        setError(null);
        try {
          await bff('/reports', {
            json: { targetType, targetId, reason, detail: detail || undefined },
          });
          setState('done');
        } catch (err) {
          setError(err instanceof BffError ? err.message : th.errors.generic);
          setState('idle');
        }
      }}
    >
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-[14px] font-semibold">{th.report.reason}</legend>
        {REPORT_REASONS.map((r) => (
          <label key={r} className="flex min-h-touch items-center gap-[10px] text-[15px]">
            <input
              type="radio"
              name="reason"
              value={r}
              checked={reason === r}
              onChange={() => setReason(r)}
              className="h-5 w-5 accent-kasaya-deep"
            />
            {th.report.reasons[r]}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-[6px] text-[14px] font-semibold">
        {th.report.detail}
        <textarea
          value={detail}
          maxLength={1000}
          onChange={(e) => setDetail(e.target.value)}
          rows={4}
          className="rounded-md border border-border bg-surface p-3 text-[16px] font-normal"
        />
      </label>
      {error && (
        <p role="alert" className="text-alert">
          {error}
        </p>
      )}
      <button
        disabled={state === 'busy'}
        className="min-h-[52px] rounded-md bg-kasaya-deep text-[16px] font-semibold text-surface disabled:bg-line"
      >
        {th.report.send}
      </button>
    </form>
  );
}
