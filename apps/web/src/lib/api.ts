import 'server-only';
import { headers as requestHeaders } from 'next/headers';
import { API_URL } from './env';
import { accessToken, adminToken } from './session';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Server-side call to the api. Public reads are cached briefly; reads for one visitor never are. `auth: 'optional'`
 * sends the session when there is one (pages everyone may read, where a member sees more).
 */
export async function api<T>(
  path: string,
  init: RequestInit & { auth?: boolean | 'optional'; admin?: boolean; revalidate?: number } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('accept', 'application/json');
  if (init.auth || init.admin) {
    const tok = init.admin ? await adminToken() : await accessToken();
    if (tok) headers.set('authorization', `Bearer ${tok}`);
    else if (init.auth !== 'optional') throw new ApiError(401, 'UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบ');
    // The api limits requests per address. Without the visitor's own, everyone signed in would share this server's.
    const from = (await requestHeaders()).get('x-forwarded-for');
    if (from) headers.set('x-forwarded-for', from);
  }
  const res = await fetch(`${API_URL}/v1${path}`, {
    ...init,
    headers,
    ...(init.auth || init.admin
      ? { cache: 'no-store' as const }
      : { next: { revalidate: init.revalidate ?? 30 } }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    throw new ApiError(res.status, body.code ?? 'ERROR', body.message ?? 'เกิดข้อผิดพลาด');
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Returns null on 404 so pages can call notFound(). */
export async function apiOrNull<T>(
  path: string,
  init?: Parameters<typeof api>[1],
): Promise<T | null> {
  try {
    return await api<T>(path, init);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/**
 * The same for a page whose address carries an id: also null on 400, which is what the api answers to an id it could
 * never have given out. An address like that is a page that is not there, not a fault of the site.
 */
export async function apiByIdOrNull<T>(
  path: string,
  init?: Parameters<typeof api>[1],
): Promise<T | null> {
  try {
    return await api<T>(path, init);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}
