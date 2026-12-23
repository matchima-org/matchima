import 'server-only';
import { redirect } from 'next/navigation';
import { adminHome, type AdminRole } from '@/components/admin/nav';
import { api, ApiError } from './api';
import { adminToken } from './session';

export type AdminMe = { id: string; displayName: string; roles: { role: string }[] };

/**
 * Admin pages: someone signed in to /admin with the role the page is for, or a redirect. Every page is a Verifier's
 * unless it says otherwise; moderators of ลานสนทนา have only /admin/board (owner decision 3). The api checks again.
 */
export async function requireAdmin(role: AdminRole = 'VERIFIER'): Promise<AdminMe> {
  if (!(await adminToken())) redirect('/admin/login');
  let me: AdminMe;
  try {
    me = await api<AdminMe>('/admin/me', { admin: true });
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) redirect('/admin/login');
    throw e;
  }
  const roles = me.roles.map((r) => r.role);
  if (roles.includes(role)) return me;
  redirect(adminHome(roles));
}

export const adminApi = <T>(path: string) => api<T>(path, { admin: true });
