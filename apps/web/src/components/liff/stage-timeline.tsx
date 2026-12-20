import type { SanghaNeedRow } from '@matchima/shared';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { thaiDate } from '@/lib/format';

/** M2 timeline: sent → abbot endorsed → Verifier → published. Done = green dot, current = orange ring, pending = grey ring. */
export function StageTimeline({ n }: { n: SanghaNeedRow }) {
  const t = th.liff.requests;
  const steps: [string, string | null, boolean][] = [
    [t.timeline[0], n.submittedAt, !!n.submittedAt],
    [t.timeline[1], n.endorsedAt, !!n.endorsedAt],
    [t.timeline[2], n.verifiedAt ?? (n.endorsedAt ? t.reviewSla : null), !!n.verifiedAt],
    [t.timeline[3], n.verifiedAt, !!n.verifiedAt],
  ];
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {steps.map(([label, at, done], i) => {
        const current = !done && (i === 0 || !!steps[i - 1]?.[2]);
        return (
          <li key={label} className="flex items-start gap-3 pb-[14px] last:pb-0">
            <span
              aria-hidden="true"
              className={cn(
                'mt-[3px] box-border h-5 w-5 shrink-0 rounded-full',
                done
                  ? 'bg-bodhi'
                  : current
                    ? 'border-[3px] border-kasaya'
                    : 'border-2 border-border',
              )}
            />
            <div className={cn(!done && !current && 'text-ink-muted')}>
              <b className="text-[15px]">{label}</b>
              <div className="text-[13px] text-ink-muted">
                {at ? (at.includes('T') ? thaiDate(at) : at) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
