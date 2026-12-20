'use client';
import { cn } from '@/lib/cn';

/** Segmented choice (buttons with aria-pressed), as in the LIFF designs. */
export function Seg<T extends string>({
  label,
  options,
  value,
  onChange,
  cols,
  hideLabel,
  minH,
  legendClass,
  round12,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T | null;
  onChange: (v: T) => void;
  cols?: number;
  /** Keep the legend for screen readers only (UI-T0-Onboard: the kind buttons sit straight under the heading). */
  hideLabel?: boolean;
  /** Button height in px (boards use 52 or 56). */
  minH?: 52 | 56;
  legendClass?: string;
  /** 12px corners and a 6px gap (UI-Mobile-MonkRequest urgency row). */
  round12?: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-[6px]">
      <legend
        className={cn('text-[16px] font-semibold', legendClass, hideLabel ? 'sr-only' : 'mb-[6px]')}
      >
        {label}
      </legend>
      <div
        className={cn('grid', round12 ? 'gap-[6px]' : 'gap-2')}
        style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}
      >
        {options.map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={cn(
              'border p-[6px] text-[15px]',
              round12 ? 'rounded-[12px]' : 'rounded-[10px]',
              minH === 52 ? 'min-h-[52px]' : 'min-h-[56px]',
              value === v
                ? 'border-2 border-kasaya-deep bg-surface-subtle font-semibold text-kasaya-deep'
                : 'border-border bg-surface text-ink',
            )}
          >
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
