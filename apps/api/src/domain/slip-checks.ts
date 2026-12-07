import type { SlipIssue } from '@sahadhammika/shared';

/** What a SlipVerifier read from the slip image. */
export interface SlipReading {
  readable: boolean;
  amountSatang: number | null;
  /** digits of the receiving account as printed (often masked, e.g. "xxx-x-x1234-x") */
  receiverAccount: string | null;
  receiverName: string | null;
  transRef: string | null;
  transferredAt: Date | null;
}

export interface SlipExpectation {
  claimedSatang: number;
  receiverAccountNumber: string;
  receiverPromptPayTaxId: string | null;
  needVerifiedAt: Date | null;
  now: Date;
  remainingSatang: number;
  duplicateRef: boolean;
}

const digits = (s: string) => s.replace(/\D/g, '');

/** The slip's receiver must be the Need's receiver. Masked slips expose only the last 4 digits. */
export function receiverMatches(reading: SlipReading, exp: SlipExpectation): boolean {
  if (!reading.receiverAccount) return false;
  const shown = digits(reading.receiverAccount);
  if (shown.length < 4) return false;
  const targets = [exp.receiverAccountNumber, exp.receiverPromptPayTaxId]
    .filter((v): v is string => !!v)
    .map(digits);
  return targets.some((t) =>
    shown.length >= t.length ? shown.endsWith(t) : t.endsWith(shown.slice(-4)),
  );
}

/** UI-A3: compare receiver · amount · date/time · duplicate reference. All pass → record immediately; otherwise review. */
export function evaluateSlip(
  reading: SlipReading,
  exp: SlipExpectation,
): { status: 'CONFIRMED' | 'NEEDS_REVIEW'; issues: SlipIssue[] } {
  const issues: SlipIssue[] = [];
  if (!reading.readable || reading.amountSatang === null) {
    issues.push('UNREADABLE');
  } else {
    if (reading.amountSatang !== exp.claimedSatang) issues.push('AMOUNT_MISMATCH');
    if (reading.amountSatang > exp.remainingSatang) issues.push('OVER_TARGET');
  }
  if (reading.readable && !receiverMatches(reading, exp)) issues.push('WRONG_RECEIVER');
  if (exp.duplicateRef) issues.push('DUPLICATE_REF');
  if (reading.transferredAt) {
    const t = reading.transferredAt.getTime();
    const earliest = exp.needVerifiedAt ? exp.needVerifiedAt.getTime() - 60_000 : -Infinity;
    if (t < earliest || t > exp.now.getTime() + 5 * 60_000) issues.push('DATE_OUT_OF_RANGE');
  }
  return { status: issues.length ? 'NEEDS_REVIEW' : 'CONFIRMED', issues };
}
