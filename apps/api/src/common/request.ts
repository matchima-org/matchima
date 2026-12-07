import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import type { Actor } from '../domain/actor';

export interface AuthedRequest extends FastifyRequest {
  actor?: Actor;
  sessionId?: string;
}

/** The authenticated Actor (USER or VERIFIER), set by the auth guards. */
export const CurrentActor = createParamDecorator((_: unknown, ctx: ExecutionContext): Actor => {
  const req = ctx.switchToHttp().getRequest<AuthedRequest>();
  if (!req.actor) throw new Error('CurrentActor used on an unauthenticated route');
  return req.actor;
});

export const OptionalActor = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Actor | undefined => {
    return ctx.switchToHttp().getRequest<AuthedRequest>().actor;
  },
);
