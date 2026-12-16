import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  remainingSatang,
  type DonationAdjustBody,
  type GiveIntent,
  type MyGivingView,
  type PolicyConfig,
  type SlipResolveBody,
  type SlipReviewItem,
} from '@matchima/shared';
import { createHash } from 'node:crypto';
import { POLICY } from '../../config/config.module';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { SYSTEM, type Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { assertCanGive, netRaised } from '../../domain/funding';
import { assertVerifier } from '../../domain/permissions';
import { proofState } from '../../domain/proof-deadline';
import { proofThumbs } from '../../domain/proof-thumbs';
import { promptPayPayload } from '../../domain/promptpay';
import { evaluateSlip } from '../../domain/slip-checks';
import { DocumentsService } from '../documents/documents.service';
import { NeedLifecycleService } from '../needs/need-lifecycle.service';
import { bankName } from '../needs/need-views';
import { SLIP_VERIFIER, type SlipVerifier } from './slip-verifier';

export type DonationEvent =
  | {
      type: 'donation.confirmed';
      needId: string;
      donationId: string;
      donorId: string;
      amountSatang: number;
    }
  | { type: 'slip.review'; needId: string; slipId: string; donorId: string }
  | { type: 'slip.rejected'; needId: string; slipId: string; donorId: string };
export type DonationHook = (tx: Tx, e: DonationEvent) => Promise<void>;

/** Statuses in which a slip is still accepted: the donor may have transferred just before the Need filled up or expired. */
const SLIP_STATUSES = ['OPEN', 'FUNDED', 'EXPIRED'] as const;

/**
 * Money records only (C5): donors pay the receiver directly from their own bank app; we record the slip.
 * A Donation row (append-only) is written only when the slip is confirmed — automatically or by a Verifier.
 */
@Injectable()
export class DonationsService {
  private hooks: DonationHook[] = [];
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly lifecycle: NeedLifecycleService,
    private readonly docs: DocumentsService,
    @Inject(SLIP_VERIFIER) private readonly verifier: SlipVerifier,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(POLICY) private readonly policy: PolicyConfig,
  ) {}

  on(h: DonationHook) {
    this.hooks.push(h);
  }
  private async emit(tx: Tx, e: DonationEvent) {
    for (const h of this.hooks) await h(tx, e);
  }

  private async loadNeed(needId: string) {
    const need = await this.prisma.need.findUnique({
      where: { id: needId },
      include: {
        receiver: true,
        temple: { select: { status: true } },
        donations: { select: { donorId: true, amountSatang: true } },
      },
    });
    if (!need) throw new DomainError('NOT_FOUND', 'ไม่พบรายการ');
    return need;
  }

  /** Step 1–2 of UI-Mobile-Give: validate amount, return the receiver's QR. The receiver is always the temple or a partner foundation (C2). */
  async giveIntent(needId: string, amountSatang: number): Promise<GiveIntent> {
    const need = await this.loadNeed(needId);
    const raised = netRaised(need.donations);
    assertCanGive(
      { ...need, templeStatus: need.temple.status },
      raised,
      amountSatang,
      this.policy,
      this.clock.now(),
    );
    const r = need.receiver;
    if (!r || !r.verifiedAt) throw new DomainError('DONATIONS_CLOSED', 'บัญชีรับเงินยังไม่ผ่านการตรวจ');
    if (r.type === 'TEMPLE' ? !r.templeId : !r.foundationId)
      throw new DomainError('FORBIDDEN', 'บัญชีผู้รับไม่ถูกต้อง');
    return {
      needId,
      amountSatang,
      receiver: {
        type: r.type,
        accountName: r.accountName,
        bankName: bankName(r.bankCode),
        accountNumber: r.accountNumber,
      },
      qrPayload:
        r.bankQrPayload ??
        (r.promptPayTaxId ? promptPayPayload(r.promptPayTaxId, amountSatang) : null),
      qrFromBank: !!r.bankQrPayload,
      taxDeductible: r.eDonationEnrolled,
      remainingSatang: remainingSatang(raised, need.targetSatang),
    };
  }

  /** Step 3: the donor uploads the slip. Duplicate images are refused; everything else is checked and either recorded or queued. */
  async submitSlip(
    actor: Actor,
    needId: string,
    file: Buffer,
    filename: string,
    claimedSatang: number,
    anonymous: boolean,
  ) {
    if (actor.kind !== 'USER') throw new DomainError('FORBIDDEN', 'เข้าสู่ระบบด้วย LINE เพื่อแนบสลิป');
    const need = await this.loadNeed(needId);
    if (!(SLIP_STATUSES as readonly string[]).includes(need.status) || !need.receiver)
      throw new DomainError('DONATIONS_CLOSED', 'รายการนี้ไม่รับสลิปแล้ว');
    const sha256 = createHash('sha256').update(file).digest('hex');
    if (await this.prisma.slip.findUnique({ where: { sha256 } }))
      throw new DomainError('DUPLICATE_SLIP', 'สลิปนี้ถูกส่งแล้ว');
    const reading = await this.verifier.read(file, filename, {
      expectedAccount: need.receiver.accountNumber,
    });
    const doc = await this.docs.store(actor.userId, 'SLIP', file, { needId });
    const receiver = need.receiver;
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Serialise slips per Need so two confirmations cannot both pass the remaining-amount check.
        await tx.$queryRaw`SELECT id FROM "Need" WHERE id = ${needId} FOR UPDATE`;
        const current = await tx.need.findUniqueOrThrow({ where: { id: needId } });
        const raised = await this.lifecycle.raised(tx, needId);
        const duplicateRef =
          !!reading.transRef &&
          !!(await tx.slip.findUnique({ where: { transRef: reading.transRef } }));
        const result = evaluateSlip(reading, {
          claimedSatang,
          receiverAccountNumber: receiver.accountNumber,
          receiverPromptPayTaxId: receiver.promptPayTaxId,
          needVerifiedAt: current.verifiedAt,
          now: this.clock.now(),
          remainingSatang:
            current.status === 'OPEN' ? remainingSatang(raised, current.targetSatang) : 0,
          duplicateRef,
        });
        const slip = await tx.slip.create({
          data: {
            needId,
            donorId: actor.userId,
            receiverId: receiver.id,
            documentId: doc.id,
            claimedSatang,
            slipSatang: reading.amountSatang,
            sha256,
            transRef: duplicateRef ? null : reading.transRef,
            receiverOnSlip: reading.receiverAccount,
            transferredAt: reading.transferredAt,
            anonymous,
            status: result.status,
            issues: result.issues,
            verifierRaw: {
              provider: this.verifier.name,
              transRef: reading.transRef,
              readable: reading.readable,
            },
            reviewedAt: result.status === 'CONFIRMED' ? this.clock.now() : null,
          },
        });
        await this.audit.record(tx, {
          actor,
          action: 'slip.submit',
          entityType: 'Slip',
          entityId: slip.id,
          after: { status: result.status, issues: result.issues, claimedSatang },
          meta: { needId },
        });
        if (result.status === 'CONFIRMED') {
          await this.recordDonation(
            tx,
            SYSTEM,
            slip.id,
            needId,
            actor.userId,
            receiver.id,
            reading.amountSatang!,
            anonymous,
            'สลิปผ่านอัตโนมัติ',
          );
        } else {
          await this.emit(tx, {
            type: 'slip.review',
            needId,
            slipId: slip.id,
            donorId: actor.userId,
          });
        }
        return { id: slip.id, status: result.status, issues: result.issues };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new DomainError('DUPLICATE_SLIP', 'สลิปนี้ถูกส่งแล้ว');
      throw e;
    }
  }

  private async recordDonation(
    tx: Tx,
    actor: Actor,
    slipId: string,
    needId: string,
    donorId: string,
    receiverId: string,
    amountSatang: number,
    anonymous: boolean,
    note: string,
  ) {
    const d = await tx.donation.create({
      data: {
        needId,
        donorId,
        receiverId,
        slipId,
        amountSatang,
        anonymous,
        confirmedBy: actor.kind,
        confirmedById: actor.kind === 'SYSTEM' ? null : actor.userId,
        note,
      },
    });
    await this.audit.record(tx, {
      actor,
      action: 'donation.confirm',
      entityType: 'Donation',
      entityId: d.id,
      after: { amountSatang },
      meta: { needId, slipId, note },
    });
    await this.emit(tx, {
      type: 'donation.confirmed',
      needId,
      donationId: d.id,
      donorId,
      amountSatang,
    });
    await this.lifecycle.autoFundIfComplete(tx, needId);
    return d;
  }

  async myGiving(userId: string): Promise<MyGivingView> {
    const now = this.clock.now();
    const slips = await this.prisma.slip.findMany({
      where: { donorId: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        need: {
          include: {
            temple: { select: { name: true } },
            donations: { select: { donorId: true, amountSatang: true } },
            proofs: {
              include: { document: { select: { key: true, bucket: true, mimeType: true } } },
            },
          },
        },
        donation: { select: { amountSatang: true } },
      },
      take: 200,
    });
    const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const mine = await this.prisma.donation.findMany({
      where: { donorId: userId },
      select: { needId: true, amountSatang: true, createdAt: true },
    });
    const needIds = [...new Set(mine.map((d) => d.needId))];
    const closed = needIds.length
      ? await this.prisma.need.count({ where: { id: { in: needIds }, status: 'CLOSED' } })
      : 0;
    return {
      yearTotalSatang: netRaised(
        mine
          .filter((d) => d.createdAt >= yearStart)
          .map((d) => ({ donorId: userId, amountSatang: d.amountSatang })),
      ),
      delivered: closed,
      total: needIds.length,
      items: slips.map((s) => ({
        slipId: s.id,
        needId: s.needId,
        needTitle: s.need.title,
        templeName: s.need.temple.name,
        amountSatang: s.donation[0]?.amountSatang ?? s.claimedSatang,
        slipStatus: s.status,
        needStatus: s.need.status,
        at: s.createdAt.toISOString(),
        proofOverdue: proofState(
          {
            status: s.need.status,
            fundedAt: s.need.fundedAt,
            expiredAt: s.need.expiredAt,
            raisedSatang: netRaised(s.need.donations),
          },
          now,
          this.policy,
        ).overdue,
        thumbs:
          s.need.status === 'CLOSED'
            ? proofThumbs(s.need.proofs, (key) => this.docs.publicUrl({ bucket: 'PUBLIC', key })!)
            : [],
      })),
    };
  }

  // ---- Verifier (UI-A3) --------------------------------------------------

  async reviewQueue(tab: 'mismatch' | 'unreadable' | 'auto'): Promise<SlipReviewItem[]> {
    const where: Prisma.SlipWhereInput =
      tab === 'auto'
        ? { status: 'CONFIRMED', reviewedById: null }
        : tab === 'unreadable'
          ? { status: 'NEEDS_REVIEW', issues: { has: 'UNREADABLE' } }
          : { status: 'NEEDS_REVIEW', NOT: { issues: { has: 'UNREADABLE' } } };
    const rows = await this.prisma.slip.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { need: { select: { title: true } } },
    });
    return rows.map((s) => ({
      id: s.id,
      createdAt: s.createdAt.toISOString(),
      needId: s.needId,
      needTitle: s.need.title,
      claimedSatang: s.claimedSatang,
      slipSatang: s.slipSatang,
      issues: s.issues as SlipReviewItem['issues'],
      receiverOnSlip: s.receiverOnSlip,
      receiverMatches: !s.issues.includes('WRONG_RECEIVER'),
      imageUrl: null,
      status: s.status,
    }));
  }

  async reviewCounts() {
    const [mismatch, unreadable, auto] = await Promise.all([
      this.prisma.slip.count({
        where: { status: 'NEEDS_REVIEW', NOT: { issues: { has: 'UNREADABLE' } } },
      }),
      this.prisma.slip.count({ where: { status: 'NEEDS_REVIEW', issues: { has: 'UNREADABLE' } } }),
      this.prisma.slip.count({ where: { status: 'CONFIRMED', reviewedById: null } }),
    ]);
    return { mismatch, unreadable, auto };
  }

  async slipDocumentId(slipId: string) {
    const s = await this.prisma.slip.findUnique({
      where: { id: slipId },
      select: { documentId: true },
    });
    if (!s) throw new DomainError('NOT_FOUND', 'ไม่พบสลิป');
    return s.documentId;
  }

  /** "บันทึกตามสลิป" / "ไม่นับยอด". Recorded amounts are never edited afterwards (append-only). */
  async resolve(actor: Actor, slipId: string, body: SlipResolveBody) {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      const slip = await tx.slip.findUnique({ where: { id: slipId } });
      if (!slip) throw new DomainError('NOT_FOUND', 'ไม่พบสลิป');
      if (slip.status !== 'NEEDS_REVIEW' && slip.status !== 'PENDING')
        throw new DomainError('CONFLICT', 'สลิปนี้ดำเนินการแล้ว');
      // C2/C5: a transfer to any account other than the Need's receiver never counts toward the Need.
      if (body.action !== 'REJECT' && slip.issues.includes('WRONG_RECEIVER'))
        throw new DomainError(
          'CONFLICT',
          'บัญชีปลายทางบนสลิปไม่ใช่บัญชีของวัดหรือมูลนิธิ จึงนับยอดไม่ได้ ให้เลือก "ไม่นับยอด"',
        );
      await tx.$queryRaw`SELECT id FROM "Need" WHERE id = ${slip.needId} FOR UPDATE`;
      const decision = body.action === 'REJECT' ? 'REJECT' : 'APPROVE';
      await tx.verificationDecision.create({
        data: {
          targetType: 'SLIP',
          targetId: slip.id,
          verifierId: actor.userId,
          decision,
          note: body.note,
          checklist: { action: body.action },
        },
      });
      await tx.slip.update({
        where: { id: slip.id },
        data: {
          status: body.action === 'REJECT' ? 'REJECTED' : 'CONFIRMED',
          reviewedById: actor.userId,
          reviewedAt: this.clock.now(),
        },
      });
      await this.audit.record(tx, {
        actor,
        action: `slip.${body.action.toLowerCase()}`,
        entityType: 'Slip',
        entityId: slip.id,
        before: { status: slip.status },
        meta: { needId: slip.needId, note: body.note, issues: slip.issues },
      });
      if (body.action === 'REJECT') {
        await this.emit(tx, {
          type: 'slip.rejected',
          needId: slip.needId,
          slipId: slip.id,
          donorId: slip.donorId,
        });
        return { status: 'REJECTED' as const };
      }
      const amount =
        body.action === 'RECORD_CLAIMED_AMOUNT'
          ? slip.claimedSatang
          : (body.slipAmountSatang ?? slip.slipSatang);
      if (!amount || amount <= 0) throw new DomainError('VALIDATION', 'ระบุยอดบนสลิป');
      // Money already reached the receiver: we record the truth even if it exceeds the target (D4 surplus policy applies).
      await this.recordDonation(
        tx,
        actor,
        slip.id,
        slip.needId,
        slip.donorId,
        slip.receiverId,
        amount,
        slip.anonymous,
        body.note,
      );
      return { status: 'CONFIRMED' as const, amountSatang: amount };
    });
  }

  /** Correction of a recorded amount: a new ADJUSTMENT row (UI-A5 "ปรับปรุงยอด 300 → 30"). */
  async adjust(actor: Actor, body: DonationAdjustBody) {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      const orig = await tx.donation.findUnique({ where: { id: body.donationId } });
      if (!orig || orig.kind !== 'CONTRIBUTION') throw new DomainError('NOT_FOUND', 'ไม่พบยอดที่บันทึก');
      const prior = await tx.donation.aggregate({
        where: { adjustsId: orig.id },
        _sum: { amountSatang: true },
      });
      const current = orig.amountSatang + (prior._sum.amountSatang ?? 0);
      if (current + body.deltaSatang < 0)
        throw new DomainError('VALIDATION', 'ยอดหลังปรับปรุงติดลบไม่ได้');
      const adj = await tx.donation.create({
        data: {
          needId: orig.needId,
          donorId: orig.donorId,
          receiverId: orig.receiverId,
          kind: 'ADJUSTMENT',
          adjustsId: orig.id,
          amountSatang: body.deltaSatang,
          confirmedBy: 'VERIFIER',
          confirmedById: actor.userId,
          note: body.note,
          anonymous: orig.anonymous,
        },
      });
      await this.audit.record(tx, {
        actor,
        action: 'donation.adjust',
        entityType: 'Donation',
        entityId: adj.id,
        before: { amountSatang: current },
        after: { amountSatang: current + body.deltaSatang },
        meta: { needId: orig.needId, adjusts: orig.id, note: body.note },
      });
      return { id: adj.id, fromSatang: current, toSatang: current + body.deltaSatang };
    });
  }
}
