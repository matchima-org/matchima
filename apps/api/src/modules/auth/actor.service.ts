import { Injectable } from '@nestjs/common';
import type { MemberPosition, Role } from '@matchima/shared';
import { PrismaService, type Tx } from '../../common/prisma.service';
import type { Actor } from '../../domain/actor';

export const roleForPosition = (p: MemberPosition): Role =>
  p === 'ABBOT' ? 'ABBOT' : p === 'STEWARD' ? 'STEWARD' : 'MONK';

/**
 * Builds the Actor for a user. A sangha membership is *active* only when the temple member row is APPROVED
 * and a matching RoleAssignment was granted (which happens only after identity verification). Choosing a role in L0 grants nothing.
 */
@Injectable()
export class ActorService {
  constructor(private readonly prisma: PrismaService) {}

  async forUser(userId: string): Promise<Actor | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: { where: { revokedAt: null } },
        memberships: { where: { status: 'APPROVED', temple: { status: { not: 'REJECTED' } } } },
      },
    });
    if (!user || user.status !== 'ACTIVE') return null;
    return {
      kind: 'USER',
      userId,
      memberships: user.memberships.map((m) => ({
        templeId: m.templeId,
        position: m.position,
        active: user.roles.some(
          (r) => r.templeId === m.templeId && r.role === roleForPosition(m.position),
        ),
      })),
    };
  }

  private async holds(userId: string, role: Role): Promise<boolean> {
    return (
      (await this.prisma.roleAssignment.count({ where: { userId, role, revokedAt: null } })) > 0
    );
  }

  isVerifier(userId: string): Promise<boolean> {
    return this.holds(userId, 'VERIFIER');
  }

  /** Checks ลานสนทนา. Separate from the Verifier role: neither implies the other. */
  isBoardModerator(userId: string): Promise<boolean> {
    return this.holds(userId, 'BOARD_MODERATOR');
  }

  /**
   * Which of these members are ผู้ดูแลห้อง now. Read from the database on every action in a live room, never from a
   * token: a role taken back in /admin counts at once (owner decision 1).
   */
  async liveHosts(db: Tx, userIds: string[]): Promise<Set<string>> {
    if (!userIds.length) return new Set();
    const rows = await db.roleAssignment.findMany({
      where: {
        userId: { in: [...new Set(userIds)] },
        role: 'LIVE_HOST',
        revokedAt: null,
        user: { status: 'ACTIVE' },
      },
      select: { userId: true },
    });
    return new Set(rows.map((r) => r.userId));
  }

  async sessionUser(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        roles: { where: { revokedAt: null } },
        memberships: { include: { temple: { select: { name: true, status: true } } } },
      },
    });
    const actor = await this.forUser(userId);
    return {
      id: user.id,
      displayName: user.displayName,
      roleIntent: user.roleIntent,
      roles: user.roles.map((r) => ({ role: r.role, templeId: r.templeId })),
      identityVerified: actor?.kind === 'USER' && actor.memberships.some((m) => m.active),
      memberships: user.memberships.map((m) => ({
        id: m.id,
        templeId: m.templeId,
        templeName: m.temple.name,
        templeStatus: m.temple.status,
        position: m.position,
        status: m.status,
        active:
          actor?.kind === 'USER' &&
          actor.memberships.some((a) => a.templeId === m.templeId && a.active),
      })),
    };
  }
}
