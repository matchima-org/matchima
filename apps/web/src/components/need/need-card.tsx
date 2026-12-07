import { NEED_CATEGORY_SHORT, TAX_BADGE, type NeedCardView } from '@sahadhammika/shared';
import Link from 'next/link';
import { th } from '@/i18n/th';
import { baht, daysLeft } from '@/lib/format';
import { Badge } from '../ui/badge';
import { Photo } from '../ui/photo';
import { ProgressBar } from '../ui/progress';
import { fundedPercent, remainingSatang } from '@sahadhammika/shared';

/**
 * NeedCard (components/NeedCard): whole card is one link. Fixed order: meta (type · province · time left) → title →
 * temple + verification → progress → remaining. Tax badge only when the receiver is e-Donation enrolled (C7).
 */
export function NeedCard({ need, now }: { need: NeedCardView; now?: Date }) {
  const d = daysLeft(need.deadline, now);
  const pct = fundedPercent(need.raisedSatang, need.targetSatang);
  return (
    <Link
      href={`/needs/${need.id}`}
      className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface text-ink no-underline hover:text-ink focus-visible:outline-offset-4"
    >
      <Photo
        src={need.photoUrl}
        alt=""
        label={th.card.photo}
        className="h-[120px] lg:h-[180px]"
        sizes="(min-width: 1024px) 380px, (min-width: 640px) 340px, 100vw"
      />
      <div className="flex flex-col gap-2 p-[14px] lg:p-[18px]">
        <div className="flex items-center justify-between gap-2 text-[13px]">
          <span className="text-ink-muted">
            {NEED_CATEGORY_SHORT[need.category]} · {need.province}
          </span>
          {need.taxDeductible ? (
            <Badge tone="info">{TAX_BADGE}</Badge>
          ) : (
            <Badge tone={d <= 7 ? 'open' : 'neutral'}>{th.card.daysLeft(d)}</Badge>
          )}
        </div>
        <h3 className="font-sans text-[16px] font-semibold leading-snug lg:text-[18px]">
          {need.title}
        </h3>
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
      </div>
    </Link>
  );
}
