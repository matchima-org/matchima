import type { NeedCategory } from './enums';

/** PRD §7 pilot KPIs. Targets are the PRD's starting hypotheses (percent, or days for time-to-fund). */
export const KPI_TARGETS = {
  verificationRate: 80,
  fundingConversion: 60,
  proofCompletion: 100,
  donorRepeat: 25,
  timeToFundDays: { UTILITIES: 14, MEDICAL: 7 } as Partial<Record<NeedCategory, number>>,
} as const;

export interface KpiRate {
  numerator: number;
  denominator: number;
  /** null when there is nothing to measure yet */
  percent: number | null;
  target: number;
}

export interface KpiReport {
  generatedAt: string;
  /** % of Needs a Verifier decided on that were approved */
  verificationRate: KpiRate;
  /** % of published money Needs whose outcome is known (funded or expired) that reached the target */
  fundingConversion: KpiRate;
  /** % of Needs whose 30-day proof window has ended (or that sent proof) with proof inside the window */
  proofCompletion: KpiRate;
  /** % of donors (first gift ≥ 60 days ago, or already returned) who gave to another Need within 60 days */
  donorRepeat: KpiRate;
  /** median days from published to fully funded, per category */
  timeToFund: {
    category: NeedCategory;
    medianDays: number;
    count: number;
    targetDays: number | null;
  }[];
}

export const kpiRate = (numerator: number, denominator: number, target: number): KpiRate => ({
  numerator,
  denominator,
  percent: denominator ? Math.round((numerator * 1000) / denominator) / 10 : null,
  target,
});
