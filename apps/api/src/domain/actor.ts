import type { MemberPosition } from '@sahadhammika/shared';

/** Who is acting. Built by the auth layer from RoleAssignment + TempleMember + IdentityVerification. */
export interface Membership {
  templeId: string;
  position: MemberPosition;
  /** Temple member approved AND identity verification approved. Only then are sangha permissions active. */
  active: boolean;
}

export type Actor =
  | { kind: 'USER'; userId: string; memberships: Membership[] }
  | { kind: 'VERIFIER'; userId: string }
  | { kind: 'SYSTEM' };

export const SYSTEM: Actor = { kind: 'SYSTEM' };

export function activePosition(actor: Actor, templeId: string): MemberPosition | null {
  if (actor.kind !== 'USER') return null;
  return actor.memberships.find((m) => m.templeId === templeId && m.active)?.position ?? null;
}

export function actorId(actor: Actor): string | null {
  return actor.kind === 'SYSTEM' ? null : actor.userId;
}

export function actorRoleLabel(actor: Actor, templeId?: string): string {
  if (actor.kind === 'SYSTEM') return 'SYSTEM';
  if (actor.kind === 'VERIFIER') return 'VERIFIER';
  return (templeId && activePosition(actor, templeId)) || 'DONOR';
}
