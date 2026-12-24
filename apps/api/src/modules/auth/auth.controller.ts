import { Body, Controller, Get, HttpCode, Inject, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AdminLoginBody, DevLoginBody, LiffLoginBody, RefreshBody } from '@matchima/shared';
import bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';
import { z } from 'zod';
import { BOARD, type BoardConfig } from '../../config/board';
import { LIVE, type LiveConfig } from '../../config/live';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { AuditService } from '../../common/audit.service';
import { PrismaService } from '../../common/prisma.service';
import { type AuthedRequest, CurrentActor } from '../../common/request';
import { ApiZodBody, ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { DomainError } from '../../domain/errors';
import { ActorService } from './actor.service';
import { AUTH_PROVIDER, type AuthProvider } from './auth-provider';
import { Authed, Staff } from './guards';
import { TokenService } from './token.service';

const RoleIntentBody = z.object({ intent: z.enum(['LAY', 'SANGHA']) });

@ApiTags('auth')
@Controller()
export class AuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly actors: ActorService,
    private readonly audit: AuditService,
    @Inject(AUTH_PROVIDER) private readonly provider: AuthProvider,
    @Inject(ENV) private readonly env: Env,
    @Inject(BOARD) private readonly board: BoardConfig,
    @Inject(LIVE) private readonly live: LiveConfig,
  ) {}

  /** The role BOARD_MODERATOR counts for something only while one of its two parts of the site is open. */
  private get moderated() {
    return this.board.enabled || this.live.enabled;
  }

  /** LIFF / LINE Login: verify the LINE ID token, upsert the user (always a Donor), issue our own JWT. */
  @Post('auth/liff')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiZodBody(LiffLoginBody)
  async liff(@Body(new ZodPipe(LiffLoginBody)) body: LiffLoginBody) {
    const id = await this.provider.verifyIdToken(body.idToken);
    let user = await this.prisma.user.findUnique({ where: { lineUserId: id.lineUserId } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          lineUserId: id.lineUserId,
          displayName: id.displayName,
          roles: { create: { role: 'DONOR' } },
        },
      });
    }
    if (user.status !== 'ACTIVE') throw new DomainError('UNAUTHENTICATED', 'บัญชีนี้ถูกปิดแล้ว');
    return this.tokens.issueUser(user.id);
  }

  private assertDevMode() {
    if (this.env.NODE_ENV === 'production' || this.provider.mode !== 'fake')
      throw new DomainError('NOT_FOUND', 'Not found');
  }

  /** Dev login (fake mode only, never in production): pick a seeded user. */
  @Post('auth/dev-login')
  @HttpCode(200)
  @ApiZodBody(DevLoginBody)
  async devLogin(@Body(new ZodPipe(DevLoginBody)) body: { userId: string }) {
    this.assertDevMode();
    const user = await this.prisma.user.findUnique({ where: { id: body.userId } });
    if (!user || !user.lineUserId) throw new DomainError('NOT_FOUND', 'ไม่พบผู้ใช้');
    return this.tokens.issueUser(user.id);
  }

  @Get('auth/dev-users')
  async devUsers() {
    this.assertDevMode();
    const users = await this.prisma.user.findMany({
      where: { lineUserId: { not: null }, status: 'ACTIVE' },
      include: {
        roles: { where: { revokedAt: null } },
        memberships: { include: { temple: { select: { name: true } } } },
      },
      orderBy: { id: 'asc' },
      take: 100,
    });
    return users.map((u) => ({
      id: u.id,
      displayName: u.displayName,
      roles: [...new Set(u.roles.map((r) => r.role))],
      temples: u.memberships.map((m) => `${m.temple.name} · ${m.position} · ${m.status}`),
    }));
  }

  @Post('auth/refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiZodBody(RefreshBody)
  refresh(@Body(new ZodPipe(RefreshBody)) body: { refreshToken: string }) {
    return this.tokens.refresh(body.refreshToken);
  }

  @Post('auth/logout')
  @HttpCode(204)
  @Authed()
  async logout(@Req() req: AuthedRequest) {
    if (req.sessionId) await this.tokens.revoke(req.sessionId);
  }

  @Get('me')
  @Authed()
  me(@CurrentActor() actor: Actor) {
    return this.actors.sessionUser((actor as { userId: string }).userId);
  }

  /** L0: remember which menu the user wants. Grants nothing (sangha roles need invite/approval + identity). */
  @Post('me/role-intent')
  @HttpCode(200)
  @Authed()
  @ApiZodBody(RoleIntentBody)
  async roleIntent(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(RoleIntentBody)) body: z.infer<typeof RoleIntentBody>,
  ) {
    const userId = (actor as { userId: string }).userId;
    await this.prisma.user.update({ where: { id: userId }, data: { roleIntent: body.intent } });
    return this.actors.sessionUser(userId);
  }

  /**
   * Team login: email + password + TOTP (2FA). Separate session audience. A board moderator without the Verifier role
   * gets in only while ลานสนทนา or ห้องสนทนาสด is on, and only to their pages.
   */
  @Post('admin/auth/login')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiZodBody(AdminLoginBody)
  async adminLogin(@Body(new ZodPipe(AdminLoginBody)) body: AdminLoginBody) {
    const fail = () => new DomainError('UNAUTHENTICATED', 'อีเมล รหัสผ่าน หรือรหัส 2FA ไม่ถูกต้อง');
    const user = await this.prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    // Always run bcrypt to keep timing similar for unknown emails.
    const ok = await bcrypt.compare(
      body.password,
      user?.passwordHash ?? '$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv',
    );
    if (!user || !ok || !user.totpSecret || user.status !== 'ACTIVE') throw fail();
    if (!authenticator.check(body.totp, user.totpSecret)) throw fail();
    const verifier = await this.actors.isVerifier(user.id);
    if (!verifier && !(this.moderated && (await this.actors.isBoardModerator(user.id))))
      throw fail();
    const t = await this.tokens.issueAdmin(user.id);
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        actor: { kind: verifier ? 'VERIFIER' : 'MODERATOR', userId: user.id },
        action: 'admin.login',
        entityType: 'User',
        entityId: user.id,
      }),
    );
    return { ...t, user: { id: user.id, displayName: user.displayName } };
  }

  @Post('admin/auth/logout')
  @HttpCode(204)
  @Staff()
  async adminLogout(@Req() req: AuthedRequest) {
    if (req.sessionId) await this.tokens.revoke(req.sessionId);
  }

  /** Who is signed in to the back office, and which of the two team roles they hold (the menu follows the roles). */
  @Get('admin/me')
  @Staff()
  async adminMe(@CurrentActor() actor: Actor) {
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: (actor as { userId: string }).userId },
      include: {
        roles: {
          where: {
            revokedAt: null,
            role: { in: this.moderated ? ['VERIFIER', 'BOARD_MODERATOR'] : ['VERIFIER'] },
          },
          select: { role: true },
          orderBy: { role: 'asc' },
        },
      },
    });
    return { id: u.id, displayName: u.displayName, roles: u.roles };
  }
}
