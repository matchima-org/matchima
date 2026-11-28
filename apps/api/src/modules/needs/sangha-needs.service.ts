import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  CreateNeedBody,
  DocumentPurpose,
  EndorseBody,
  PolicyConfig,
  ProofBody,
  SanghaNeedRow,
  UpdateNeedBody,
} from '@sahadhammika/shared';
import { POLICY } from '../../config/config.module';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { activePosition, type Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { netRaised } from '../../domain/funding';
import { EDITABLE_STATUSES } from '../../domain/need-state-machine';
import {
  assertAbbotOf,
  assertCanCreateNeed,
  assertIsCreator,
  assertStewardOf,
} from '../../domain/permissions';
import { isTempleBlocked, proofState } from '../../domain/proof-deadline';
import { NeedLifecycleService } from './need-lifecycle.service';

const userId = (a: Actor) => {
  if (a.kind !== 'USER') throw new DomainError('FORBIDDEN', 'ไม่มีสิทธิ์');
  return a.userId;
};

/** Temple-side Need work (LIFF): create → edit → submit to abbot → abbot endorses → Verifier. Status changes go through NeedLifecycleService only (SM). */
@Injectable()
export class SanghaNeedsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly lifecycle: NeedLifecycleService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(POLICY) private readonly policy: PolicyConfig,
  ) {}

  async templeBlocked(templeId: string, tx: Tx | PrismaService = this.prisma) {
    const needs = await tx.need.findMany({
      where: { templeId, status: { in: ['FUNDED', 'EXPIRED'] } },
      select: {
        status: true,
        fundedAt: true,
        expiredAt: true,
        donations: { select: { donorId: true, amountSatang: true } },
      },
    });
    return isTempleBlocked(
      needs.map((n) => ({ ...n, raisedSatang: netRaised(n.donations) })),
      this.clock.now(),
      this.policy,
    );
  }

  /** Documents attached to a Need must be the caller's own uploads with the right purpose; health docs stay private (C6). */
  private async attach(
    tx: Tx,
    owner: string,
    needId: string,
    templeId: string,
    ids: string[],
    purpose: DocumentPurpose,
  ) {
    if (!ids.length) return;
    const n = await tx.document.count({
      where: { id: { in: ids }, ownerId: owner, purpose, OR: [{ needId: null }, { needId }] },
    });
    if (n !== new Set(ids).size) throw new DomainError('VALIDATION', 'เอกสารแนบไม่ถูกต้อง');
    await tx.document.updateMany({ where: { id: { in: ids } }, data: { needId, templeId } });
  }

  private assertDeadline(deadline: string) {
    if (new Date(deadline).getTime() <= this.clock.now().getTime())
      throw new DomainError('VALIDATION', 'วันปิดรับต้องเป็นวันในอนาคต');
  }

  async create(actor: Actor, body: CreateNeedBody) {
    const uid = userId(actor);
    this.assertDeadline(body.deadline);
    return this.prisma.$transaction(async (tx) => {
      const temple = await tx.temple.findUnique({ where: { id: body.templeId } });
      if (!temple) throw new DomainError('NOT_FOUND', 'ไม่พบวัด');
      assertCanCreateNeed(actor, temple, await this.templeBlocked(temple.id, tx));
      const need = await tx.need.create({
        data: {
          templeId: temple.id,
          createdById: uid,
          type: body.type,
          category: body.category,
          title: body.title,
          reason: body.reason,
          targetSatang: body.targetSatang,
          deadline: new Date(body.deadline),
          urgent: body.urgent,
        },
      });
      await this.attach(tx, uid, need.id, temple.id, body.evidenceDocumentIds, 'NEED_EVIDENCE');
      await this.attach(tx, uid, need.id, temple.id, body.photoDocumentIds, 'NEED_PHOTO');
      await this.attach(tx, uid, need.id, temple.id, body.medicalDocumentIds, 'MEDICAL_DOC');
      await this.audit.record(tx, {
        actor,
        action: 'need.create',
        entityType: 'Need',
        entityId: need.id,
        templeId: temple.id,
        after: { type: body.type, category: body.category, targetSatang: body.targetSatang },
      });
      return need;
    });
  }

  async update(actor: Actor, needId: string, body: UpdateNeedBody) {
    const uid = userId(actor);
    if (body.deadline) this.assertDeadline(body.deadline);
    return this.prisma.$transaction(async (tx) => {
      const need = await tx.need.findUnique({ where: { id: needId } });
      if (!need) throw new DomainError('NOT_FOUND', 'ไม่พบรายการ');
      assertIsCreator(actor, need);
      if (!EDITABLE_STATUSES.includes(need.status))
        throw new DomainError('INVALID_TRANSITION', 'แก้ไขได้เฉพาะรายการที่ยังไม่ส่งหรือถูกขอให้แก้ไข');
      const type = body.type ?? need.type;
      const target = body.targetSatang ?? need.targetSatang;
      if (type === 'SERVICE' ? target !== 0 : target < 100)
        throw new DomainError(
          'VALIDATION',
          type === 'SERVICE' ? 'บริการ: แสดงได้ ยังไม่รับปัจจัย' : 'ระบุยอดที่ต้องการ',
        );
      // Editing after "ขอแก้ไข" returns the Need to DRAFT (REVISE) — it must be endorsed again.
      if (need.status === 'CHANGES_REQUESTED')
        await this.lifecycle.apply(needId, 'REVISE', actor, {}, tx);
      const fresh = await tx.need.findUniqueOrThrow({ where: { id: needId } });
      const updated = await tx.need.updateMany({
        where: { id: needId, version: fresh.version, status: 'DRAFT' },
        data: {
          type: body.type,
          category: body.category,
          title: body.title,
          reason: body.reason,
          targetSatang: body.targetSatang,
          deadline: body.deadline ? new Date(body.deadline) : undefined,
          urgent: body.urgent,
          submittedAt: null,
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw new DomainError('CONFLICT', 'รายการถูกเปลี่ยนไปแล้ว กรุณาโหลดใหม่');
      await this.attach(
        tx,
        uid,
        needId,
        need.templeId,
        body.evidenceDocumentIds ?? [],
        'NEED_EVIDENCE',
      );
      await this.attach(tx, uid, needId, need.templeId, body.photoDocumentIds ?? [], 'NEED_PHOTO');
      await this.attach(
        tx,
        uid,
        needId,
        need.templeId,
        body.medicalDocumentIds ?? [],
        'MEDICAL_DOC',
      );
      await this.audit.record(tx, {
        actor,
        action: 'need.edit',
        entityType: 'Need',
        entityId: needId,
        templeId: need.templeId,
        before: { title: need.title, targetSatang: need.targetSatang },
        after: { title: body.title ?? need.title, targetSatang: target },
      });
      return tx.need.findUniqueOrThrow({ where: { id: needId } });
    });
  }

  /** "ส่งให้เจ้าอาวาสรับรอง" — sets submittedAt; status stays DRAFT until the abbot endorses. */
  async submit(actor: Actor, needId: string) {
    return this.prisma.$transaction(async (tx) => {
      const need = await tx.need.findUnique({ where: { id: needId } });
      if (!need) throw new DomainError('NOT_FOUND', 'ไม่พบรายการ');
      assertIsCreator(actor, need);
      if (need.status !== 'DRAFT')
        throw new DomainError('INVALID_TRANSITION', 'ส่งได้เฉพาะรายการร่าง');
      if (need.submittedAt) throw new DomainError('CONFLICT', 'ส่งให้เจ้าอาวาสแล้ว');
      if (need.deadline <= this.clock.now())
        throw new DomainError('VALIDATION', 'วันปิดรับผ่านไปแล้ว กรุณาแก้ไข');
      await tx.need.updateMany({
        where: { id: needId, version: need.version },
        data: { submittedAt: this.clock.now(), version: { increment: 1 } },
      });
      await this.audit.record(tx, {
        actor,
        action: 'need.submit',
        entityType: 'Need',
        entityId: needId,
        templeId: need.templeId,
      });
      await this.emitSubmitted(tx, need.id, need.templeId);
      return { ok: true };
    });
  }

  private submittedHooks: ((tx: Tx, needId: string, templeId: string) => Promise<void>)[] = [];
  onSubmitted(h: (tx: Tx, needId: string, templeId: string) => Promise<void>) {
    this.submittedHooks.push(h);
  }
  private async emitSubmitted(tx: Tx, needId: string, templeId: string) {
    for (const h of this.submittedHooks) await h(tx, needId, templeId);
  }

  /** M2 for the abbot: Needs waiting for endorsement. */
  async endorseQueue(actor: Actor, templeId: string) {
    assertAbbotOf(actor, templeId);
    return this.prisma.need.findMany({
      where: { templeId, status: 'DRAFT', submittedAt: { not: null } },
      orderBy: { submittedAt: 'asc' },
      include: {
        createdBy: { select: { displayName: true } },
        documents: { where: { bucket: 'PUBLIC' }, select: { id: true, purpose: true } },
      },
    });
  }

  /**
   * Abbot decision. ENDORSE → state machine (DRAFT → ENDORSED). RETURN / DECLINE are recorded as NeedEndorsement rows,
   * the Need stays DRAFT and goes back to the creator (submittedAt cleared).
   */
  async endorse(actor: Actor, needId: string, body: EndorseBody) {
    const abbotId = userId(actor);
    return this.prisma.$transaction(async (tx) => {
      const need = await tx.need.findUnique({ where: { id: needId } });
      if (!need) throw new DomainError('NOT_FOUND', 'ไม่พบรายการ');
      assertAbbotOf(actor, need.templeId);
      if (need.status !== 'DRAFT' || !need.submittedAt)
        throw new DomainError('INVALID_TRANSITION', 'รายการนี้ไม่ได้รอการรับรอง');
      if (body.decision !== 'ENDORSE' && !body.note)
        throw new DomainError('VALIDATION', 'ระบุเหตุผลถึงผู้แจ้ง');
      await tx.needEndorsement.create({
        data: {
          needId,
          abbotId,
          decision: body.decision,
          note: body.note,
          statementVersion: body.statementVersion,
        },
      });
      if (body.decision === 'ENDORSE')
        return this.lifecycle.apply(
          needId,
          'ENDORSE',
          actor,
          { note: body.note, meta: { statementVersion: body.statementVersion } },
          tx,
        );
      await tx.need.updateMany({
        where: { id: needId, version: need.version },
        data: { submittedAt: null, version: { increment: 1 } },
      });
      await this.audit.record(tx, {
        actor,
        action: `need.endorse_${body.decision.toLowerCase()}`,
        entityType: 'Need',
        entityId: needId,
        templeId: need.templeId,
        meta: { note: body.note },
      });
      return tx.need.findUniqueOrThrow({ where: { id: needId } });
    });
  }

  /** M2 / T-list: Needs of a temple for its members (includes non-public statuses). Health docs are never returned. */
  async templeNeeds(actor: Actor, templeId: string): Promise<SanghaNeedRow[]> {
    if (!activePosition(actor, templeId)) throw new DomainError('FORBIDDEN', 'เฉพาะสมาชิกของวัดนี้');
    const now = this.clock.now();
    const rows = await this.prisma.need.findMany({
      where: { templeId },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        donations: { select: { donorId: true, amountSatang: true } },
        endorsements: { orderBy: { createdAt: 'desc' }, take: 1 },
        createdBy: { select: { displayName: true } },
        _count: { select: { proofs: true } },
      },
    });
    return rows.map((n) => {
      const raised = netRaised(n.donations);
      const ps = proofState(
        { status: n.status, fundedAt: n.fundedAt, expiredAt: n.expiredAt, raisedSatang: raised },
        now,
        this.policy,
      );
      return {
        id: n.id,
        title: n.title,
        type: n.type,
        category: n.category,
        status: n.status,
        submitted: !!n.submittedAt,
        submittedAt: n.submittedAt?.toISOString() ?? null,
        endorsedAt: n.endorsedAt?.toISOString() ?? null,
        verifiedAt: n.verifiedAt?.toISOString() ?? null,
        createdById: n.createdById,
        createdByName: n.createdBy.displayName,
        reason: n.reason,
        urgent: n.urgent,
        donorCount: new Set(n.donations.filter((d) => d.amountSatang > 0).map((d) => d.donorId))
          .size,
        proofCount: n._count.proofs,
        targetSatang: n.targetSatang,
        raisedSatang: raised,
        deadline: n.deadline.toISOString(),
        createdAt: n.createdAt.toISOString(),
        lastVerifierNote: n.lastVerifierNote,
        lastAbbotDecision: n.endorsements[0]
          ? { decision: n.endorsements[0].decision, note: n.endorsements[0].note }
          : null,
        proofDueAt: ps.dueAt?.toISOString() ?? null,
        proofOverdue: ps.overdue,
        daysLeft: ps.daysLeft,
      };
    });
  }

  /**
   * T-proof: steward uploads receipt / delivery photos / report. Proof rows are append-only; a correction is a new row
   * referencing the original. When the required evidence is present the Need moves to FULFILLED (state machine checks).
   */
  async submitProof(actor: Actor, needId: string, body: ProofBody) {
    const uid = userId(actor);
    return this.prisma.$transaction(async (tx) => {
      const need = await tx.need.findUnique({ where: { id: needId } });
      if (!need) throw new DomainError('NOT_FOUND', 'ไม่พบรายการ');
      assertStewardOf(actor, need.templeId);
      if (!['FUNDED', 'EXPIRED', 'FULFILLED', 'OPEN'].includes(need.status))
        throw new DomainError('INVALID_TRANSITION', 'รายการนี้ยังไม่ต้องส่งหลักฐาน');
      if (need.status === 'OPEN' && need.type !== 'SERVICE')
        throw new DomainError('INVALID_TRANSITION', 'รายการนี้ยังไม่ครบยอด');
      if (
        body.correctsProofId &&
        !(await tx.proof.findFirst({ where: { id: body.correctsProofId, needId } }))
      )
        throw new DomainError('VALIDATION', 'ไม่พบหลักฐานเดิม');
      const docs = [...body.receiptDocumentIds, ...body.photoDocumentIds];
      if (!docs.length && !body.reportText)
        throw new DomainError('VALIDATION', 'แนบใบเสร็จหรือรูปการส่งมอบ');
      const own = await tx.document.findMany({ where: { id: { in: docs }, ownerId: uid } });
      const byId = new Map(own.map((d) => [d.id, d]));
      const created: Prisma.ProofCreateManyInput[] = [];
      const base = {
        needId,
        uploadedById: uid,
        spentSatang: body.spentSatang,
        surplusNote: body.surplusNote,
        messageToDonors: body.messageToDonors,
        correctsId: body.correctsProofId,
      };
      for (const id of body.receiptDocumentIds) {
        if (byId.get(id)?.purpose !== 'PROOF_RECEIPT')
          throw new DomainError('VALIDATION', 'ไฟล์ใบเสร็จไม่ถูกต้อง');
        created.push({ ...base, kind: 'RECEIPT', documentId: id });
      }
      for (const id of body.photoDocumentIds) {
        if (byId.get(id)?.purpose !== 'PROOF_PHOTO')
          throw new DomainError('VALIDATION', 'ไฟล์รูปไม่ถูกต้อง');
        created.push({ ...base, kind: 'DELIVERY_PHOTO', documentId: id });
      }
      if (body.reportText) created.push({ ...base, kind: 'REPORT', text: body.reportText });
      await tx.proof.createMany({ data: created });
      await tx.document.updateMany({
        where: { id: { in: docs } },
        data: { needId, templeId: need.templeId },
      });
      await this.audit.record(tx, {
        actor,
        action: body.correctsProofId ? 'proof.correct' : 'proof.submit',
        entityType: 'Need',
        entityId: needId,
        templeId: need.templeId,
        after: { files: docs.length, spentSatang: body.spentSatang, report: !!body.reportText },
        meta: { correctsProofId: body.correctsProofId },
      });
      if (need.status !== 'FULFILLED') {
        // Throws a friendly INVALID_TRANSITION when evidence is still incomplete (e.g. MATERIAL without delivery photo) — the uploaded rows stay.
        try {
          await this.lifecycle.apply(needId, 'FULFILL', actor, {}, tx);
        } catch (e) {
          if (!(e instanceof DomainError) || e.code !== 'INVALID_TRANSITION') throw e;
          return { status: need.status, complete: false, message: e.message };
        }
      }
      return { status: 'FULFILLED' as const, complete: true };
    });
  }
}
