import 'server-only';
import { redirect } from 'next/navigation';
import { api, ApiError } from './api';
import { adminToken } from './session';

export type AdminMe = { id: string; displayName: string };

/** Verifier pages: signed-in Verifier or redirect to the admin login. */
export async function requireAdmin(): Promise<AdminMe> {
  if (!(await adminToken())) redirect('/admin/login');
  try {
    return await api<AdminMe>('/admin/me', { admin: true });
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) redirect('/admin/login');
    throw e;
  }
}

export const adminApi = <T>(path: string) => api<T>(path, { admin: true });
