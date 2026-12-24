import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
  applyDecorators,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { MemberPosition } from '@matchima/shared';
import { BOARD, type BoardConfig } from '../../config/board';
import { LIVE, type LiveConfig } from '../../config/live';
import type { AuthedRequest } from '../../common/request';
import { DomainError } from '../../domain/errors';
import { ActorService } from './actor.service';
import { TokenService } from './token.service';

const bearer = (req: AuthedRequest) => {
  const h = req.headers.authorization;
  return h?.startsWith('Bearer ') ? h.slice(7) : null;
};

/** Any signed-in LINE user (donor menu). */
@Injectable()
export class UserGuard implements CanActivate {
  constructor(
    private readonly tokens: TokenService,
    private readonly actors: ActorService,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const token = bearer(req);
    if (!token) throw new DomainError('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบด้วย LINE');
    const claims = await this.tokens.verify(token, 'user');
    const actor = await this.actors.forUser(claims.sub);
    if (!actor) throw new DomainError('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบด้วย LINE');
    req.actor = actor;
    req.sessionId = claims.sid;
    return true;
  }
}

/** Attaches the actor when a valid token is present; never rejects. For public endpoints that personalise. */
@Injectable()
export class OptionalUserGuard implements CanActivate {
  constructor(private readonly inner: UserGuard) {}
  async canActivate(ctx: ExecutionContext) {
    try {
      await this.inner.canActivate(ctx);
    } catch {
      /* anonymous */
    }
    return true;
  }
}

/** Verifier (admin) — separate token audience + secret, TOTP-backed session. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly tokens: TokenService,
    private readonly actors: ActorService,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const token = bearer(req);
    if (!token) throw new DomainError('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบทีมตรวจสอบ');
    const claims = await this.tokens.verify(token, 'admin');
    if (!(await this.actors.isVerifier(claims.sub)))
      throw new DomainError('FORBIDDEN', 'เฉพาะทีมตรวจสอบ');
    req.actor = { kind: 'VERIFIER', userId: claims.sub };
    req.sessionId = claims.sid;
    return true;
  }
}

/** Moderator of ลานสนทนา: the same admin sign-in, a different role. Opens the board queue and /admin/live, no more. */
@Injectable()
export class BoardModeratorGuard implements CanActivate {
  constructor(
    private readonly tokens: TokenService,
    private readonly actors: ActorService,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const token = bearer(req);
    if (!token) throw new DomainError('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบผู้ตรวจ');
    const claims = await this.tokens.verify(token, 'admin');
    if (!(await this.actors.isBoardModerator(claims.sub)))
      throw new DomainError('FORBIDDEN', 'เฉพาะผู้ตรวจลานสนทนา');
    req.actor = { kind: 'MODERATOR', userId: claims.sub };
    req.sessionId = claims.sid;
    return true;
  }
}

/** Anyone with a team role (who am I, sign out): a Verifier, or a moderator while there is something to moderate. */
@Injectable()
export class StaffGuard implements CanActivate {
  constructor(
    private readonly verifier: AdminGuard,
    private readonly moderator: BoardModeratorGuard,
    @Inject(BOARD) private readonly board: BoardConfig,
    @Inject(LIVE) private readonly live: LiveConfig,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    try {
      return await this.verifier.canActivate(ctx);
    } catch (e) {
      if (!(this.board.enabled || this.live.enabled)) throw e;
      if (!(e instanceof DomainError) || e.code !== 'FORBIDDEN') throw e;
      return this.moderator.canActivate(ctx);
    }
  }
}

export const SANGHA_POSITIONS = 'sangha:positions';

/**
 * Sangha endpoints: requires an *active* (approved + identity-verified) membership.
 * Optionally restricted to positions, e.g. @Sangha('ABBOT'). Temple-level checks happen in services.
 */
@Injectable()
export class SanghaGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const actor = req.actor;
    if (!actor || actor.kind !== 'USER')
      throw new DomainError('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบด้วย LINE');
    const positions = this.reflector.getAllAndOverride<MemberPosition[] | undefined>(
      SANGHA_POSITIONS,
      [ctx.getHandler(), ctx.getClass()],
    );
    const active = actor.memberships.filter((m) => m.active);
    if (!active.length) throw new DomainError('FORBIDDEN', 'ต้องยืนยันตัวตนกับวัดก่อนใช้งานส่วนนี้');
    if (positions?.length && !active.some((m) => positions.includes(m.position)))
      throw new DomainError('FORBIDDEN', 'บทบาทของท่านใช้งานส่วนนี้ไม่ได้');
    return true;
  }
}

export const Authed = () => applyDecorators(UseGuards(UserGuard), ApiBearerAuth('user'));
export const Sangha = (...positions: MemberPosition[]) =>
  applyDecorators(
    SetMetadata(SANGHA_POSITIONS, positions),
    UseGuards(UserGuard, SanghaGuard),
    ApiBearerAuth('user'),
  );
export const Admin = () => applyDecorators(UseGuards(AdminGuard), ApiBearerAuth('admin'));
export const Staff = () => applyDecorators(UseGuards(StaffGuard), ApiBearerAuth('admin'));
