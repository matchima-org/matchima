import { Injectable } from '@nestjs/common';
import {
  CONSENT_KINDS,
  SANGHA_ROLES,
  type AccountUpdateInput,
  type AccountView,
  type ConsentInput,
  type DataRequestInput,
} from '@matchima/shared';
import { AuditService } from '../../common/audit.service';
import { PrismaService } from '../../common/prisma.service';
import type { Actor } from '../../domain/actor';
import { DomainError } from '../../domain/errors';
import { OutboxService } from '../notifications/outbox.service';

const userId = (a: Actor) => {
  if (a.kind !== 'USER') throw new DomainError('FORBIDDEN', 'ไม่มีสิทธิ์');
  return a.userId;
};

/**
 * Matchima.org account (work order step 2): profile name, LINE notification choices, sign-up consent, and
 * data requests. A delete *request* only queues a PdpaRequest for the team; the actual deletion is done only
 * when the owner orders it (work order step 2). Every change is audited in the same transaction.
 */
@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  async view(actor: Actor): Promise<AccountView> {
    const id = userId(actor);
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id },
      include: {
        settings: true,
        roles: { where: { revokedAt: null }, select: { role: true } },
        consents: { orderBy: { acceptedAt: 'asc' } },
        pdpaRequests: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });
    const s = u.settings;
    return {
      displayName: u.displayName,
      lineLinked: !!u.lineUserId,
      createdAt: u.createdAt.toISOString(),
      locale: s?.locale ?? 'th',
      onboarded: !!s?.onboardedAt,
      notify: {
        lessons: s?.notifyLessons ?? false,
        givingReports: s?.notifyGivingReports ?? true,
        news: s?.notifyNews ?? false,
      },
      roles: [...new Set(u.roles.map((r) => r.role))],
      roleIntent: u.roleIntent,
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
  }

  async update(actor: Actor, input: AccountUpdateInput) {
    const id = userId(actor);
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUniqueOrThrow({
        where: { id },
        include: { settings: true },
      });
      if (input.displayName !== undefined)
        await tx.user.update({ where: { id }, data: { displayName: input.displayName } });
      const data = {
        ...(input.notifyLessons !== undefined && { notifyLessons: input.notifyLessons }),
        ...(input.notifyGivingReports !== undefined && {
          notifyGivingReports: input.notifyGivingReports,
        }),
        ...(input.notifyNews !== undefined && { notifyNews: input.notifyNews }),
        ...(input.onboarded && !before.settings?.onboardedAt && { onboardedAt: new Date() }),
      };
      await tx.userSettings.upsert({
        where: { userId: id },
        create: { userId: id, ...data },
        update: data,
      });
      // Names are personal data: the log says what changed, not the values.
      await this.audit.record(tx, {
        actor,
        action: 'account.update',
        entityType: 'User',
        entityId: id,
        meta: { fields: Object.keys(input) },
      });
    });
    return this.view(actor);
  }

  async consent(actor: Actor, input: ConsentInput) {
    const id = userId(actor);
    const missing = CONSENT_KINDS.filter((k) => !input.accepted.includes(k));
    if (missing.length) throw new DomainError('VALIDATION', 'ต้องยอมรับครบทุกข้อ');
    await this.prisma.$transaction(async (tx) => {
      const have = await tx.consent.findMany({ where: { userId: id, version: input.version } });
      const add = CONSENT_KINDS.filter((k) => !have.some((h) => h.kind === k));
      if (!add.length) return;
      await tx.consent.createMany({
        data: add.map((kind) => ({ userId: id, kind, version: input.version })),
      });
      await this.audit.record(tx, {
        actor,
        action: 'account.consent',
        entityType: 'User',
        entityId: id,
        meta: { version: input.version, kinds: add },
      });
      // Sign-up finished: switch LINE to the member menu (step 8), unless a temple role already gave the sangha
      // menu. Fake notifier unless NOTIFIER=line; the key makes it once per person.
      const sangha = await tx.roleAssignment.count({
        where: { userId: id, revokedAt: null, role: { in: [...SANGHA_ROLES] } },
      });
      if (!sangha)
        await this.outbox.enqueue(tx, [
          { userId: id, key: `richmenu-member:${id}`, payload: { template: 'richmenu.member' } },
        ]);
    });
    return this.view(actor);
  }

  /** One open request per kind; asking again returns the open one. */
  async request(actor: Actor, input: DataRequestInput) {
    const id = userId(actor);
    return this.prisma.$transaction(async (tx) => {
      const open = await tx.pdpaRequest.findFirst({
        where: { userId: id, kind: input.kind, status: 'PENDING' },
      });
      if (open) return { id: open.id, kind: open.kind, status: open.status, created: false };
      const r = await tx.pdpaRequest.create({ data: { userId: id, kind: input.kind } });
      await this.audit.record(tx, {
        actor,
        action: 'pdpa.request',
        entityType: 'PdpaRequest',
        entityId: r.id,
        meta: { kind: r.kind },
      });
      return { id: r.id, kind: r.kind, status: r.status, created: true };
    });
  }
}
