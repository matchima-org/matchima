import { forwardRef } from 'react';
import { cn } from '@/lib/cn';

/**
 * Form controls as drawn on the LIFF boards: bold 15px labels, inputs 50px tall, 10px radius, 16px text,
 * #8A8578 border. (components/ui/field.tsx keeps the 48px public-site look.)
 */
export function LField({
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
    <label
      className={cn(
        'flex min-w-0 flex-col gap-[6px] text-[15px] font-semibold text-ink',
        className,
      )}
    >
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

const control =
  'w-full min-w-0 rounded-[10px] border bg-surface px-[14px] text-[16px] font-normal leading-6 text-ink focus:border-kasaya-deep focus:outline focus:outline-[3px] focus:outline-kasaya-deep';

export const LInput = forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }
>(({ className, invalid, ...p }, ref) => (
  <input
    ref={ref}
    aria-invalid={invalid || undefined}
    className={cn(control, 'min-h-[50px]', invalid ? 'border-alert' : 'border-border', className)}
    {...p}
  />
));
LInput.displayName = 'LInput';

export const LSelect = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...p }, ref) => (
    <select ref={ref} className={cn(control, 'min-h-[50px] border-border', className)} {...p} />
  ),
);
LSelect.displayName = 'LSelect';

export const LTextarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...p }, ref) => (
  <textarea
    ref={ref}
    className={cn(control, 'resize-y border-border py-3 leading-[1.6]', className)}
    {...p}
  />
));
LTextarea.displayName = 'LTextarea';

/** Checkbox row: the box is 22px (28px with `large`, UI-T3-Endorse) and sits at the top of the label. */
export function LCheck({
  label,
  large,
  className,
  ...p
}: React.InputHTMLAttributes<HTMLInputElement> & { label: React.ReactNode; large?: boolean }) {
  return (
    <label
      className={cn(
        'flex min-h-touch items-start gap-[10px] leading-[1.6]',
        large ? 'text-[18px]' : 'text-[14px]',
        className,
      )}
    >
      <input
        type="checkbox"
        className={cn('shrink-0 accent-kasaya-deep', large ? 'h-7 w-7' : 'h-[22px] w-[22px]')}
        {...p}
      />
      {label}
    </label>
  );
}
