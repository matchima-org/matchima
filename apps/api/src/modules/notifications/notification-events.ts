import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { Need } from '@prisma/client';
import type { PolicyConfig } from '@matchima/shared';
import { POLICY } from '../../config/config.module';
import type { Tx } from '../../common/prisma.service';
import { AdminService } from '../admin/admin.service';
import { DonationsService } from '../donations/donations.service';
import { ProofDeadlineJob } from '../jobs/proof-deadline.job';
import { NeedLifecycleService } from '../needs/need-lifecycle.service';
import { SanghaNeedsService } from '../needs/sangha-needs.service';
import { OnboardingService } from '../sangha/onboarding.service';
import { OutboxService, type OutboxItem } from './outbox.service';
import type { NotificationPayload } from './templates';

/**
 * Turns domain events into outbox rows. Every handler runs inside the transaction of the change that caused it,
 * so a message exists only if the change committed. Keys make each (event, recipient) pair unique.
 */
@Injectable()
export class NotificationEvents implements OnModuleInit {
  constructor(
    private readonly outbox: OutboxService,
    private readonly lifecycle: NeedLifecycleService,
    private readonly sanghaNeeds: SanghaNeedsService,
    private readonly donations: DonationsService,
    private readonly job: ProofDeadlineJob,
    private readonly onboarding: OnboardingService,
    private readonly admin: AdminService,
    @Inject(POLICY) private readonly policy: PolicyConfig,
  ) {}

  onModuleInit() {
    this.lifecycle.onTransition(async (tx, need, r) => {
      await this.onTransition(tx, need, r.event);
    });
    this.sanghaNeeds.onSubmitted((tx, needId) => this.onSubmitted(tx, needId));
    this.donations.on(async (tx, e) => {
      const need = await tx.need.findUniqueOrThrow({
        where: { id: e.needId },
        include: { receiver: true },
      });
      if (e.type === 'donation.confirmed')
        await this.outbox.enqueue(tx, [
          {
            userId: e.donorId,
            key: `donation:${e.donationId}`,
            payload: {
              template: 'donation.confirmed',
              needId: need.id,
              title: need.title,
              amountSatang: e.amountSatang,
              receiverName: need.receiver?.accountName ?? 'วัด',
            },
          },
        ]);
      if (e.type === 'slip.rejected')
        await this.outbox.enqueue(tx, [
          {
            userId: e.donorId,
            key: `slip-rejected:${e.slipId}`,
            payload: { template: 'slip.rejected', needId: need.id, title: need.title },
          },
        ]);
    });
    this.job.onReminder((tx, needId, day) => this.onReminder(tx, needId, day));
    this.onboarding.on(async (tx, e) => {
      if (e.type !== 'identity.approved') return;
      const temple = await tx.temple.findUniqueOrThrow({
        where: { id: e.templeId },
        select: { name: true },
      });
      await this.outbox.enqueue(tx, [
        {
          userId: e.userId,
          key: `identity-approved:${e.userId}:${e.templeId}`,
          payload: { template: 'identity.approved', templeName: temple.name },
        },
        // Per-user rich menu: the sangha menu replaces the lay default once a temple role is granted.
        {
          userId: e.userId,
          key: `richmenu-sangha:${e.userId}`,
          payload: { template: 'richmenu.sangha' },
        },
      ]);
    });
    this.admin.onProofChangesRequested(async (tx, needId, note, auditId) => {
      const need = await tx.need.findUniqueOrThrow({ where: { id: needId } });
      await this.toSangha(tx, need, `proof-changes:${auditId}`, {
        template: 'proof.changes_requested',
        needId,
        title: need.title,
        note,
      });
    });
  }

  /** Creator + active stewards (who upload proof). */
  private async sangha(tx: Tx, need: Pick<Need, 'templeId' | 'createdById'>) {
    const stewards = await tx.roleAssignment.findMany({
      where: { templeId: need.templeId, role: 'STEWARD', revokedAt: null },
      select: { userId: true },
    });
    return [...new Set([need.createdById, ...stewards.map((s) => s.userId)])];
  }

  private async donors(tx: Tx, needId: string) {
    const rows = await tx.donation.findMany({
      where: { needId },
      select: { donorId: true },
      distinct: ['donorId'],
    });
    return rows.map((r) => r.donorId);
  }

