import type { BadgeTone } from '@matchima/shared';
import { cn } from '@/lib/cn';

/**
 * Badge (components/Badge): the word carries the meaning. `verified` (bodhi fill) only after a Verifier decision
 * or accepted proof. Tax eligibility is a fact about the receiver, not a verification, so it uses `info` (bodhi-green outline, boards).
 */
const tones: Record<BadgeTone | 'info' | 'solidVerified', string> = {
  neutral: 'border-border text-ink bg-surface',
  open: 'border-kasaya-deep text-kasaya-deep bg-surface',
  verified: 'border-bodhi bg-bodhi text-surface',
  solidVerified: 'border-bodhi bg-bodhi text-surface',
  overdue: 'border-alert text-alert bg-surface',
  info: 'border-bodhi text-bodhi bg-surface',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: keyof typeof tones;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-sm border px-[10px] py-[2px] text-[13px] font-semibold leading-5',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
