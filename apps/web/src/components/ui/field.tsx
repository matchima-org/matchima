import { forwardRef } from 'react';
import { cn } from '@/lib/cn';

/** Input (components/Input): visible label above, 48px, 16px text; hints say what to do. */
export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('flex flex-col gap-[6px] text-[14px] font-semibold text-ink', className)}>
      {label}
      {children}
      {(error || hint) && (
        <span className={cn('text-[13px] font-normal', error ? 'text-alert' : 'text-ink-muted')}>
          {error ?? hint}
        </span>
      )}
    </label>
  );
}

export const Input = forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }
>(({ className, invalid, ...p }, ref) => (
  <input
    ref={ref}
    aria-invalid={invalid || undefined}
    className={cn(
      'min-h-control w-full rounded-md border bg-surface px-[14px] text-[16px] font-normal leading-6 text-ink focus:border-kasaya-deep focus:outline focus:outline-[3px] focus:outline-kasaya-deep',
      invalid ? 'border-alert' : 'border-border',
      className,
    )}
    {...p}
  />
));
Input.displayName = 'Input';

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...p }, ref) => (
    <select
      ref={ref}
      className={cn(
        'min-h-touch rounded-md border border-border bg-surface px-3 text-[15px] font-normal text-ink',
        className,
      )}
      {...p}
    />
  ),
);
Select.displayName = 'Select';

export function Checkbox({
  label,
  className,
  ...p
}: React.InputHTMLAttributes<HTMLInputElement> & { label: React.ReactNode }) {
  return (
    <label
      className={cn('flex min-h-touch items-center gap-[10px] text-[15px] lg:min-h-9', className)}
    >
      <input
        type="checkbox"
        className="h-[22px] w-[22px] shrink-0 accent-kasaya-deep lg:h-5 lg:w-5"
        {...p}
      />
      {label}
    </label>
  );
}
