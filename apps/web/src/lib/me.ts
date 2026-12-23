import 'server-only';
import { cache } from 'react';
import { api } from './api';
import { accessToken } from './session';

export interface SessionUser {
  id: string;
  displayName: string;
  roleIntent: string | null;
  roles: { role: string; templeId: string | null }[];
  identityVerified: boolean;
  memberships: {
    id: string;
    templeId: string;
    templeName: string;
    templeStatus: string;
    position: string;
    status: string;
    active: boolean;
  }[];
}

/**
 * Current user or null. Expired access tokens count as signed out here; the BFF refreshes on the next call.
 * The frame, the header and the page all ask: one page asks the api once.
 */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  if (!(await accessToken())) return null;
  try {
    return await api<SessionUser>('/me', { auth: true });
  } catch {
    return null;
  }
});
