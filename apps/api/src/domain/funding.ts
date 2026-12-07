import {
  formatBaht,
  remainingSatang,
  type NeedStatus,
  type NeedType,
  type PolicyConfig,
} from '@sahadhammika/shared';
import { DomainError } from './errors';
import { ACCEPTS_DONATIONS } from './need-state-machine';

export interface DonationRow {
  donorId: string;
  amountSatang: number;
}

/** Net confirmed amount: contributions plus signed adjustments. Integer satang only. */
export function netRaised(rows: readonly DonationRow[]): number {
  let sum = 0;
  for (const r of rows) {
    if (!Number.isSafeInteger(r.amountSatang))
      throw new RangeError('amount must be integer satang');
    sum += r.amountSatang;
  }
  return sum;
}

/** Donors whose net contribution is positive. */
export function donorCount(rows: readonly DonationRow[]): number {
  const per = new Map<string, number>();
  for (const r of rows) per.set(r.donorId, (per.get(r.donorId) ?? 0) + r.amountSatang);
  return [...per.values()].filter((v) => v > 0).length;
}

export interface GiveTarget {
  status: NeedStatus;
  type: NeedType;
  targetSatang: number;
  pausedAt: Date | null;
  deadline: Date;
  templeStatus: string;
}

/** Validates a donor's intended amount before showing the receiver's QR. Friendly Thai messages. */
export function assertCanGive(
  need: GiveTarget,
  raised: number,
  amountSatang: number,
  policy: PolicyConfig,
  now: Date,
) {
  if (!Number.isSafeInteger(amountSatang) || amountSatang <= 0)
    throw new DomainError('VALIDATION', 'ระบุจำนวนเงิน');
  if (need.type === 'SERVICE') throw new DomainError('DONATIONS_CLOSED', 'รายการบริการ ยังไม่รับปัจจัย');
  if (need.status === 'FUNDED' || need.status === 'FULFILLED' || need.status === 'CLOSED')
    throw new DomainError('DONATIONS_CLOSED', 'รายการนี้ครบยอดแล้ว อนุโมทนาบุญกับทุกท่าน');
  if (!ACCEPTS_DONATIONS.includes(need.status) || need.deadline.getTime() <= now.getTime())
    throw new DomainError('DONATIONS_CLOSED', 'รายการนี้ปิดรับแล้ว');
  if (need.templeStatus !== 'VERIFIED' || need.pausedAt)
    throw new DomainError('DONATIONS_CLOSED', 'รายการนี้พักไว้ระหว่างตรวจสอบ');
  const remaining = remainingSatang(raised, need.targetSatang);
  if (policy.stopAtTarget && amountSatang > remaining)
    throw new DomainError(
      'OVER_TARGET',
      `รายการนี้ขาดอีก ${formatBaht(remaining)} บาท กรุณาระบุไม่เกินยอดที่ขาด`,
      { remainingSatang: remaining },
    );
}

export function isFullyFunded(
  need: { type: NeedType; targetSatang: number },
  raised: number,
): boolean {
  return need.type !== 'SERVICE' && raised >= need.targetSatang;
}
