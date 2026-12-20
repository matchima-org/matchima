import {
  NEED_CATEGORY_SHORT,
  fundedPercent,
  needStatusBadge,
  remainingSatang,
  type NeedCardView,
} from '@matchima/shared';
import Link from 'next/link';
import { th } from '@/i18n/th';
import { baht, daysLeft } from '@/lib/format';
import { Badge } from '../ui/badge';
import { ProgressBar } from '../ui/progress';

/**
 * Need card inside LIFF (UI-L1-Merit): no photo, meta "category · days left" with one badge (urgent = 7 days or
 * less, otherwise the open status). The public giving NeedCard keeps its photo and tax label.
 */
export function LiffNeedCard({ need, now }: { need: NeedCardView; now?: Date }) {
  const d = daysLeft(need.deadline, now);
  const pct = fundedPercent(need.raisedSatang, need.targetSatang);
  return (
    <Link
      href={`/giving/needs/${need.id}`}
      className="flex flex-col gap-2 rounded-[16px] border border-line bg-surface p-[14px] text-ink no-underline hover:text-ink focus-visible:outline-offset-4"
    >
      <div className="flex items-center justify-between gap-2 text-[13px]">
        <span className="text-ink-muted">
          {NEED_CATEGORY_SHORT[need.category]} · {th.card.daysLeft(d)}
        </span>
        <Badge tone="open">{d <= 7 ? th.liff.merit.urgent : needStatusBadge('OPEN').label}</Badge>
      </div>
      <h3 className="font-sans text-[16px] font-semibold leading-normal">{need.title}</h3>
      <span className="text-[13px] text-ink-muted">
        {need.templeName}
        {need.templeVerified && (
          <>
            {' · '}
            <span className="font-semibold text-bodhi">{th.card.verified}</span>
          </>
        )}
      </span>
      <ProgressBar raised={need.raisedSatang} target={need.targetSatang} />
      <div className="flex justify-between text-[14px]">
        <b>{th.card.remaining(baht(remainingSatang(need.raisedSatang, need.targetSatang)))}</b>
        <span className="text-ink-muted">{pct}%</span>
      </div>
    </Link>
  );
}
