import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../../common/audit.service';
import { PrismaService, type Tx } from '../../common/prisma.service';
import { SYSTEM, type Actor } from '../../domain/actor';
import { CLOCK, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';
import { BoardLifecycleService } from '../board/board-lifecycle.service';

export const ANONYMISED_NAME = 'ผู้ใช้ที่ลบบัญชีแล้ว';
/** Posts are deleted one by one, each with its AuditLog row: a very active member needs more than the usual 5 s. */
const ONE_BY_ONE = { timeout: 60_000 };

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
 * - ลานสนทนา follows the same two answers, also while the board is off (it may have been on before): everything the
 *   member wrote there is in the export, and anonymising deletes their posts and files from the site.
 */
@Injectable()
export class PrivacyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly board: BoardLifecycleService,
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
    const [board, live] = await Promise.all([this.boardData(id), this.liveData(id)]);
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, { actor, action: 'pdpa.export', entityType: 'User', entityId: id }),
    );
    return {
      exportedAt: this.clock.now().toISOString(),
      user: u,
      ...(board && { board }),
      ...(live && { live }),
    };
  }

  /** What is kept about the member from ห้องสนทนาสด, or null. There is no sound: none was ever recorded. */
  private async liveData(id: string) {
    const room = { select: { id: true, title: true, startsAt: true } };
    const [invited, rooms, reports, reminders] = await Promise.all([
      this.prisma.liveInvite.findMany({
        where: { userId: id },
        select: { seat: true, room },
      }),
      this.prisma.livePerson.findMany({
        where: { userId: id },
        select: {
          seat: true,
          createdAt: true,
          confirmedAt: true,
          consentVersion: true,
          removedAt: true,
          room,
        },
      }),
      this.prisma.liveReport.findMany({
        where: { reporterId: id },
        select: { roomId: true, reason: true, createdAt: true },
      }),
      this.prisma.liveReminder.findMany({
        where: { userId: id },
        select: { line: true, createdAt: true, sentAt: true, room },
      }),
    ]);
    const all = { invited, rooms, reports, reminders };
    return Object.values(all).some((x) => x.length > 0) ? all : null;
  }

  /**
   * Out of every live room, off every schedule. The confirmations given before speaking stay, like the consents of
   * MO-2-1; the sweep sends the member out of a room that is open.
   */
  private async leaveLive(tx: Tx, id: string, now: Date) {
    await tx.liveReminder.deleteMany({ where: { userId: id } });
    await tx.liveInvite.deleteMany({ where: { userId: id } });
    await tx.livePerson.deleteMany({ where: { userId: id, confirmedAt: null } });
    await tx.livePerson.updateMany({
      where: { userId: id, room: { status: { not: 'ENDED' } } },
      data: {
        removedAt: now,
        present: false,
        micOn: false,
        handAt: null,
        passAt: null,
        seat: 'LISTENER',
      },
    });
  }

  /** Everything the member left in ลานสนทนา, or null when there is nothing (the key is then absent). */
  private async boardData(id: string) {
    const [posts, saved, anumodana, reports, notices] = await Promise.all([
      this.prisma.boardPost.findMany({
        where: { authorId: id },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          kind: true,
          status: true,
          room: true,
          title: true,
          body: true,
          threadId: true,
          consentVersion: true,
          rulesAcceptedAt: true,
          mediaConsentAt: true,
          createdAt: true,
          publishedAt: true,
          deletedAt: true,
          tags: { select: { label: true, path: true } },
          media: {
            select: {
              kind: true,
              url: true,
              caption: true,
              name: true,
              transcript: true,
              createdAt: true,
              deletedAt: true,
            },
          },
        },
      }),
      this.prisma.boardSave.findMany({
        where: { userId: id },
        select: { postId: true, createdAt: true },
      }),
      this.prisma.boardAnumodana.findMany({
        where: { userId: id },
        select: { postId: true, createdAt: true },
      }),
      this.prisma.boardReport.findMany({
        where: { reporterId: id },
        select: { postId: true, reason: true, detail: true, createdAt: true },
      }),
      this.prisma.boardNotice.findMany({
        where: { userId: id },
        select: { kind: true, createdAt: true, readAt: true },
      }),
    ]);
    const all = { posts, saved, anumodana, reports, notices };
    return Object.values(all).some((x) => x.length > 0) ? all : null;
  }

  /** Same path as a member deleting their own post, so replies, reports and lists follow as usual. */
  private async leaveBoard(tx: Tx, id: string, now: Date) {
    const posts = await tx.boardPost.findMany({
      where: { authorId: id, status: { not: 'DELETED' } },
      select: { id: true },
    });
    for (const p of posts) await this.board.apply(tx, p.id, 'DELETE', SYSTEM);
    await tx.boardMedia.updateMany({
      where: { ownerId: id, deletedAt: null },
      data: { deletedAt: now },
    });
    await tx.boardSave.deleteMany({ where: { userId: id } });
    await tx.boardAnumodana.deleteMany({ where: { userId: id } });
    await tx.boardNotice.deleteMany({ where: { userId: id } });
    await tx.userSettings.updateMany({ where: { userId: id }, data: { notifyBoard: false } });
  }

  async anonymise(actor: Actor) {
    const id = userId(actor);
    return this.prisma.$transaction(async (tx) => {
      const u = await tx.user.findUniqueOrThrow({ where: { id }, include: { roles: true } });
      if (u.status === 'ANONYMISED') throw new DomainError('CONFLICT', 'บัญชีนี้ถูกลบแล้ว');
      const team = (r: { role: string }) => r.role === 'VERIFIER' || r.role === 'BOARD_MODERATOR';
      if (u.email || u.roles.some((r) => team(r) && !r.revokedAt))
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
      await this.leaveBoard(tx, id, now);
      await this.leaveLive(tx, id, now);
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
    }, ONE_BY_ONE);
  }
}
