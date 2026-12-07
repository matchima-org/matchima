import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { PrismaService } from '../../common/prisma.service';
import { CLOCK, addDays, type Clock } from '../../domain/clock';
import { DomainError } from '../../domain/errors';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export interface AccessClaims {
  sub: string;
  sid: string;
  aud: 'user' | 'admin';
}

/**
 * User sessions: short JWT access token + opaque refresh token (stored hashed, rotated on every use; reuse revokes all sessions).
 * Admin sessions: separate secret and audience, no refresh, server-side revocable via Session row.
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async issueUser(userId: string) {
    const refreshToken = randomBytes(48).toString('base64url');
    const session = await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: sha256(refreshToken),
        audience: 'user',
        expiresAt: addDays(this.clock.now(), this.env.REFRESH_TOKEN_TTL_DAYS),
      },
    });
    const accessToken = await this.jwt.signAsync(
      { sub: userId, sid: session.id, aud: 'user' } satisfies AccessClaims,
      {
        secret: this.env.JWT_SECRET,
        expiresIn: this.env.ACCESS_TOKEN_TTL_SECONDS,
      },
    );
    return { accessToken, refreshToken, expiresIn: this.env.ACCESS_TOKEN_TTL_SECONDS };
  }

  async refresh(refreshToken: string) {
    const now = this.clock.now();
    const s = await this.prisma.session.findUnique({
      where: { refreshTokenHash: sha256(refreshToken) },
    });
    if (!s || s.audience !== 'user') throw new DomainError('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบอีกครั้ง');
    if (s.revokedAt) {
      // Refresh-token reuse: someone replayed an old token. Revoke every session of this user.
      await this.prisma.session.updateMany({
        where: { userId: s.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      throw new DomainError('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบอีกครั้ง');
    }
    if (s.expiresAt <= now) throw new DomainError('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบอีกครั้ง');
    const next = await this.issueUser(s.userId);
    const nextSession = await this.prisma.session.findUniqueOrThrow({
      where: { refreshTokenHash: sha256(next.refreshToken) },
    });
    const rotated = await this.prisma.session.updateMany({
      where: { id: s.id, revokedAt: null },
      data: { revokedAt: now, replacedById: nextSession.id },
    });
    if (rotated.count !== 1) throw new DomainError('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบอีกครั้ง');
    return next;
  }

  async issueAdmin(userId: string) {
    const ttl = this.env.ADMIN_SESSION_TTL_SECONDS;
    const session = await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: sha256(randomBytes(32).toString('hex')),
        audience: 'admin',
        expiresAt: new Date(this.clock.now().getTime() + ttl * 1000),
      },
    });
    const accessToken = await this.jwt.signAsync(
      { sub: userId, sid: session.id, aud: 'admin' } satisfies AccessClaims,
      { secret: this.env.ADMIN_JWT_SECRET, expiresIn: ttl },
    );
    return { accessToken, expiresIn: ttl };
  }

  async verify(token: string, aud: 'user' | 'admin'): Promise<AccessClaims> {
    let claims: AccessClaims;
    try {
      claims = await this.jwt.verifyAsync<AccessClaims>(token, {
        secret: aud === 'admin' ? this.env.ADMIN_JWT_SECRET : this.env.JWT_SECRET,
        audience: aud,
      });
    } catch {
      throw new DomainError('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบ');
    }
    if (aud === 'admin') {
      // Admin sessions are checked server-side on every request so logout / revocation is immediate.
      const s = await this.prisma.session.findUnique({ where: { id: claims.sid } });
      if (!s || s.revokedAt || s.expiresAt <= this.clock.now() || s.audience !== 'admin')
        throw new DomainError('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบ');
    }
    return claims;
  }

  async revoke(sessionId: string) {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: this.clock.now() },
    });
  }
}
