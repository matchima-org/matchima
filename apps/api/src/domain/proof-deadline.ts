import type { NeedStatus, PolicyConfig } from '@sahadhammika/shared';
import { addDays, daysBetween } from './clock';

/** Proof rules (CLAUDE.md §4): 30 days after FUNDED → temple blocked; 60 days → escalation. Configurable. */
export interface ProofClockNeed {
  status: NeedStatus;
  fundedAt: Date | null;
  expiredAt: Date | null;
  raisedSatang: number;
}

/** When the proof clock starts: FUNDED, or EXPIRED with money received (D4 = use for the same purpose). */
export function proofClockStart(n: ProofClockNeed): Date | null {
  if (n.status === 'FUNDED' && n.fundedAt) return n.fundedAt;
  if (n.status === 'EXPIRED' && n.expiredAt && n.raisedSatang > 0) return n.expiredAt;
  return null;
}

export interface ProofState {
  awaitingProof: boolean;
  dueAt: Date | null;
  escalateAt: Date | null;
  /** days left until due (negative when overdue) */
  daysLeft: number | null;
  overdue: boolean;
  escalate: boolean;
}

export function proofState(n: ProofClockNeed, now: Date, policy: PolicyConfig): ProofState {
  const start = proofClockStart(n);
  if (!start)
    return {
      awaitingProof: false,
      dueAt: null,
      escalateAt: null,
      daysLeft: null,
      overdue: false,
      escalate: false,
    };
  const dueAt = addDays(start, policy.proofDueDays);
  const escalateAt = addDays(start, policy.proofEscalationDays);
  return {
    awaitingProof: true,
    dueAt,
    escalateAt,
    daysLeft: Math.ceil((dueAt.getTime() - now.getTime()) / 86_400_000),
    overdue: now.getTime() >= dueAt.getTime(),
    escalate: now.getTime() >= escalateAt.getTime(),
  };
}

/** A temple with any Need whose proof is overdue may not create new Needs. */
export function isTempleBlocked(
  needs: readonly ProofClockNeed[],
  now: Date,
  policy: PolicyConfig,
): boolean {
  return needs.some((n) => proofState(n, now, policy).overdue);
}

/** A reminder missed for this long (e.g. the job was down) is skipped instead of sent late. */
export const REMINDER_CATCH_UP_DAYS = 2;

/**
 * Reminder days (e.g. 23, 27, 30 after FUNDED) that are due at `now`: reached, and not older than the catch-up window.
 * The hourly job therefore does no work for old reminders; the outbox key still de-duplicates within the window.
 */
export function remindersDue(start: Date, now: Date, policy: PolicyConfig): number[] {
  const elapsed = daysBetween(start, now);
  return policy.proofReminderDays.filter(
    (d) => d <= elapsed && elapsed - d < REMINDER_CATCH_UP_DAYS,
  );
}

/** Whole days the temple took to submit proof (for "ส่งหลักฐานใน N วัน"). */
export function proofDays(fundedAt: Date | null, fulfilledAt: Date | null): number | null {
  if (!fundedAt || !fulfilledAt) return null;
  return Math.max(0, daysBetween(fundedAt, fulfilledAt));
}
