import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../../common/audit.service';
import { PrismaService } from '../../common/prisma.service';
import type { Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';

export const ANONYMISED_NAME = 'ผู้ใช้ที่ลบบัญชีแล้ว';

const userId = (a: Actor) => {
  if (a.kind !== 'USER') throw new DomainError('FORBIDDEN', 'ไม่มีสิทธิ์');
  return a.userId;
};

/**
 * PDPA requests from the person themself.
 * - export: everything we hold about them, as JSON. Document files are listed, not embedded (their contents
 *   are available on request through the team: identity/medical files are private, C6).
 * - delete = anonymise: profile cleared and LINE unlinked; Donation / Slip / Proof / AuditLog / decisions are
 *   append-only and kept, now pointing at an anonymous user.
 */
@Injectable()
export class PrivacyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async export(actor: Actor) {
    const id = userId(actor);
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: {
        id: true,
        displayName: true,
        roleIntent: true,
        status: true,
        createdAt: true,
        roles: { select: { role: true, templeId: true, grantedAt: true, revokedAt: true } },
        memberships: {
          select: {
            position: true,
            status: true,
            createdAt: true,
            temple: { select: { name: true } },
          },
        },
        identities: {
          select: {
            position: true,
            chaya: true,
            formerName: true,
            pansa: true,
            status: true,
            consentAt: true,
            createdAt: true,
            temple: { select: { name: true } },
          },
        },
        donations: {
          orderBy: { createdAt: 'asc' },
          select: {
            kind: true,
            amountSatang: true,
            anonymous: true,
            createdAt: true,
            need: { select: { id: true, title: true } },
          },
        },
        slips: {
          orderBy: { createdAt: 'asc' },
          select: { status: true, claimedSatang: true, createdAt: true, needId: true },
        },
        follows: { select: { createdAt: true, temple: { select: { id: true, name: true } } } },
        documents: { select: { id: true, purpose: true, mimeType: true, createdAt: true } },
        reports: {
          select: { targetType: true, targetId: true, reason: true, status: true, createdAt: true },
        },
        notifications: { select: { template: true, status: true, createdAt: true, sentAt: true } },
      },
    });
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, { actor, action: 'pdpa.export', entityType: 'User', entityId: id }),
    );
    return { exportedAt: this.clock.now().toISOString(), user: u };
  }

  async anonymise(actor: Actor) {
    const id = userId(actor);
    return this.prisma.$transaction(async (tx) => {
      const u = await tx.user.findUniqueOrThrow({ where: { id }, include: { roles: true } });
      if (u.status === 'ANONYMISED') throw new DomainError('CONFLICT', 'บัญชีนี้ถูกลบแล้ว');
      if (u.email || u.roles.some((r) => r.role === 'VERIFIER' && !r.revokedAt))
        throw new DomainError('FORBIDDEN', 'บัญชีทีมตรวจสอบต้องปิดผ่านผู้ดูแลระบบ');
      const now = this.clock.now();
      const activeRoles = u.roles
        .filter((r) => !r.revokedAt)
        .map((r) => ({ role: r.role, templeId: r.templeId }));
      await tx.user.update({
        where: { id },
        data: {
          displayName: ANONYMISED_NAME,
          lineUserId: null,
          roleIntent: null,
          status: 'ANONYMISED',
        },
      });
      await tx.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.roleAssignment.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.templeMember.updateMany({
        where: { userId: id, status: { in: ['PENDING', 'APPROVED'] } },
        data: { status: 'REMOVED' },
      });
      await tx.templeFollow.deleteMany({ where: { userId: id } });
      await tx.notificationOutbox.updateMany({
        where: { userId: id, status: { in: ['PENDING', 'FAILED'] } },
        data: { status: 'DEAD', lastError: 'user anonymised' },
      });
      // No names in the log row: only what was revoked.
      await this.audit.record(tx, {
        actor,
        action: 'pdpa.anonymise',
        entityType: 'User',
        entityId: id,
        after: { status: 'ANONYMISED' },
        meta: { revokedRoles: activeRoles },
      });
      return { status: 'ANONYMISED' as const };
    });
  }
}
