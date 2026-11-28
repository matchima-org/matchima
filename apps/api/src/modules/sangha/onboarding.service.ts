import { Inject, Injectable } from '@nestjs/common';
import type { DocumentPurpose, Prisma } from '@prisma/client';
import {
  type IdentityDecisionBody,
  type IdentitySubmitBody,
  type JoinTempleBody,
  type MemberPosition,
  type PolicyConfig,
  type RegisterTempleBody,
  type SanghaTempleProfile,
  type TempleMemberRow,
} from '@sahadhammika/shared';
import { randomInt } from 'node:crypto';
import { POLICY } from '../../config/config.module';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { activePosition, type Actor } from '../../domain/actor';
import { CLOCK, addDays, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { assertAbbotOf, assertCanApproveMember, assertVerifier } from '../../domain/permissions';
import { identityApproval } from '../../domain/two-person';
import { roleForPosition } from '../auth/actor.service';
import { bankName } from '../needs/need-views';

export type OnboardingEvent =
  | { type: 'identity.approved'; userId: string; templeId: string; position: MemberPosition }
  | { type: 'member.approved'; userId: string; templeId: string }
  | { type: 'identity.submitted'; identityId: string; templeId: string; needsAbbot: boolean };
export type OnboardingHook = (tx: Tx, e: OnboardingEvent) => Promise<void>;

const uid = (a: Actor) => {
  if (a.kind === 'SYSTEM') throw new DomainError('FORBIDDEN', 'ไม่มีสิทธิ์');
  return a.userId;
};

/**
 * Sangha onboarding (CLAUDE.md §5, PRD §13): choosing the monk/temple role grants nothing.
 * Path: invite code or join request → abbot approves membership (= endorses identity) → Verifier 6-item checklist
 * (abbots: 2 different Verifiers) → RoleAssignment granted.
 */
@Injectable()
export class OnboardingService {
  private hooks: OnboardingHook[] = [];
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(POLICY) private readonly policy: PolicyConfig,
  ) {}

  on(hook: OnboardingHook) {
    this.hooks.push(hook);
  }
  private async emit(tx: Tx, e: OnboardingEvent) {
    for (const h of this.hooks) await h(tx, e);
  }

  /** Documents referenced by a form must belong to the caller and have the expected purpose. */
  async assertOwnDocuments(
    tx: Tx,
    ownerId: string,
    ids: (string | undefined)[],
    purpose: DocumentPurpose,
  ) {
    const list = ids.filter((x): x is string => !!x);
    if (!list.length) return;
    const n = await tx.document.count({ where: { id: { in: list }, ownerId, purpose } });
    if (n !== new Set(list).size) throw new DomainError('VALIDATION', 'เอกสารแนบไม่ถูกต้อง');
  }

  searchTemples(q?: string) {
    return this.prisma.temple.findMany({
      where: {
        status: { in: ['VERIFIED', 'PENDING'] },
        ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
      },
      select: { id: true, name: true, province: true, district: true, kind: true, status: true },
      take: 20,
      orderBy: { name: 'asc' },
    });
  }

  async joinWithCode(actor: Actor, body: JoinTempleBody) {
    uid(actor);
    return this.prisma.$transaction(async (tx) => {
      const now = this.clock.now();
      const code = await tx.inviteCode.findUnique({ where: { code: body.inviteCode } });
      if (!code || code.revokedAt || code.expiresAt <= now)
        throw new DomainError('VALIDATION', 'รหัสเชิญไม่ถูกต้องหรือหมดอายุ');
      if (code.position !== body.position)
        throw new DomainError('VALIDATION', 'รหัสเชิญนี้ใช้กับบทบาทอื่น');
      const used = await tx.inviteCode.updateMany({
        where: { id: code.id, usedCount: { lt: code.maxUses } },
        data: { usedCount: { increment: 1 } },
      });
      if (!used.count) throw new DomainError('VALIDATION', 'รหัสเชิญถูกใช้ไปแล้ว');
      const member = await this.createPendingMember(
        tx,
        actor,
        code.templeId,
        code.position,
        code.id,
      );
      return member;
    });
  }

  async requestToJoin(actor: Actor, templeId: string, position: MemberPosition) {
    if (position === 'ABBOT')
      throw new DomainError('VALIDATION', 'เจ้าอาวาสลงทะเบียนผ่านการลงทะเบียนวัด');
    return this.prisma.$transaction((tx) =>
      this.createPendingMember(tx, actor, templeId, position, null),
    );
  }

  private async createPendingMember(
    tx: Tx,
    actor: Actor,
    templeId: string,
    position: MemberPosition,
    inviteCodeId: string | null,
  ) {
    const userId = uid(actor);
    const temple = await tx.temple.findUnique({ where: { id: templeId } });
    if (!temple || temple.status === 'REJECTED') throw new DomainError('NOT_FOUND', 'ไม่พบวัด');
    const existing = await tx.templeMember.findUnique({
      where: { templeId_userId: { templeId, userId } },
    });
    if (existing && existing.status !== 'REJECTED' && existing.status !== 'REMOVED')
      throw new DomainError('CONFLICT', 'ท่านส่งคำขอเข้าวัดนี้แล้ว');
    const member = existing
      ? await tx.templeMember.update({
          where: { id: existing.id },
          data: { status: 'PENDING', position, inviteCodeId, approvedAt: null, approvedById: null },
        })
      : await tx.templeMember.create({ data: { templeId, userId, position, inviteCodeId } });
    await tx.user.update({ where: { id: userId }, data: { roleIntent: 'SANGHA' } });
    await this.audit.record(tx, {
      actor,
      action: 'member.request',
      entityType: 'TempleMember',
      entityId: member.id,
      templeId,
      after: { position, viaInvite: !!inviteCodeId },
    });
    return member;
  }

  async submitIdentity(actor: Actor, body: IdentitySubmitBody) {
    const userId = uid(actor);
    return this.prisma.$transaction(async (tx) => {
      const member = await tx.templeMember.findUnique({
        where: { templeId_userId: { templeId: body.templeId, userId } },
      });
      if (!member || (member.status !== 'PENDING' && member.status !== 'APPROVED'))
        throw new DomainError('VALIDATION', 'กรุณาใช้รหัสเชิญหรือส่งคำขอเข้าวัดก่อน');
      if (member.position !== body.position)
        throw new DomainError('VALIDATION', 'สถานะในวัดไม่ตรงกับคำขอ');
      const open = await tx.identityVerification.findFirst({
        where: { userId, templeId: body.templeId, status: { in: ['SUBMITTED', 'ENDORSED'] } },
      });
      if (open) throw new DomainError('CONFLICT', 'มีคำขอยืนยันตัวตนที่กำลังตรวจอยู่แล้ว');
      await this.assertOwnDocuments(tx, userId, [body.ordinationDocumentId], 'ORDINATION_CERT');
      await this.assertOwnDocuments(tx, userId, [body.selfieDocumentId], 'SELFIE_WITH_CERT');
      await this.assertOwnDocuments(tx, userId, [body.appointmentDocumentId], 'APPOINTMENT_LETTER');
      const isAbbot = body.position === 'ABBOT';
      // An abbot who already approved this membership has vouched for the member: identity starts ENDORSED.
      const preEndorsed = !isAbbot && member.status === 'APPROVED' && !!member.approvedById;
      const idv = await tx.identityVerification.create({
        data: {
          userId,
          templeId: body.templeId,
          position: body.position,
          chaya: body.chaya,
          formerName: body.formerName,
          pansa: body.pansa,
          ordinationDocumentId: body.ordinationDocumentId,
          selfieDocumentId: body.selfieDocumentId,
          appointmentDocumentId: body.appointmentDocumentId,
          consentAt: this.clock.now(),
          requiredApprovals: isAbbot ? 2 : 1,
          status: preEndorsed ? 'ENDORSED' : 'SUBMITTED',
          endorsedById: preEndorsed ? member.approvedById : null,
          endorsedAt: preEndorsed ? this.clock.now() : null,
        },
      });
      if (body.position === 'STEWARD' && body.appointmentDocumentId)
        await tx.templeMember.update({
          where: { id: member.id },
          data: { appointmentDocumentId: body.appointmentDocumentId },
        });
      await this.audit.record(tx, {
        actor,
        action: 'identity.submit',
        entityType: 'IdentityVerification',
        entityId: idv.id,
        templeId: body.templeId,
        after: { position: body.position },
      });
      await this.emit(tx, {
        type: 'identity.submitted',
        identityId: idv.id,
        templeId: body.templeId,
        needsAbbot: !isAbbot && !preEndorsed,
      });
      return idv;
    });
  }

  /** T5: pending members + identities awaiting the abbot. */
  /** T1/T5 header: temple facts + the current receiving account (read-only here; changes need 2 Verifiers). */
  async templeProfile(actor: Actor, templeId: string): Promise<SanghaTempleProfile> {
    const position = activePosition(actor, templeId);
    if (!position) throw new DomainError('FORBIDDEN', 'เฉพาะสมาชิกของวัดนี้');
    const t = await this.prisma.temple.findUnique({
      where: { id: templeId },
      include: { receiver: { include: { foundation: { select: { name: true } } } } },
    });
    if (!t) throw new DomainError('NOT_FOUND', 'ไม่พบวัด');
    const r = t.receiver;
    return {
      id: t.id,
      name: t.name,
      kind: t.kind,
      province: t.province,
      district: t.district,
      status: t.status,
      myPosition: position,
      receiver: r
        ? {
            type: r.type,
            accountName: r.accountName,
            bankName: bankName(r.bankCode),
            accountNumberLast4: r.accountNumber.slice(-4),
            eDonationEnrolled: r.eDonationEnrolled,
            foundationName: r.foundation?.name ?? null,
          }
        : null,
    };
  }

  async templeMembers(actor: Actor, templeId: string): Promise<TempleMemberRow[]> {
    const pos = activePosition(actor, templeId);
    if (pos !== 'ABBOT' && pos !== 'STEWARD')
      throw new DomainError('FORBIDDEN', 'เฉพาะเจ้าอาวาสหรือไวยาวัจกรของวัดนี้');
    const members = await this.prisma.templeMember.findMany({
      where: { templeId, status: { in: ['PENDING', 'APPROVED'] } },
      include: { user: { select: { displayName: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const identities = await this.prisma.identityVerification.findMany({
      where: { templeId, userId: { in: members.map((m) => m.userId) } },
      orderBy: { createdAt: 'desc' },
      select: { userId: true, status: true, chaya: true },
    });
    return members.map((m) => {
      const idv = identities.find((i) => i.userId === m.userId);
      return {
        id: m.id,
        userId: m.userId,
        displayName: idv?.chaya ?? m.user.displayName,
        position: m.position,
        status: m.status,
        identityStatus: idv?.status ?? null,
      };
    });
  }

  /** Abbot approves (or declines) a monk/novice/steward. Approval also endorses a submitted identity. */
  async decideMember(
    actor: Actor,
    templeId: string,
    memberId: string,
    approve: boolean,
    note?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const m = await tx.templeMember.findUnique({ where: { id: memberId } });
      if (!m || m.templeId !== templeId) throw new DomainError('NOT_FOUND', 'ไม่พบคำขอ');
      assertCanApproveMember(actor, m);
      if (m.status !== 'PENDING') throw new DomainError('CONFLICT', 'คำขอนี้ดำเนินการแล้ว');
      const now = this.clock.now();
      const abbotId = uid(actor);
      await tx.templeMember.update({
        where: { id: m.id },
        data: approve
          ? { status: 'APPROVED', approvedById: abbotId, approvedAt: now }
          : { status: 'REJECTED' },
      });
      const idv = await tx.identityVerification.findFirst({
        where: { userId: m.userId, templeId, status: 'SUBMITTED' },
      });
      if (idv)
        await tx.identityVerification.update({
          where: { id: idv.id },
          data: approve
            ? { status: 'ENDORSED', endorsedById: abbotId, endorsedAt: now }
            : { status: 'REJECTED' },
        });
      await this.audit.record(tx, {
        actor,
        action: approve ? 'member.approve' : 'member.decline',
        entityType: 'TempleMember',
        entityId: m.id,
        templeId,
        meta: { note },
      });
      if (approve) {
        await this.emit(tx, { type: 'member.approved', userId: m.userId, templeId });
        await this.grantIfComplete(tx, actor, m.userId, templeId);
      }
      return { ok: true };
    });
  }

  async createInvite(actor: Actor, templeId: string, position: 'MONK' | 'NOVICE' | 'STEWARD') {
    assertAbbotOf(actor, templeId);
    return this.prisma.$transaction(async (tx) => {
      for (let i = 0; i < 5; i++) {
        const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
        if (await tx.inviteCode.findUnique({ where: { code } })) continue;
        const inv = await tx.inviteCode.create({
          data: {
            code,
            templeId,
            position,
            createdById: uid(actor),
            expiresAt: addDays(this.clock.now(), this.policy.inviteCodeValidDays),
          },
        });
        await this.audit.record(tx, {
          actor,
          action: 'invite.create',
          entityType: 'InviteCode',
          entityId: inv.id,
          templeId,
          after: { position },
        });
        return { code: inv.code, position: inv.position, expiresAt: inv.expiresAt };
      }
      throw new DomainError('CONFLICT', 'สร้างรหัสไม่สำเร็จ กรุณาลองใหม่');
    });
  }

  /** Verifier decision on an identity (UI-A2, 6-item checklist). Abbot identities need 2 different Verifiers (2P). */
  async decideIdentity(actor: Actor, identityId: string, body: IdentityDecisionBody) {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      const idv = await tx.identityVerification.findUnique({ where: { id: identityId } });
      if (!idv) throw new DomainError('NOT_FOUND', 'ไม่พบคำขอ');
      const ready = idv.position === 'ABBOT' ? ['SUBMITTED', 'ENDORSED'] : ['ENDORSED'];
      if (!ready.includes(idv.status))
        throw new DomainError(
          'INVALID_TRANSITION',
          idv.status === 'SUBMITTED' ? 'รอเจ้าอาวาสรับรองก่อน' : 'คำขอนี้ดำเนินการแล้ว',
        );
      const prior = await tx.verificationDecision.findMany({
        where: { targetType: 'IDENTITY', targetId: idv.id, decision: 'APPROVE' },
      });
      const priorIds = prior.map((p) => p.verifierId);
      const checklistNeeded = Object.entries(body.checklist).filter(
        ([k]) => idv.position === 'ABBOT' || k !== 'phoneConfirmed',
      );
      if (body.decision === 'APPROVE' && !checklistNeeded.every(([, v]) => v))
        throw new DomainError('VALIDATION', 'ต้องผ่าน checklist ครบก่อนอนุมัติ');
      if (body.decision !== 'APPROVE' && !body.note)
        throw new DomainError('VALIDATION', 'ระบุบันทึกการตรวจ');
      let complete = false;
      if (body.decision === 'APPROVE')
        complete = identityApproval(idv.requiredApprovals, priorIds, actor.userId, idv.userId);
      await tx.verificationDecision.create({
        data: {
          targetType: 'IDENTITY',
          targetId: idv.id,
          verifierId: actor.userId,
          decision: body.decision,
          checklist: body.checklist as Prisma.InputJsonValue,
          note: body.note,
        },
      });
      const status =
        body.decision === 'REJECT'
          ? 'REJECTED'
          : body.decision === 'REQUEST_CHANGES'
            ? 'CHANGES_REQUESTED'
            : complete
              ? 'APPROVED'
              : idv.status;
      await tx.identityVerification.update({
        where: { id: idv.id },
        data: { status, approvedAt: complete ? this.clock.now() : null },
      });
      await this.audit.record(tx, {
        actor,
        action: `identity.${body.decision.toLowerCase()}`,
        entityType: 'IdentityVerification',
        entityId: idv.id,
        templeId: idv.templeId,
        before: { status: idv.status },
        after: { status },
        meta: {
          position: idv.position,
          approvals: `${priorIds.length + (body.decision === 'APPROVE' ? 1 : 0)}/${idv.requiredApprovals}`,
          note: body.note,
        },
      });
      if (complete) {
        if (idv.position === 'ABBOT')
          await tx.templeMember.updateMany({
            where: { templeId: idv.templeId, userId: idv.userId, status: 'PENDING' },
            data: { status: 'APPROVED', approvedById: actor.userId, approvedAt: this.clock.now() },
          });
        await this.grantIfComplete(tx, actor, idv.userId, idv.templeId);
      }
      return {
        status,
        approvals: priorIds.length + (body.decision === 'APPROVE' ? 1 : 0),
        required: idv.requiredApprovals,
      };
    });
  }

  /** Grants the sangha role once BOTH membership and identity are approved. Idempotent. */
  private async grantIfComplete(tx: Tx, actor: Actor, userId: string, templeId: string) {
    const member = await tx.templeMember.findUnique({
      where: { templeId_userId: { templeId, userId } },
    });
    const idv = await tx.identityVerification.findFirst({
      where: { userId, templeId, status: 'APPROVED' },
    });
    if (!member || member.status !== 'APPROVED' || !idv) return;
    const role = roleForPosition(member.position);
    const has = await tx.roleAssignment.findFirst({
      where: { userId, templeId, role, revokedAt: null },
    });
    if (has) return;
    await tx.roleAssignment.create({
      data: { userId, templeId, role, grantedById: actor.kind === 'SYSTEM' ? null : actor.userId },
    });
    await this.audit.record(tx, {
      actor,
      action: 'role.grant',
      entityType: 'User',
      entityId: userId,
      templeId,
      after: { role, templeId },
    });
    await this.emit(tx, { type: 'identity.approved', userId, templeId, position: member.position });
  }

  /** T0: register a temple. Temple, its own receiving account and the registrant's membership start PENDING. */
  async registerTemple(actor: Actor, body: RegisterTempleBody) {
    const userId = uid(actor);
    return this.prisma.$transaction(async (tx) => {
      await this.assertOwnDocuments(tx, userId, [body.passbookDocumentId], 'PASSBOOK');
      await this.assertOwnDocuments(tx, userId, [body.appointmentDocumentId], 'APPOINTMENT_LETTER');
      await this.assertOwnDocuments(tx, userId, body.photoDocumentIds, 'TEMPLE_PHOTO');
      const temple = await tx.temple.create({
        data: {
          kind: body.kind,
          name: body.name,
          province: body.province,
          district: body.district,
          registryNo: body.registryNo,
          lat: body.lat,
          lng: body.lng,
          registeredById: userId,
          photoDocumentId: body.photoDocumentIds[0],
        },
      });
      const receiver = await tx.receiver.create({
        data: {
          type: 'TEMPLE',
          templeId: temple.id,
          accountName: body.receiver.accountName,
          bankCode: body.receiver.bankCode,
          accountNumber: body.receiver.accountNumber,
          promptPayTaxId: body.receiver.promptPayTaxId,
          eDonationEnrolled: body.eDonationEnrolled,
          eDonationUnitNo: body.eDonationUnitNo,
          passbookDocumentId: body.passbookDocumentId,
        },
      });
      await tx.temple.update({ where: { id: temple.id }, data: { receiverId: receiver.id } });
      await tx.document.updateMany({
        where: { id: { in: [body.passbookDocumentId, ...body.photoDocumentIds] } },
        data: { templeId: temple.id },
      });
      await tx.templeMember.create({
        data: {
          templeId: temple.id,
          userId,
          position: body.position,
          appointmentDocumentId: body.appointmentDocumentId,
        },
      });
      await tx.user.update({ where: { id: userId }, data: { roleIntent: 'SANGHA' } });
      await this.audit.record(tx, {
        actor,
        action: 'temple.register',
        entityType: 'Temple',
        entityId: temple.id,
        templeId: temple.id,
        after: { name: body.name, kind: body.kind, eDonationEnrolled: body.eDonationEnrolled },
      });
      return { id: temple.id, status: temple.status };
    });
  }
}
