import {
  NEED_CATEGORY_SHORT,
  TAX_BADGE,
  needStatusBadge,
  type NeedCardView,
} from '@matchima/shared';
import Link from 'next/link';
import { th } from '@/i18n/th';
import { baht, daysLeft } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Badge } from '../ui/badge';
import { Photo } from '../ui/photo';
import { ProgressBar } from '../ui/progress';
import { fundedPercent, remainingSatang } from '@matchima/shared';

/**
 * NeedCard (components/NeedCard): whole card is one link. Fixed order: meta (type · province · time left) → title →
 * temple + verification → progress → remaining. Tax badge only when the receiver is e-Donation enrolled (C7).
 */
export function NeedCard({
  need,
  now,
  compact = false,
}: {
  need: NeedCardView;
  now?: Date;
  /** Temple page (boards UI-Web-Temple / UI-M-Temple): the temple is the page subject, so the meta line is
   * "category · time left" and, below lg, the card has no photo. */
  compact?: boolean;
}) {
  const d = daysLeft(need.deadline, now);
  const pct = fundedPercent(need.raisedSatang, need.targetSatang);
  return (
    <Link
      href={`/giving/needs/${need.id}`}
      className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface text-ink no-underline hover:text-ink focus-visible:outline-offset-4"
    >
      <Photo
        src={need.photoUrl}
        alt=""
        label={th.card.photo}
        className={cn('h-[144px] lg:h-[204px]', compact && 'max-lg:hidden')}
        sizes="(min-width: 1024px) 380px, (min-width: 640px) 340px, 100vw"
      />
      <div className="flex flex-col gap-2 p-[14px] lg:p-[18px]">
        <div className="flex items-center justify-between gap-2 text-[13px]">
          <span className="text-ink-muted">
            {NEED_CATEGORY_SHORT[need.category]} · {compact ? th.card.daysLeft(d) : need.province}
          </span>
          {/* One badge slot (boards). Temple page: e-Donation label (C7: only when the receiver is enrolled) or the
              "open" status. Elsewhere: urgency (7 days or less) wins, then the e-Donation label, then days left. */}
          {compact ? (
            need.taxDeductible ? (
              <Badge tone="info">{TAX_BADGE}</Badge>
            ) : (
              <Badge tone="open">{needStatusBadge('OPEN').label}</Badge>
            )
          ) : d <= 7 ? (
            <Badge tone="open">{th.card.daysLeft(d)}</Badge>
          ) : need.taxDeductible ? (
            <Badge tone="info">{TAX_BADGE}</Badge>
          ) : (
            <Badge tone="neutral">{th.card.daysLeft(d)}</Badge>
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
