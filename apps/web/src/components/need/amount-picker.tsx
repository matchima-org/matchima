'use client';
import { parseBahtToSatang } from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { baht } from '@/lib/format';

const PRESETS = [10_000, 30_000, 50_000];

/**
 * Amount selection (desktop sidebar of UI-Web-Need, step 1 of UI-Mobile-Give). Amounts are integer satang;
 * never more than the remaining amount ("Donations stop at target").
 */
export function AmountPicker({
  needId,
  remaining,
  initial,
  withRest = false,
  onChange,
  submitLabel,
  hint,
  revealCustom = false,
}: {
  needId: string;
  remaining: number;
  initial?: number;
  withRest?: boolean;
  onChange?: (satang: number | null) => void;
  submitLabel?: string;
  hint?: string;
  /** Give page (MC-Give / UI-Mobile-Give): pills from lg and the custom amount behind a "ระบุเอง" button.
   * Off (need page sidebar): squares with the custom field always shown. */
  revealCustom?: boolean;
}) {
  const router = useRouter();
  const presets = PRESETS.filter((p) => p <= remaining);
  const [amount, setAmount] = useState<number | null>(
    initial ?? (presets.includes(30_000) ? 30_000 : (presets[0] ?? remaining)),
  );
  const [custom, setCustom] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const pick = (v: number | null) => {
    setAmount(v);
    onChange?.(v);
  };
  const choices = [
    ...presets.map((p) => ({ v: p, label: baht(p) })),
    ...(withRest && remaining > 0 ? [{ v: remaining, label: th.give.rest }] : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div
        className={cn(
          'grid gap-2',
          choices.length >= 4 ? 'grid-cols-4' : 'grid-cols-3',
          revealCustom && 'lg:flex lg:flex-wrap lg:gap-[10px]',
        )}
      >
        {choices.map((c) => (
          <button
            key={c.label}
            type="button"
            aria-pressed={amount === c.v && !custom}
            onClick={() => {
              setCustom('');
              setError(null);
              pick(c.v);
            }}
            className={cn(
              'min-h-control rounded-[10px] font-semibold',
              revealCustom && 'lg:rounded-full lg:px-5',
              amount === c.v && !custom
                ? cn(
                    'border-2 border-kasaya-deep bg-surface-subtle text-kasaya-deep',
                    revealCustom && 'lg:border-kasaya-deep lg:bg-kasaya-deep lg:text-surface',
                  )
                : cn(
                    'border border-border bg-surface text-ink',
                    revealCustom && 'lg:border-[1.5px] lg:border-line',
                  ),
              c.label === th.give.rest && 'text-[14px] lg:text-[16px]',
            )}
          >
            {c.label}
          </button>
        ))}
        {revealCustom && (
          <button
            type="button"
            aria-expanded={customOpen}
            onClick={() => setCustomOpen((o) => !o)}
            className={cn(
              'min-h-control font-semibold max-lg:col-span-4 max-lg:min-h-touch max-lg:text-[14px] max-lg:text-kasaya-deep max-lg:underline',
              'lg:rounded-full lg:border-[1.5px] lg:bg-surface lg:px-5 lg:text-ink',
              customOpen || custom ? 'lg:border-kasaya-deep' : 'lg:border-line',
            )}
          >
            {th.give.customPill}
          </button>
        )}
      </div>
      <label
        className={cn(
          'flex flex-col gap-[6px] text-[14px] font-semibold',
          revealCustom && !customOpen && !custom && 'hidden',
        )}
      >
        {th.need.custom}
        <input
          inputMode="decimal"
          value={custom}
          placeholder={th.need.customHint}
          aria-invalid={!!error || undefined}
          onChange={(e) => {
            setCustom(e.target.value);
            const s = parseBahtToSatang(e.target.value);
            if (!e.target.value) {
              setError(null);
              return pick(presets[0] ?? null);
            }
            if (s === null || s <= 0) {
              setError(th.give.invalid);
              return pick(null);
            }
            if (s > remaining) {
              setError(`${th.need.customHint} (${baht(remaining)} บาท)`);
              return pick(null);
            }
            setError(null);
            pick(s);
          }}
          className={cn(
            'min-h-control rounded-[10px] border bg-surface px-[14px] text-[16px] font-normal',
            error ? 'border-alert' : 'border-border',
          )}
        />
        {error && <span className="text-[13px] font-normal text-alert">{error}</span>}
      </label>
      {submitLabel && (
        <>
          <button
            type="button"
            disabled={!amount}
            onClick={() => amount && router.push(`/giving/needs/${needId}/give?amount=${amount}`)}
            className="flex min-h-[52px] items-center justify-center rounded-[10px] bg-kasaya-deep text-[17px] font-semibold text-surface disabled:bg-line disabled:text-ink-muted"
          >
            {submitLabel}
          </button>
          {hint && <span className="text-center text-[13px] text-ink-muted">{hint}</span>}
        </>
      )}
    </div>
  );
}
