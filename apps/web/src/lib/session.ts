import 'server-only';
import { cookies } from 'next/headers';
import { randomBytes } from 'node:crypto';

/**
 * BFF session: the api's tokens live only in httpOnly cookies; browser JS never sees them.
 * Mutations from the browser go through /bff/* and must echo the CSRF cookie in a header (double submit).
 */
export const ACCESS = 'sd_at';
export const REFRESH = 'sd_rt';
export const CSRF = 'sd_csrf';
export const CSRF_HEADER = 'x-sd-csrf';
/** Verifier session (separate audience, no refresh: sign in again after ADMIN_SESSION_TTL). */
export const ADMIN = 'sd_adm';

const secure = process.env.NODE_ENV === 'production';

export async function setSession(tokens: {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt?: string;
}) {
  const jar = await cookies();
  const base = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  jar.set(ACCESS, tokens.accessToken, { ...base, maxAge: 15 * 60 });
  jar.set(REFRESH, tokens.refreshToken, { ...base, maxAge: 30 * 24 * 3600, path: '/' });
  jar.set(CSRF, randomBytes(24).toString('base64url'), {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 24 * 3600,
  });
}

/**
 * True in the last third of an access token's life. Only reads when it was issued and when it ends; whether it is valid
 * is for the api to say.
 */
export function endsSoon(token: string, now = Date.now()): boolean {
  try {
    const { iat, exp } = JSON.parse(
      Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'),
    ) as { iat: number; exp: number };
    return exp - now / 1000 < (exp - iat) / 3;
  } catch {
    return false;
  }
}

export async function clearSession() {
  const jar = await cookies();
  for (const n of [ACCESS, REFRESH, CSRF]) jar.delete(n);
}

export async function accessToken(): Promise<string | null> {
  return (await cookies()).get(ACCESS)?.value ?? null;
}
export async function refreshToken(): Promise<string | null> {
  return (await cookies()).get(REFRESH)?.value ?? null;
}

export async function setAdminSession(token: string, ttlSeconds: number) {
  const jar = await cookies();
  jar.set(ADMIN, token, {
    httpOnly: true,
    secure,
    sameSite: 'strict',
    path: '/',
    maxAge: ttlSeconds,
  });
  if (!jar.get(CSRF))
    jar.set(CSRF, randomBytes(24).toString('base64url'), {
      httpOnly: false,
      secure,
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 3600,
    });
}

export async function clearAdminSession() {
  (await cookies()).delete(ADMIN);
}

export async function adminToken(): Promise<string | null> {
  return (await cookies()).get(ADMIN)?.value ?? null;
}
