import { Inject, Injectable } from '@nestjs/common';
import type { Need } from '@prisma/client';
import type { PolicyConfig } from '@sahadhammika/shared';
import { POLICY } from '../../config/config.module';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import type { Actor } from '../../domain/actor';
import { SYSTEM } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { isFullyFunded, netRaised } from '../../domain/funding';
import { transition, type NeedEvent, type TransitionResult } from '../../domain/need-state-machine';

export interface TransitionExtra {
  note?: string;
  meta?: Record<string, unknown>;
  /** extra column updates applied atomically with the status change (e.g. receiver snapshot) */
  data?: Partial<Pick<Need, 'receiverId' | 'lastVerifierNote' | 'submittedAt'>>;
}

export type TransitionHook = (
  tx: Tx,
  need: Need,
  result: TransitionResult,
  actor: Actor,
) => Promise<void>;

/**
 * NeedStateMachine service (rule SM): the only code path that writes Need.status.
 * Status change + AuditLog row are written in the same DB transaction; a concurrent change makes it fail (optimistic lock on status+version).
 */
@Injectable()
export class NeedLifecycleService {
  private hooks: TransitionHook[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(POLICY) private readonly policy: PolicyConfig,
  ) {}

  /** Notifications etc. subscribe here; hooks run inside the same transaction (outbox pattern). */
  onTransition(hook: TransitionHook) {
    this.hooks.push(hook);
  }

  async raised(tx: Tx, needId: string): Promise<number> {
    const rows = await tx.donation.findMany({
      where: { needId },
      select: { donorId: true, amountSatang: true },
    });
    return netRaised(rows);
  }

  async apply(
    needId: string,
    event: NeedEvent,
    actor: Actor,
    extra: TransitionExtra = {},
    outerTx?: Tx,
  ): Promise<Need> {
    const run = (tx: Tx) => this.applyInTx(tx, needId, event, actor, extra);
    return outerTx ? run(outerTx) : this.prisma.$transaction(run);
  }

  private async applyInTx(
    tx: Tx,
    needId: string,
    event: NeedEvent,
    actor: Actor,
    extra: TransitionExtra,
  ): Promise<Need> {
    const need = await tx.need.findUnique({ where: { id: needId } });
    if (!need) throw new DomainError('NOT_FOUND', 'ไม่พบรายการ');
    const lastEndorse = await tx.needEndorsement.findFirst({
      where: { needId, decision: 'ENDORSE' },
      orderBy: { createdAt: 'desc' },
    });
    const proofs = await tx.proof.groupBy({
      by: ['kind'],
      where: { needId },
      _count: { _all: true },
    });
    const count = (k: string) => proofs.find((p) => p.kind === k)?._count._all ?? 0;
    const now = this.clock.now();
    const result = transition(
      {
        id: need.id,
        templeId: need.templeId,
        status: need.status,
        type: need.type,
        createdById: need.createdById,
        submittedAt: need.submittedAt,
        deadline: need.deadline,
        targetSatang: need.targetSatang,
        endorsedById: lastEndorse?.abbotId ?? null,
      },
      event,
      actor,
      {
        now,
        raisedSatang: await this.raised(tx, needId),
        expiredPolicy: this.policy.expiredPolicy,
        proof: {
          receipts: count('RECEIPT'),
          deliveryPhotos: count('DELIVERY_PHOTO'),
          reports: count('REPORT'),
        },
      },
    );
    const updated = await tx.need.updateMany({
      where: { id: needId, status: result.from, version: need.version },
      data: {
        status: result.to,
        version: { increment: 1 },
        ...(result.stamp ? { [result.stamp]: now } : {}),
        ...extra.data,
      },
    });
    if (updated.count !== 1)
      throw new DomainError('CONFLICT', 'รายการถูกเปลี่ยนสถานะไปแล้ว กรุณาโหลดใหม่');
    const after = await tx.need.findUniqueOrThrow({ where: { id: needId } });
    await this.audit.record(tx, {
      actor,
      action: `need.${event.toLowerCase()}`,
      entityType: 'Need',
      entityId: needId,
      templeId: need.templeId,
      before: { status: result.from },
      after: { status: result.to },
      meta: { note: extra.note, ...extra.meta },
    });
    for (const hook of this.hooks) await hook(tx, after, result, actor);
    return after;
  }

  /** Called in the same transaction that records a confirmed donation: OPEN → FUNDED when total ≥ target. */
  async autoFundIfComplete(tx: Tx, needId: string): Promise<boolean> {
    const need = await tx.need.findUniqueOrThrow({ where: { id: needId } });
    if (need.status !== 'OPEN' || !isFullyFunded(need, await this.raised(tx, needId))) return false;
    await this.applyInTx(tx, needId, 'FUND', SYSTEM, { meta: { auto: true } });
    return true;
  }
}
