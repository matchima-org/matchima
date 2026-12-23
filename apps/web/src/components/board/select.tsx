import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import * as s from './styles';

/** A native select with the boards' small caret in place of the browser's own arrow. */
export function Select({ className, box, ...props }: ComponentProps<'select'> & { box?: string }) {
  return (
    <span className={cn('relative block', box)}>
      <select {...props} className={cn(s.input, 'appearance-none truncate pr-9', className)} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-[14px] top-1/2 -translate-y-1/2 border-x-[5px] border-t-[5px] border-x-transparent border-t-ink-muted"
      />
    </span>
  );
}