  private async toSangha(tx: Tx, need: Need, key: string, payload: NotificationPayload) {
    const users = await this.sangha(tx, need);
    await this.outbox.enqueue(
      tx,
      users.map((userId): OutboxItem => ({ userId, key: `${key}:${userId}`, payload })),
    );
  }

  private async onTransition(tx: Tx, need: Need, event: string) {
    const base = { needId: need.id, title: need.title };
    const key = `need:${need.id}:v${need.version}`;
    const toCreator = (payload: NotificationPayload) =>
      this.outbox.enqueue(tx, [
        { userId: need.createdById, key: `${key}:${need.createdById}`, payload },
      ]);
    switch (event) {
      case 'APPROVE':
        return toCreator({ template: 'need.approved', ...base });
      case 'REQUEST_CHANGES':
        return toCreator({
          template: 'need.changes_requested',
          ...base,
          note: need.lastVerifierNote,
        });
      case 'REJECT':
        return toCreator({ template: 'need.rejected', ...base, note: need.lastVerifierNote });
      case 'FUND': {
        await this.toSangha(tx, need, key, {
          template: 'need.funded.sangha',
          ...base,
          proofDays: this.policy.proofDueDays,
          material: need.type === 'MATERIAL',
        });
        const donors = await this.donors(tx, need.id);
        return this.outbox.enqueue(
          tx,
          donors.map((userId) => ({
            userId,
            key: `${key}:donor:${userId}`,
            payload: {
              template: 'need.funded.donor',
              ...base,
              proofDays: this.policy.proofDueDays,
            },
          })),
        );
      }
      case 'EXPIRE': {
        const raisedSatang = await this.lifecycle.raised(tx, need.id);
        return this.toSangha(tx, need, key, {
          template: 'need.expired.sangha',
          ...base,
          raisedSatang,
          targetSatang: need.targetSatang,
          proofDays: this.policy.proofDueDays,
        });
      }
      case 'CLOSE': {
        await this.toSangha(tx, need, key, { template: 'need.closed.sangha', ...base });
        // "รายงานผล" to every donor of this Need who keeps giving reports on (step 2 setting).
        const donors = await reportRecipients(tx, await this.donors(tx, need.id));
        return this.outbox.enqueue(
          tx,
          donors.map((userId) => ({
            userId,
            key: `${key}:donor:${userId}`,
            payload: { template: 'need.closed.donor', ...base },
          })),
        );
      }
      default:
        return; // ENDORSE / REVISE / FULFILL: the next actor is a Verifier (console), nobody to message on LINE
    }
  }

  /** "ส่งให้เจ้าอาวาสรับรอง" → every abbot of the temple. */
  private async onSubmitted(tx: Tx, needId: string) {
    const need = await tx.need.findUniqueOrThrow({ where: { id: needId } });
    const abbots = await tx.roleAssignment.findMany({
      where: { templeId: need.templeId, role: 'ABBOT', revokedAt: null },
      select: { userId: true },
    });
    await this.outbox.enqueue(
      tx,
      abbots.map((a) => ({
        userId: a.userId,
        key: `endorse-request:${need.id}:v${need.version}:${a.userId}`,
        payload: { template: 'need.endorse_request', needId: need.id, title: need.title },
      })),
    );
  }

  /** Reminder days from policy (default 23 / 27 / 30). The last one is the due day → "เลยกำหนด". */
  private async onReminder(tx: Tx, needId: string, day: number) {
    const need = await tx.need.findUniqueOrThrow({ where: { id: needId } });
    const daysLeft = this.policy.proofDueDays - day;
    const payload: NotificationPayload =
      daysLeft > 0
        ? { template: 'proof.due', needId, title: need.title, daysLeft }
        : { template: 'proof.overdue', needId, title: need.title };
    await this.toSangha(tx, need, `proof-reminder:${needId}:d${day}`, payload);
  }
}

/** Donors who did not switch off "รายงานผลร่วมบุญ" (MC-Account, work order step 2). No settings row = on. */
export async function reportRecipients(
  tx: Pick<Tx, 'userSettings'>,
  donors: string[],
): Promise<string[]> {
  if (!donors.length) return donors;
  const off = await tx.userSettings.findMany({
    where: { userId: { in: donors }, notifyGivingReports: false },
    select: { userId: true },
  });
  const skip = new Set(off.map((o) => o.userId));
  return donors.filter((d) => !skip.has(d));
}
