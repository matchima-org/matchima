import 'server-only';
import type { MemberPosition } from '@sahadhammika/shared';
import { currentUser, type SessionUser } from './me';

export type ActiveMembership = SessionUser['memberships'][number] & { position: MemberPosition };

/** The temple the user acts for in LIFF: the requested one if active there, else the first active membership. */
export function activeMembership(user: SessionUser, templeId?: string): ActiveMembership | null {
  const active = user.memberships.filter((m) => m.active);
  return ((templeId && active.find((m) => m.templeId === templeId)) ||
    active[0] ||
    null) as ActiveMembership | null;
}

export async function liffUser() {
  return currentUser();
}
