import { fundedPercent } from '@matchima/shared';
import { cn } from '@/lib/cn';

/** ProgressBar (components/ProgressBar): always paired with the amounts in text; bodhi when fully funded; no animation. */
export function ProgressBar({
  raised,
  target,
  size = 'sm',
  tone = 'auto',
  className,
}: {
  raised: number;
  target: number;
  size?: 'sm' | 'lg';
  /** auto: kasaya, bodhi when fully funded. green: always bodhi on a subtle track (give flow, boards UI-Web-Need / UI-Mobile-Give). */
  tone?: 'auto' | 'green';
  className?: string;
}) {
  const pct = fundedPercent(raised, target);
  const done = target > 0 && raised >= target;
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`ยอดร่วมบุญ ${pct}%`}
      className={cn(
        'overflow-hidden rounded-full',
        tone === 'green' ? 'bg-surface-subtle' : 'bg-line',
        size === 'lg' ? 'h-[10px]' : 'h-2',
        className,
      )}
    >
      <div
        className={cn('h-full rounded-full', tone === 'green' || done ? 'bg-bodhi' : 'bg-kasaya')}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
