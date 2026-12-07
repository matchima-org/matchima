import type { SanghaNeedRow } from '@sahadhammika/shared';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { thaiDate } from '@/lib/format';

/** M2 timeline: sent → abbot endorsed → Verifier → published. */
export function StageTimeline({ n }: { n: SanghaNeedRow }) {
  const t = th.liff.requests;
  const steps: [string, string | null, boolean][] = [
    [t.timeline[0], n.submittedAt, !!n.submittedAt],
    [t.timeline[1], n.endorsedAt, !!n.endorsedAt],
    [t.timeline[2], n.verifiedAt ?? (n.endorsedAt ? t.reviewSla : null), !!n.verifiedAt],
    [t.timeline[3], n.verifiedAt, !!n.verifiedAt],
  ];
  return (
    <ol className="flex flex-col gap-2">
      {steps.map(([label, at, done], i) => (
        <li key={label} className="flex items-start gap-3 text-[14px]">
          <span
            aria-hidden="true"
            className={cn(
              'mt-[3px] h-4 w-4 shrink-0 rounded-full border-2',
              done
                ? 'border-bodhi bg-bodhi'
                : i > 0 && steps[i - 1]?.[2]
                  ? 'border-kasaya'
                  : 'border-line',
            )}
          />
          <span className="flex flex-col">
            <span className={done ? 'font-semibold' : 'text-ink-muted'}>{label}</span>
            {at && (
              <span className="text-[13px] text-ink-muted">
                {at.includes('T') ? thaiDate(at) : at}
              </span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}
