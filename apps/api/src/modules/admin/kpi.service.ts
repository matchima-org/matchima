import { Inject, Injectable } from '@nestjs/common';
import {
  KPI_TARGETS,
  kpiRate,
  type KpiReport,
  type NeedCategory,
  type PolicyConfig,
} from '@sahadhammika/shared';
import { POLICY } from '../../config/config.module';
import { PrismaService } from '../../common/prisma.service';
import { CLOCK, type Clock } from '../../domain/clock';

type Row = Record<string, bigint | number | null>;
const n = (v: bigint | number | null | undefined) => Number(v ?? 0);

/** PRD §7 KPIs from the kpi_* SQL views (migration 20261129000000). Aggregates only: no personal data leaves the DB. */
@Injectable()
export class KpiService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(POLICY) private readonly policy: PolicyConfig,
  ) {}

  async report(): Promise<KpiReport> {
    const now = this.clock.now();
    const due = this.policy.proofDueDays;
    const [[needs], [donors], byCategory] = await Promise.all([
      this.prisma.$queryRaw<Row[]>`
        SELECT
          count(*) FILTER (WHERE verified_at IS NOT NULL) AS verified,
          count(*) FILTER (WHERE verified_at IS NOT NULL OR rejected_at IS NOT NULL) AS decided,
          count(*) FILTER (WHERE type <> 'SERVICE' AND funded_at IS NOT NULL) AS funded,
          count(*) FILTER (WHERE type <> 'SERVICE' AND verified_at IS NOT NULL
                           AND (funded_at IS NOT NULL OR expired_at IS NOT NULL)) AS settled,
          count(*) FILTER (WHERE proof_clock_start IS NOT NULL
                           AND fulfilled_at IS NOT NULL
                           AND fulfilled_at <= proof_clock_start + make_interval(days => ${due}::int)) AS proof_on_time,
          count(*) FILTER (WHERE proof_clock_start IS NOT NULL
                           AND (fulfilled_at IS NOT NULL OR proof_clock_start + make_interval(days => ${due}::int) <= ${now})) AS proof_measured
        FROM kpi_need_lifecycle`,
      this.prisma.$queryRaw<Row[]>`
        SELECT
          count(*) FILTER (WHERE repeat_at IS NOT NULL AND repeat_at <= first_at + interval '60 days') AS repeated,
          count(*) FILTER (WHERE first_at + interval '60 days' <= ${now}
                           OR (repeat_at IS NOT NULL AND repeat_at <= first_at + interval '60 days')) AS eligible
        FROM kpi_donor_repeat`,
      this.prisma.$queryRaw<{ category: NeedCategory; median: number; count: bigint }[]>`
        SELECT category,
               percentile_cont(0.5) WITHIN GROUP (ORDER BY days_to_fund) AS median,
               count(*) AS count
        FROM kpi_need_lifecycle
        WHERE days_to_fund IS NOT NULL
        GROUP BY category
        ORDER BY category`,
    ]);
    return {
      generatedAt: now.toISOString(),
      verificationRate: kpiRate(
        n(needs!.verified),
        n(needs!.decided),
        KPI_TARGETS.verificationRate,
      ),
      fundingConversion: kpiRate(
        n(needs!.funded),
        n(needs!.settled),
        KPI_TARGETS.fundingConversion,
      ),
      proofCompletion: kpiRate(
        n(needs!.proof_on_time),
        n(needs!.proof_measured),
        KPI_TARGETS.proofCompletion,
      ),
      donorRepeat: kpiRate(n(donors!.repeated), n(donors!.eligible), KPI_TARGETS.donorRepeat),
      timeToFund: byCategory.map((r) => ({
        category: r.category,
        medianDays: Math.round(Number(r.median) * 10) / 10,
        count: Number(r.count),
        targetDays: KPI_TARGETS.timeToFundDays[r.category] ?? null,
      })),
    };
  }
}
