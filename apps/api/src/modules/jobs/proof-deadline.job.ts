import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { PolicyConfig } from '@sahadhammika/shared';
import { ENV, POLICY } from '../../config/config.module';
import type { Env } from '../../config/env';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { SYSTEM } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { netRaised } from '../../domain/funding';
import { proofClockStart, proofState, remindersDue } from '../../domain/proof-deadline';
import { NeedLifecycleService } from '../needs/need-lifecycle.service';

export interface JobReport {
  expired: string[];
  overdue: string[];
  escalated: string[];
  reminders: { needId: string; day: number }[];
}

export type ReminderHook = (tx: Tx, needId: string, day: number) => Promise<void>;

/**
 * Hourly job. Idempotent: running it twice at the same instant changes nothing the second time.
 *  1. OPEN past deadline and not fully funded → EXPIRED
 *  2. proof overdue (30 days)  → Need.proofOverdueAt set once; temple blocked from new Needs (computed)
 *  3. escalation (60 days)     → Need.escalatedAt set once (UI-A4 "ส่งต่อผู้ประสานพื้นที่")
 *  4. reminders on days 23/27/30 → outbox (de-duplicated by idempotency key)
 */
@Injectable()
export class ProofDeadlineJob {
  private readonly log = new Logger(ProofDeadlineJob.name);
  private reminderHooks: ReminderHook[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly lifecycle: NeedLifecycleService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(POLICY) private readonly policy: PolicyConfig,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onReminder(hook: ReminderHook) {
    this.reminderHooks.push(hook);
  }

  @Cron(CronExpression.EVERY_HOUR)
  async tick() {
    if (!this.env.JOBS_ENABLED) return;
    const r = await this.run();
    if (r.expired.length + r.overdue.length + r.escalated.length + r.reminders.length)
      this.log.log(
        `expired=${r.expired.length} overdue=${r.overdue.length} escalated=${r.escalated.length} reminders=${r.reminders.length}`,
      );
  }

  async run(): Promise<JobReport> {
    const now = this.clock.now();
    const report: JobReport = { expired: [], overdue: [], escalated: [], reminders: [] };

    const toExpire = await this.prisma.need.findMany({
      where: { status: 'OPEN', deadline: { lte: now } },
      select: { id: true },
    });
    for (const { id } of toExpire) {
      try {
        await this.lifecycle.apply(id, 'EXPIRE', SYSTEM);
        report.expired.push(id);
      } catch {
        /* fully funded or changed concurrently — FUND handles it */
      }
    }

    const awaiting = await this.prisma.need.findMany({
      where: { status: { in: ['FUNDED', 'EXPIRED'] } },
      include: { donations: { select: { donorId: true, amountSatang: true } } },
    });
    for (const n of awaiting) {
      const clockNeed = {
        status: n.status,
        fundedAt: n.fundedAt,
        expiredAt: n.expiredAt,
        raisedSatang: netRaised(n.donations),
      };
      const state = proofState(clockNeed, now, this.policy);
      if (!state.awaitingProof) continue;
      const due = remindersDue(proofClockStart(clockNeed)!, now, this.policy);
      // Nothing to write for this Need right now: no transaction (the job scans every awaiting Need hourly).
      if (
        !(state.overdue && !n.proofOverdueAt) &&
        !(state.escalate && !n.escalatedAt) &&
        !due.length
      )
        continue;
      await this.prisma.$transaction(async (tx) => {
        if (state.overdue && !n.proofOverdueAt) {
          const c = await tx.need.updateMany({
            where: { id: n.id, proofOverdueAt: null },
            data: { proofOverdueAt: now },
          });
          if (c.count) {
            report.overdue.push(n.id);
            await this.audit.record(tx, {
              actor: SYSTEM,
              action: 'need.proof_overdue',
              entityType: 'Need',
              entityId: n.id,
              meta: { dueAt: state.dueAt },
            });
            await this.audit.record(tx, {
              actor: SYSTEM,
              action: 'temple.blocked_overdue_proof',
              entityType: 'Temple',
              entityId: n.templeId,
              meta: { needId: n.id, reason: `หลักฐานเกิน ${this.policy.proofDueDays} วัน` },
            });
          }
        }
        if (state.escalate && !n.escalatedAt) {
          const c = await tx.need.updateMany({
            where: { id: n.id, escalatedAt: null },
            data: { escalatedAt: now },
          });
          if (c.count) {
            report.escalated.push(n.id);
            await this.audit.record(tx, {
              actor: SYSTEM,
              action: 'need.proof_escalated',
              entityType: 'Need',
              entityId: n.id,
              meta: { days: this.policy.proofEscalationDays },
            });
          }
        }
        for (const day of due) {
          for (const hook of this.reminderHooks) await hook(tx, n.id, day);
          report.reminders.push({ needId: n.id, day });
        }
      });
    }
    return report;
  }
}
