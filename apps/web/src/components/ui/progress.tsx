import { fundedPercent } from '@sahadhammika/shared';
import { cn } from '@/lib/cn';

/** ProgressBar (components/ProgressBar): always paired with the amounts in text; bodhi when fully funded; no animation. */
export function ProgressBar({
  raised,
  target,
  size = 'sm',
  className,
}: {
  raised: number;
  target: number;
  size?: 'sm' | 'lg';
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
        'overflow-hidden rounded-full bg-line',
        size === 'lg' ? 'h-[10px]' : 'h-2',
        className,
      )}
    >
      <div
        className={cn('h-full rounded-full', done ? 'bg-bodhi' : 'bg-kasaya')}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
