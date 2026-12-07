'use client';
import { cn } from '@/lib/cn';

/** Segmented choice (buttons with aria-pressed), as in the LIFF designs. */
export function Seg<T extends string>({
  label,
  options,
  value,
  onChange,
  cols,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T | null;
  onChange: (v: T) => void;
  cols?: number;
}) {
  return (
    <fieldset className="flex flex-col gap-[6px]">
      <legend className="mb-[6px] text-[14px] font-semibold">{label}</legend>
      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}
      >
        {options.map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={cn(
              'min-h-touch rounded-md border px-2 text-[15px]',
              value === v
                ? 'border-2 border-kasaya-deep bg-surface font-semibold text-kasaya-deep'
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
