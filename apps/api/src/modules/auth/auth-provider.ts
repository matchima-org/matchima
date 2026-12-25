import { Injectable } from '@nestjs/common';
import type { Env } from '../../config/env';
import { DomainError } from '../../domain/errors';

export interface LineIdentity {
  lineUserId: string;
  displayName: string;
}

/** LINE Login / LIFF ID-token verification, swappable (CLAUDE.md §6). */
export interface AuthProvider {
  readonly mode: 'fake' | 'line' | 'disabled';
  verifyIdToken(idToken: string): Promise<LineIdentity>;
}
export const AUTH_PROVIDER = Symbol('AUTH_PROVIDER');

/** Real LINE verification: https://developers.line.biz/en/reference/line-login/#verify-id-token */
@Injectable()
export class LineAuthProvider implements AuthProvider {
  readonly mode = 'line' as const;
  constructor(
    private readonly channelId: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}
  async verifyIdToken(idToken: string): Promise<LineIdentity> {
    const res = await this.fetchFn('https://api.line.me/oauth2/v2.1/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ id_token: idToken, client_id: this.channelId }),
    });
    if (!res.ok) throw new DomainError('UNAUTHENTICATED', 'เข้าสู่ระบบด้วย LINE ไม่สำเร็จ');
    const body = (await res.json()) as { sub?: string; name?: string; aud?: string };
    if (!body.sub || body.aud !== this.channelId)
      throw new DomainError('UNAUTHENTICATED', 'เข้าสู่ระบบด้วย LINE ไม่สำเร็จ');
    return { lineUserId: body.sub, displayName: body.name ?? 'ผู้ใช้ LINE' };
  }
}

/** Local/dev only: accepts "fake:<lineUserId>:<name>". Refused in production by env validation. */
export class FakeAuthProvider implements AuthProvider {
  readonly mode = 'fake' as const;
  async verifyIdToken(idToken: string): Promise<LineIdentity> {
    const m = /^fake:([A-Za-z0-9_-]{3,64}):(.{1,80})$/.exec(idToken);
    if (!m) throw new DomainError('UNAUTHENTICATED', 'เข้าสู่ระบบด้วย LINE ไม่สำเร็จ');
    return { lineUserId: m[1]!, displayName: m[2]! };
  }
}

/** SITE_MODE=preview only (env check): nobody can sign in, so every token is refused. Makes no network call. */
export class DisabledAuthProvider implements AuthProvider {
  readonly mode = 'disabled' as const;
  async verifyIdToken(): Promise<LineIdentity> {
    throw new DomainError('FORBIDDEN', 'ฉบับทดลองแสดงผล ยังไม่เปิดเข้าสู่ระบบ');
  }
}

/** The provider AUTH_PROVIDER names. Throws when LINE is chosen without its channel, so the api does not start. */
export function authProviderFromEnv(
  env: Pick<Env, 'AUTH_PROVIDER' | 'LINE_LOGIN_CHANNEL_ID'>,
): AuthProvider {
  if (env.AUTH_PROVIDER === 'disabled') return new DisabledAuthProvider();
  if (env.AUTH_PROVIDER === 'line') {
    if (!env.LINE_LOGIN_CHANNEL_ID)
      throw new Error('LINE_LOGIN_CHANNEL_ID is required when AUTH_PROVIDER=line');
    return new LineAuthProvider(env.LINE_LOGIN_CHANNEL_ID);
  }
  return new FakeAuthProvider();
}
