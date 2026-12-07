import type { ExpiredPolicy } from './enums';

/**
 * Feature flags for PO decisions that are still open (PRD §8). Defaults are the PRD's proposal.
 * Change via env vars on the api; never hard-code these decisions elsewhere.
 */
export interface PolicyConfig {
  /** D3 — temple central fund. MVP: per-Need only. */
  templeFundEnabled: boolean;
  /** D4 — underfunded Need at deadline. Default: money is used for the original purpose, proof still required. */
  expiredPolicy: ExpiredPolicy;
  /** D4 — donations stop at the target (no overflow accepted at the give step). */
  stopAtTarget: boolean;
  /** D5 — platform revenue. MVP: nothing is deducted from donations. Basis points; must stay 0 while C5 holds. */
  platformFeeBps: number;
  proofDueDays: number;
  proofEscalationDays: number;
  /** Days after FUNDED on which the temple gets a LINE reminder (UI-A4: 23, 27, 30). */
  proofReminderDays: number[];
  inviteCodeValidDays: number;
  /** A public report pauses donations on the Need automatically (UI-Web-About copy). Default off: a Verifier pauses. */
  reportAutoPause: boolean;
}

export const DEFAULT_POLICY: PolicyConfig = {
  templeFundEnabled: false,
  expiredPolicy: 'USE_FOR_SAME_PURPOSE',
  stopAtTarget: true,
  platformFeeBps: 0,
  proofDueDays: 30,
  proofEscalationDays: 60,
  proofReminderDays: [23, 27, 30],
  inviteCodeValidDays: 7,
  reportAutoPause: false,
};
