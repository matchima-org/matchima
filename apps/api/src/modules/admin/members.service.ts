import { Injectable } from '@nestjs/common';
import type { AdminMemberRequestRow, AdminMemberView } from '@matchima/shared';
import { AuditService } from '../../common/audit.service';
import { PrismaService } from '../../common/prisma.service';
import type { Actor } from '../../domain/actor';
import { DomainError } from '../../domain/errors';
import { assertVerifier } from '../../domain/permissions';

/**
 * /admin/members (board MC-Admin-Members, work order step 7). Read-only: data requests and one member's account.
 * Every view of member data writes an AuditLog row in the same transaction as the read.
 * Requests are not processed here: real deletion only when the owner orders it (MO-2-1, MO-7-2).
 */
@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async requests(actor: Actor): Promise<AdminMemberRequestRow[]> {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.pdpaRequest.findMany({
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        take: 200,
        include: { user: { select: { id: true, displayName: true } } },
      });
      await this.audit.record(tx, {
        actor,
        action: 'member.requests.view',
        entityType: 'PdpaRequest',
        entityId: 'list',
        meta: { count: rows.length },
      });
      return rows.map((r) => ({
        id: r.id,
        userId: r.user.id,
        displayName: r.user.displayName,
        kind: r.kind,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        completedAt: r.completedAt?.toISOString() ?? null,
      }));
    });
  }

  async member(actor: Actor, id: string): Promise<AdminMemberView> {
    assertVerifier(actor);
    return this.prisma.$transaction(async (tx) => {
      const u = await tx.user.findUnique({
        where: { id },
        include: {
          settings: true,
          roles: { where: { revokedAt: null }, select: { role: true } },
          consents: { orderBy: { acceptedAt: 'asc' } },
          pdpaRequests: { orderBy: { createdAt: 'desc' } },
        },
      });
      if (!u) throw new DomainError('NOT_FOUND', 'ไม่พบสมาชิก');
      await this.audit.record(tx, {
        actor,
        action: 'member.view',
        entityType: 'User',
        entityId: u.id,
      });
      return {
        id: u.id,
        displayName: u.displayName,
        status: u.status,
        lineLinked: !!u.lineUserId,
        createdAt: u.createdAt.toISOString(),
        roles: [...new Set(u.roles.map((r) => r.role))],
        notify: {
          lessons: u.settings?.notifyLessons ?? false,
          givingReports: u.settings?.notifyGivingReports ?? true,
          news: u.settings?.notifyNews ?? false,
        },
        consents: u.consents.map((c) => ({
          kind: c.kind,
          version: c.version,
          acceptedAt: c.acceptedAt.toISOString(),
        })),
        requests: u.pdpaRequests.map((r) => ({
          id: r.id,
          kind: r.kind,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    });
  }
}
