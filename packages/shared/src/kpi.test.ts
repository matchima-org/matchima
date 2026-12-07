import { describe, expect, it } from 'vitest';
import { KPI_TARGETS, kpiRate } from './kpi';

describe('KPI helpers', () => {
  it('rounds to one decimal and returns null with no data', () => {
    expect(kpiRate(2, 3, 80)).toEqual({ numerator: 2, denominator: 3, percent: 66.7, target: 80 });
    expect(kpiRate(0, 0, 80).percent).toBeNull();
  });
  it('targets follow PRD §7', () => {
    expect(KPI_TARGETS).toMatchObject({
      verificationRate: 80,
      fundingConversion: 60,
      proofCompletion: 100,
      donorRepeat: 25,
    });
    expect(KPI_TARGETS.timeToFundDays).toEqual({ UTILITIES: 14, MEDICAL: 7 });
  });
});
