import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  type AuditQuery,
  type CloseNeedBody,
  type NeedDecisionBody,
  type PolicyConfig,
  type ReceiverChangeBody,
  type ReportBody,
  isInstitutionalAccountName,
} from '@matchima/shared';
import type { z } from 'zod';
import type { FollowUpBody, TempleDecisionBody } from '@matchima/shared';
import { POLICY } from '../../config/config.module';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import type { Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { netRaised } from '../../domain/funding';
import { assertTempleManager, assertVerifier } from '../../domain/permissions';
import { proofState } from '../../domain/proof-deadline';
import { receiverChangeApproval } from '../../domain/two-person';
import { NeedLifecycleService } from '../needs/need-lifecycle.service';
import { bankName } from '../needs/need-views';

const ENTITY_FILTER: Record<AuditQuery['entity'], string[] | null> = {
  ALL: null,
  NEED: ['Need'],
  IDENTITY: ['IdentityVerification', 'TempleMember', 'User'],
  MONEY: ['Donation', 'Slip'],
  RECEIVER: ['Receiver', 'ReceiverChangeRequest'],
  TEMPLE: ['Temple', 'InviteCode'],
  DOCUMENT: ['Document'],
};

/** Verifier work (UI-A1…A5). Verifiers can decide and record; they can never edit donations or audit rows (AO). */
@Injectable()
export class AdminService {
  private proofChangesHooks: ((
    tx: Tx,
    needId: string,
    note: string,
    auditId: string,
  ) => Promise<void>)[] = [];
  /** Notifications subscribe here: "แก้ไขหลักฐาน" goes back to the temple (runs in the same transaction). */
  onProofChangesRequested(
    h: (tx: Tx, needId: string, note: string, auditId: string) => Promise<void>,
  ) {
    this.proofChangesHooks.push(h);
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly lifecycle: NeedLifecycleService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(POLICY) private readonly policy: PolicyConfig,
  ) {}

  // ---- A1: Need queue -------------------------------------------------------------------------
  async needQueue() {
    const rows = await this.prisma.need.findMany({
      where: { status: 'ENDORSED' },
      orderBy: [{ urgent: 'desc' }, { endorsedAt: 'asc' }],
      include: {
        temple: { select: { id: true, name: true, province: true, status: true } },
        createdBy: { select: { displayName: true } },
      },
    });
    return rows.map((n) => ({
      id: n.id,
      title: n.title,
      type: n.type,
      category: n.category,
      urgent: n.urgent,
      targetSatang: n.targetSatang,
      endorsedAt: n.endorsedAt?.toISOString() ?? null,
      temple: n.temple,
      createdBy: n.createdBy.displayName,
    }));
  }

  async queueCounts() {
    const [needs, identities, slips, temples, receivers, reports] = await Promise.all([
      this.prisma.need.count({ where: { status: 'ENDORSED' } }),
      this.prisma.identityVerification.count({
        where: { OR: [{ status: 'ENDORSED' }, { status: 'SUBMITTED', position: 'ABBOT' }] },
      }),
      this.prisma.slip.count({ where: { status: 'NEEDS_REVIEW' } }),
      this.prisma.temple.count({ where: { status: 'PENDING' } }),
      this.prisma.receiverChangeRequest.count({ where: { status: 'PENDING' } }),
      this.prisma.report.count({ where: { status: 'OPEN' } }),
    ]);
    const proofs = await this.prisma.need.count({ where: { status: 'FULFILLED' } });
    return {
      needs,
      proofs,
      identities,
      slips,
      temples,
      receivers,
      reports,
      overdue: (await this.overdue()).length,
    };
  }

  /** Full Need for review, including private document ids (URLs are fetched one by one and every view is logged). */
  async needForReview(id: string) {
    const n = await this.prisma.need.findUnique({
      where: { id },
      include: {
        temple: { include: { receiver: true } },
        receiver: true,
        createdBy: { select: { id: true, displayName: true } },
        endorsements: {
          orderBy: { createdAt: 'desc' },
          include: { abbot: { select: { displayName: true } } },
        },
        documents: {
          select: {
            id: true,
            purpose: true,
            sensitivity: true,
            bucket: true,
            mimeType: true,
            createdAt: true,
          },
        },
        proofs: { orderBy: { createdAt: 'asc' } },
        donations: { select: { donorId: true, amountSatang: true } },
        followUps: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!n) throw new DomainError('NOT_FOUND', 'ไม่พบรายการ');
    const decisions = await this.prisma.verificationDecision.findMany({
      where: { targetType: 'NEED', targetId: id },
      orderBy: { createdAt: 'asc' },
    });
    const creatorIdentity = await this.prisma.identityVerification.findFirst({
      where: { userId: n.createdById, templeId: n.templeId, status: 'APPROVED' },
      select: { chaya: true, position: true, approvedAt: true },
    });
    const r = n.receiver ?? n.temple.receiver;
    return {
      ...n,
      raisedSatang: netRaised(n.donations),
      donations: undefined,
      creatorIdentity,
      receiver: r && {
        ...r,
        bankName: bankName(r.bankCode),
        institutional: isInstitutionalAccountName(r.accountName),
      },
      decisions,
      proof: proofState(
        {
          status: n.status,
          fundedAt: n.fundedAt,
          expiredAt: n.expiredAt,
          raisedSatang: netRaised(n.donations),
        },
        this.clock.now(),
        this.policy,
      ),
    };
  }

  /** A1 decision. Approval snapshots the temple's current receiving account onto the Need (C2). */
  async decideNeed(actor: Actor, id: string, body: NeedDecisionBody) {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      const need = await tx.need.findUnique({
        where: { id },
        include: { temple: { include: { receiver: true } } },
      });
      if (!need) throw new DomainError('NOT_FOUND', 'ไม่พบรายการ');
      let receiverId: string | undefined;
      if (body.decision === 'APPROVE') {
        const r = need.temple.receiver;
        if (need.temple.status !== 'VERIFIED')
          throw new DomainError('VALIDATION', 'วัดยังไม่ผ่านการตรวจหรือถูกระงับ');
        if (need.type !== 'SERVICE') {
          if (!r || !r.verifiedAt)
            throw new DomainError('VALIDATION', 'บัญชีรับเงินของวัดยังไม่ผ่านการตรวจ');
          if (r.type === 'TEMPLE' ? r.templeId !== need.templeId : !r.foundationId)
            throw new DomainError('FORBIDDEN', 'บัญชีรับเงินต้องเป็นของวัดหรือมูลนิธิพันธมิตร');
          receiverId = r.id;
        }
      }
      await tx.verificationDecision.create({
        data: {
          targetType: 'NEED',
          targetId: id,
          verifierId: actor.userId,
          decision: body.decision,
          checklist: body.checklist,
          note: body.note,
        },
      });
      const event =
        body.decision === 'APPROVE'
          ? 'APPROVE'
          : body.decision === 'REJECT'
            ? 'REJECT'
            : 'REQUEST_CHANGES';
      return this.lifecycle.apply(
        id,
        event,
        actor,
        { note: body.note, data: { receiverId, lastVerifierNote: body.note ?? null } },
        tx,
      );
    });
  }

  /** "ปิดรายการ" after checking Proof (CLOSED requires proof — enforced by the state machine). */
  async closeNeed(actor: Actor, id: string, body: CloseNeedBody) {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      await tx.verificationDecision.create({
        data: {
          targetType: 'PROOF',
          targetId: id,
          verifierId: actor.userId,
          decision: body.decision,
          note: body.note,
        },
      });
      if (body.decision === 'APPROVE')
        return this.lifecycle.apply(id, 'CLOSE', actor, { note: body.note }, tx);
      if (!body.note) throw new DomainError('VALIDATION', 'ระบุสิ่งที่ต้องแก้ไข');
      await tx.need.update({ where: { id }, data: { lastVerifierNote: body.note } });
      const changes = await this.audit.record(tx, {
        actor,
        action: 'proof.request_changes',
        entityType: 'Need',
        entityId: id,
        meta: { note: body.note },
      });
      for (const h of this.proofChangesHooks) await h(tx, id, body.note, changes.id);
      return tx.need.findUniqueOrThrow({ where: { id } });
    });
  }

  /** Pausing hides a Need from lists and stops new gifts without changing its status (used after a report). */
  async pauseNeed(actor: Actor, id: string, paused: boolean, note: string) {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      const n = await tx.need.findUnique({ where: { id } });
      if (!n) throw new DomainError('NOT_FOUND', 'ไม่พบรายการ');
      await tx.need.update({
        where: { id },
        data: paused
          ? { pausedAt: this.clock.now(), pausedReason: note }
          : { pausedAt: null, pausedReason: null },
      });
      await this.audit.record(tx, {
        actor,
        action: paused ? 'need.pause' : 'need.unpause',
        entityType: 'Need',
        entityId: id,
        templeId: n.templeId,
        meta: { note },
      });
      return { ok: true };
    });
  }

  // ---- Temples -------------------------------------------------------------------------------
  async templeQueue() {
    return this.prisma.temple.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      include: {
        ownReceivers: true,
        members: { include: { user: { select: { displayName: true } } } },
        documents: { select: { id: true, purpose: true, sensitivity: true } },
      },
    });
  }

  /** Temple verification approves the temple and its own receiving account together. */
  async decideTemple(actor: Actor, id: string, body: z.infer<typeof TempleDecisionBody>) {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      const t = await tx.temple.findUnique({ where: { id }, include: { receiver: true } });
      if (!t) throw new DomainError('NOT_FOUND', 'ไม่พบวัด');
      if (t.status !== 'PENDING') throw new DomainError('CONFLICT', 'วัดนี้ดำเนินการแล้ว');
      if (body.decision !== 'APPROVE' && !body.note)
        throw new DomainError('VALIDATION', 'ระบุบันทึกการตรวจ');
      await tx.verificationDecision.create({
        data: {
          targetType: 'TEMPLE',
          targetId: id,
          verifierId: actor.userId,
          decision: body.decision,
          note: body.note,
        },
      });
      if (body.decision === 'APPROVE') {
        if (!t.receiver || !isInstitutionalAccountName(t.receiver.accountName))
          throw new DomainError('VALIDATION', 'ชื่อบัญชีต้องเป็นของวัดหรือมูลนิธิ ไม่ใช่บุคคล');
        await tx.temple.update({
          where: { id },
          data: { status: 'VERIFIED', verifiedAt: this.clock.now() },
        });
        await tx.receiver.update({
          where: { id: t.receiver.id },
          data: { verifiedAt: this.clock.now() },
        });
      } else if (body.decision === 'REJECT') {
        await tx.temple.update({ where: { id }, data: { status: 'REJECTED' } });
      }
      await this.audit.record(tx, {
        actor,
        action: `temple.${body.decision.toLowerCase()}`,
        entityType: 'Temple',
        entityId: id,
        templeId: id,
        before: { status: t.status },
        meta: { note: body.note },
      });
      return tx.temple.findUniqueOrThrow({ where: { id } });
    });
  }

  async suspendTemple(actor: Actor, id: string, suspended: boolean, reason: string) {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      const t = await tx.temple.findUnique({ where: { id } });
      if (!t) throw new DomainError('NOT_FOUND', 'ไม่พบวัด');
      if (suspended ? t.status !== 'VERIFIED' : t.status !== 'SUSPENDED')
        throw new DomainError('CONFLICT', suspended ? 'ระงับได้เฉพาะวัดที่ยืนยันแล้ว' : 'วัดนี้ไม่ได้ถูกระงับ');
      await tx.temple.update({
        where: { id },
        data: suspended
          ? { status: 'SUSPENDED', suspendedAt: this.clock.now(), suspendReason: reason }
          : { status: 'VERIFIED', suspendedAt: null, suspendReason: null },
      });
      await this.audit.record(tx, {
        actor,
        action: suspended ? 'temple.suspend' : 'temple.unsuspend',
        entityType: 'Temple',
        entityId: id,
        templeId: id,
        before: { status: t.status },
        meta: { reason },
      });
      return { ok: true };
    });
  }

  // ---- Receiving account change (2P) ------------------------------------------------------------
  /** Requested by the temple (abbot or steward). Takes effect only after 2 different Verifiers approve. */
  async requestReceiverChange(actor: Actor, templeId: string, body: ReceiverChangeBody) {
    assertTempleManager(actor, templeId);
    const requester = (actor as { userId: string }).userId;
    return this.prisma.$transaction(async (tx) => {
      if (await tx.receiverChangeRequest.findFirst({ where: { templeId, status: 'PENDING' } }))
        throw new DomainError('CONFLICT', 'มีคำขอเปลี่ยนบัญชีที่รอตรวจอยู่แล้ว');
      let data: Prisma.ReceiverUncheckedCreateInput;
      if (body.receiverType === 'FOUNDATION') {
        const f = await tx.foundation.findUnique({
          where: { id: body.foundationId ?? '' },
          include: { receivers: { where: { verifiedAt: { not: null } }, take: 1 } },
        });
        if (!f || !f.verifiedAt || !f.receivers[0])
          throw new DomainError('VALIDATION', 'มูลนิธินี้ยังไม่เป็นพันธมิตรที่ตรวจแล้ว');
        const fr = f.receivers[0];
        data = {
          type: 'FOUNDATION',
          foundationId: f.id,
          accountName: fr.accountName,
          bankCode: fr.bankCode,
          accountNumber: fr.accountNumber,
          promptPayTaxId: fr.promptPayTaxId,
          eDonationEnrolled: f.eDonationEnrolled,
          bankQrPayload: fr.bankQrPayload,
        };
      } else {
        if (!body.account || !body.passbookDocumentId)
          throw new DomainError('VALIDATION', 'ระบุบัญชีและแนบสมุดบัญชี');
        const pb = await tx.document.count({
          where: { id: body.passbookDocumentId, ownerId: requester, purpose: 'PASSBOOK' },
        });
        if (!pb) throw new DomainError('VALIDATION', 'เอกสารแนบไม่ถูกต้อง');
        data = {
          type: 'TEMPLE',
          templeId,
          ...body.account,
          eDonationEnrolled: body.eDonationEnrolled,
          passbookDocumentId: body.passbookDocumentId,
        };
      }
      const proposed = await tx.receiver.create({ data });
      const req = await tx.receiverChangeRequest.create({
        data: {
          templeId,
          proposedReceiverId: proposed.id,
          requestedById: requester,
          reason: body.reason,
        },
      });
      await this.audit.record(tx, {
        actor,
        action: 'receiver.change_request',
        entityType: 'ReceiverChangeRequest',
        entityId: req.id,
        templeId,
        after: { type: data.type, accountName: data.accountName, bank: data.bankCode },
        meta: { reason: body.reason },
      });
      return req;
    });
  }

  async receiverQueue() {
    const rows = await this.prisma.receiverChangeRequest.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      include: {
        temple: { include: { receiver: true } },
        proposedReceiver: true,
        requestedBy: { select: { displayName: true } },
        firstApprover: { select: { displayName: true } },
      },
    });
    return rows.map((r) => ({
      ...r,
      proposedInstitutional: isInstitutionalAccountName(r.proposedReceiver.accountName),
    }));
  }

  /**
   * 2P: the first approval only records; the second (by a different Verifier) switches the temple's receiving account.
   * Already-published Needs keep the receiver they were approved with; new Needs use the new one.
   */
  async decideReceiverChange(actor: Actor, id: string, approve: boolean, note?: string) {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      const req = await tx.receiverChangeRequest.findUnique({
        where: { id },
        include: { proposedReceiver: true },
      });
      if (!req) throw new DomainError('NOT_FOUND', 'ไม่พบคำขอ');
      const now = this.clock.now();
      await tx.verificationDecision.create({
        data: {
          targetType: 'RECEIVER_CHANGE',
          targetId: id,
          verifierId: actor.userId,
          decision: approve ? 'APPROVE' : 'REJECT',
          note,
        },
      });
      if (!approve) {
        if (req.status !== 'PENDING') throw new DomainError('CONFLICT', 'คำขอนี้ดำเนินการแล้ว');
        await tx.receiverChangeRequest.update({
          where: { id },
          data: { status: 'REJECTED', rejectedById: actor.userId, rejectedAt: now },
        });
        await this.audit.record(tx, {
          actor,
          action: 'receiver.change_reject',
          entityType: 'ReceiverChangeRequest',
          entityId: id,
          templeId: req.templeId,
          meta: { note },
        });
        return { status: 'REJECTED' as const };
      }
      if (!isInstitutionalAccountName(req.proposedReceiver.accountName))
        throw new DomainError('FORBIDDEN', 'บัญชีรับเงินต้องเป็นของวัดหรือมูลนิธิ ไม่ใช่บุคคล');
      const stage = receiverChangeApproval(req, actor.userId);
      if (stage === 'FIRST') {
        const u = await tx.receiverChangeRequest.updateMany({
          where: { id, status: 'PENDING', firstApproverId: null },
          data: { firstApproverId: actor.userId, firstApprovedAt: now },
        });
        if (!u.count) throw new DomainError('CONFLICT', 'คำขอถูกเปลี่ยนไปแล้ว กรุณาโหลดใหม่');
        await this.audit.record(tx, {
          actor,
          action: 'receiver.change_approve_1',
          entityType: 'ReceiverChangeRequest',
          entityId: id,
          templeId: req.templeId,
          meta: { note, approvals: '1/2' },
        });
        return { status: 'PENDING' as const, approvals: 1 };
      }
      const u = await tx.receiverChangeRequest.updateMany({
        where: { id, status: 'PENDING', secondApproverId: null },
        data: { status: 'APPROVED', secondApproverId: actor.userId, secondApprovedAt: now },
      });
      if (!u.count) throw new DomainError('CONFLICT', 'คำขอถูกเปลี่ยนไปแล้ว กรุณาโหลดใหม่');
      const temple = await tx.temple.findUniqueOrThrow({ where: { id: req.templeId } });
      await tx.receiver.update({
        where: { id: req.proposedReceiverId },
        data: { verifiedAt: now },
      });
      await tx.temple.update({
        where: { id: req.templeId },
        data: { receiverId: req.proposedReceiverId },
      });
      await this.audit.record(tx, {
        actor,
        action: 'receiver.change_approve_2',
        entityType: 'Receiver',
        entityId: req.proposedReceiverId,
        templeId: req.templeId,
        before: { receiverId: temple.receiverId },
        after: { receiverId: req.proposedReceiverId },
        meta: { requestId: id, firstApproverId: req.firstApproverId, note, approvals: '2/2' },
      });
      return { status: 'APPROVED' as const, approvals: 2 };
    });
  }

  // ---- Identities (A2) --------------------------------------------------------------------------
  async identityQueue() {
    const rows = await this.prisma.identityVerification.findMany({
      where: { OR: [{ status: 'ENDORSED' }, { status: 'SUBMITTED', position: 'ABBOT' }] },
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: { displayName: true } },
        temple: { select: { id: true, name: true, province: true, status: true } },
      },
    });
    const ids = rows.map((r) => r.id);
    const approvals = await this.prisma.verificationDecision.findMany({
      where: { targetType: 'IDENTITY', targetId: { in: ids }, decision: 'APPROVE' },
      select: { targetId: true, verifierId: true },
    });
    const dupChaya = await this.prisma.identityVerification.groupBy({
      by: ['chaya'],
      where: {
        chaya: { in: rows.map((r) => r.chaya).filter((c): c is string => !!c) },
        status: { in: ['APPROVED', 'ENDORSED', 'SUBMITTED'] },
      },
      _count: { _all: true },
    });
    return rows.map((r) => ({
      ...r,
      approvals: approvals.filter((a) => a.targetId === r.id).map((a) => a.verifierId),
      possibleDuplicate:
        !!r.chaya && (dupChaya.find((d) => d.chaya === r.chaya)?._count._all ?? 0) > 1,
    }));
  }

  // ---- A4: overdue proof ------------------------------------------------------------------------
  async overdue() {
    const now = this.clock.now();
    const rows = await this.prisma.need.findMany({
      where: { status: { in: ['FUNDED', 'EXPIRED'] } },
      include: {
        temple: { select: { id: true, name: true, province: true } },
        donations: { select: { donorId: true, amountSatang: true } },
        followUps: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
    });
    return rows
      .map((n) => {
        const raised = netRaised(n.donations);
        const ps = proofState(
          { status: n.status, fundedAt: n.fundedAt, expiredAt: n.expiredAt, raisedSatang: raised },
          now,
          this.policy,
        );
        const daysOverdue = ps.daysLeft === null ? 0 : Math.max(0, -ps.daysLeft);
        return {
          id: n.id,
          title: n.title,
          temple: n.temple,
          raisedSatang: raised,
          dueAt: ps.dueAt?.toISOString() ?? null,
          daysOverdue,
          escalated: ps.escalate || !!n.escalatedAt,
          overdue: ps.overdue,
          daysLeft: ps.daysLeft,
          blocked: ps.overdue,
          followUps: n.followUps,
        };
      })
      .filter((n) => n.overdue)
      .sort((a, b) => b.daysOverdue - a.daysOverdue);
  }

  /** UI-A4 "ใกล้ครบกำหนด (≤ 7 วัน)": funded, no proof yet, due within the window. */
  async dueSoon(withinDays = 7) {
    const now = this.clock.now();
    const rows = await this.prisma.need.findMany({
      where: { status: { in: ['FUNDED', 'EXPIRED'] } },
      include: {
        temple: { select: { id: true, name: true, province: true } },
        donations: { select: { donorId: true, amountSatang: true } },
        followUps: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
    });
    return rows
      .map((n) => {
        const raised = netRaised(n.donations);
        const ps = proofState(
          { status: n.status, fundedAt: n.fundedAt, expiredAt: n.expiredAt, raisedSatang: raised },
          now,
          this.policy,
        );
        return {
          id: n.id,
          title: n.title,
          temple: n.temple,
          raisedSatang: raised,
          dueAt: ps.dueAt?.toISOString() ?? null,
          daysLeft: ps.daysLeft,
          followUps: n.followUps,
          overdue: ps.overdue,
        };
      })
      .filter((n) => !n.overdue && n.daysLeft !== null && n.daysLeft <= withinDays)
      .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  }

  /** UI-A1 "หลักฐานรอปิด": proof submitted (FULFILLED), waiting for a Verifier to close. */
  async proofQueue() {
    const rows = await this.prisma.need.findMany({
      where: { status: 'FULFILLED' },
      orderBy: { fulfilledAt: 'asc' },
      include: {
        temple: { select: { id: true, name: true, province: true, status: true } },
        createdBy: { select: { displayName: true } },
      },
    });
    return rows.map((n) => ({
      id: n.id,
      title: n.title,
      type: n.type,
      category: n.category,
      urgent: n.urgent,
      targetSatang: n.targetSatang,
      endorsedAt: n.fulfilledAt?.toISOString() ?? null,
      temple: n.temple,
      createdBy: n.createdBy.displayName,
    }));
  }

  async followUp(actor: Actor, body: z.infer<typeof FollowUpBody>) {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      const f = await tx.needFollowUp.create({
        data: {
          needId: body.needId,
          verifierId: actor.userId,
          channel: body.channel,
          note: body.note,
        },
      });
      await this.audit.record(tx, {
        actor,
        action: 'need.follow_up',
        entityType: 'Need',
        entityId: body.needId,
        meta: { channel: body.channel, note: body.note },
      });
      return f;
    });
  }

  // ---- A5: audit log (read-only) ----------------------------------------------------------------
  private auditWhere(q: AuditQuery): Prisma.AuditLogWhereInput {
    const entity = ENTITY_FILTER[q.entity];
    return {
      ...(q.actor === 'VERIFIER'
        ? { actorKind: 'VERIFIER' }
        : q.actor === 'SYSTEM'
          ? { actorKind: 'SYSTEM' }
          : q.actor === 'TEMPLE'
            ? { actorKind: 'USER', actorRole: { notIn: ['DONOR', 'LIVE_HOST'] } }
            : {}),
      ...(entity ? { entityType: { in: entity } } : {}),
      ...(q.q
        ? {
            OR: [
              { entityId: { contains: q.q } },
              { action: { contains: q.q } },
              { actorId: { contains: q.q } },
            ],
          }
        : {}),
    };
  }

  async auditLog(q: AuditQuery) {
    const where = this.auditWhere(q);
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items: await this.withNames(items), total, page: q.page, pageSize: q.pageSize };
  }

  /** Human-readable actor and target names for the audit table (read-only lookup, nothing is changed). */
  private async withNames<
    T extends { actorId: string | null; entityType: string; entityId: string },
  >(rows: T[]) {
    const ids = (type: string) => [
      ...new Set(rows.filter((r) => r.entityType === type).map((r) => r.entityId)),
    ];
    const [users, needs, temples, rooms] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          id: {
            in: [
              ...new Set(rows.map((r) => r.actorId).filter((x): x is string => !!x)),
              ...ids('User'),
            ],
          },
        },
        select: { id: true, displayName: true },
      }),
      this.prisma.need.findMany({
        where: { id: { in: ids('Need') } },
        select: { id: true, title: true },
      }),
      this.prisma.temple.findMany({
        where: { id: { in: ids('Temple') } },
        select: { id: true, name: true },
      }),
      this.prisma.liveRoom.findMany({
        where: { id: { in: ids('LiveRoom') } },
        select: { id: true, title: true },
      }),
    ]);
    const name = new Map<string, string>([
      ...users.map((u) => [u.id, u.displayName] as const),
      ...needs.map((n) => [n.id, n.title] as const),
      ...temples.map((t) => [t.id, t.name] as const),
      ...rooms.map((r) => [r.id, r.title] as const),
    ]);
    return rows.map((r) => ({
      ...r,
      actorName: r.actorId ? (name.get(r.actorId) ?? null) : null,
      targetName: name.get(r.entityId) ?? null,
    }));
  }

  async auditCsv(actor: Actor, q: AuditQuery) {
    assertVerifier(actor);
    const rows = await this.prisma.auditLog.findMany({
      where: this.auditWhere(q),
      orderBy: { createdAt: 'desc' },
      take: 10_000,
    });
    const esc = (v: unknown) => {
      const s = v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v);
      // Neutralise spreadsheet formula injection.
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = [
      'createdAt',
      'actorKind',
      'actorId',
      'actorRole',
      'action',
      'entityType',
      'entityId',
      'before',
      'after',
      'meta',
    ];
    const lines = rows.map((r) =>
      [
        r.createdAt.toISOString(),
        r.actorKind,
        r.actorId,
        r.actorRole,
        r.action,
        r.entityType,
        r.entityId,
        r.before,
        r.after,
        r.meta,
      ]
        .map(esc)
        .join(','),
    );
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        actor,
        action: 'audit.export',
        entityType: 'AuditLog',
        entityId: 'export',
        meta: { rows: rows.length, filter: q },
      }),
    );
    return '﻿' + [header.join(','), ...lines].join('\r\n');
  }

  // ---- Reports ----------------------------------------------------------------------------------
  async report(actor: Actor | null, body: ReportBody) {
    return this.prisma.$transaction(async (tx) => {
      const r = await tx.report.create({
        data: {
          reporterId: actor?.kind === 'USER' ? actor.userId : null,
          targetType: body.targetType,
          targetId: body.targetId,
          reason: body.reason,
          detail: body.detail,
        },
      });
      // Health data exposure is always paused immediately (C6); other reasons pause only if the policy flag is on.
      if (
        body.targetType === 'NEED' &&
        (body.reason === 'HEALTH_DATA_EXPOSED' || this.policy.reportAutoPause)
      )
        await tx.need.updateMany({
          where: { id: body.targetId, pausedAt: null },
          data: { pausedAt: this.clock.now(), pausedReason: `report:${body.reason}` },
        });
      await tx.auditLog.create({
        data: {
          actorKind: actor?.kind === 'USER' ? 'USER' : 'SYSTEM',
          actorId: actor?.kind === 'USER' ? actor.userId : null,
          action: 'report.create',
          entityType: body.targetType === 'NEED' ? 'Need' : 'Temple',
          entityId: body.targetId,
          meta: { reportId: r.id, reason: body.reason },
        },
      });
      return { id: r.id };
    });
  }

  reports() {
    return this.prisma.report.findMany({
      where: { status: 'OPEN' },
      orderBy: { createdAt: 'asc' },
    });
  }

  async resolveReport(actor: Actor, id: string, dismiss: boolean, note: string) {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      await tx.report.update({
        where: { id },
        data: {
          status: dismiss ? 'DISMISSED' : 'RESOLVED',
          resolvedById: actor.userId,
          resolvedAt: this.clock.now(),
          resolution: note,
        },
      });
      await this.audit.record(tx, {
        actor,
        action: dismiss ? 'report.dismiss' : 'report.resolve',
        entityType: 'Report',
        entityId: id,
        meta: { note },
      });
      return { ok: true };
    });
  }
}
