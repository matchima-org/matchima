import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { FastifyReply } from 'fastify';
import { DomainError, type DomainErrorCode } from '../domain/errors';

const STATUS: Record<DomainErrorCode, number> = {
  FORBIDDEN: 403,
  UNAUTHENTICATED: 401,
  NOT_FOUND: 404,
  INVALID_TRANSITION: 409,
  CONFLICT: 409,
  VALIDATION: 400,
  TEMPLE_BLOCKED: 403,
  DONATIONS_CLOSED: 409,
  OVER_TARGET: 422,
  TWO_PERSON_REQUIRED: 409,
  DUPLICATE_SLIP: 409,
  UNAVAILABLE: 503,
  ROOM_FULL: 409,
};

/** One error shape for the web app: { code, message (Thai), details? }. Never echoes request bodies. */
@Catch()
export class AppExceptionFilter implements ExceptionFilter {
  private readonly log = new Logger('http');
  catch(err: unknown, host: ArgumentsHost) {
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    if (err instanceof DomainError) {
      return reply
        .status(STATUS[err.code])
        .send({ code: err.code, message: err.message, details: err.details });
    }
    if (err instanceof HttpException) {
      const res = err.getResponse();
      const body = typeof res === 'string' ? { message: res } : (res as Record<string, unknown>);
      const status = err.getStatus();
      const code =
        (body.code as string) ??
        (status === 401
          ? 'UNAUTHENTICATED'
          : status === 403
            ? 'FORBIDDEN'
            : status === 404
              ? 'NOT_FOUND'
              : status === 429
                ? 'RATE_LIMITED'
                : 'ERROR');
      const message =
        status === 429
          ? 'ทำรายการบ่อยเกินไป กรุณารอสักครู่'
          : ((body.message as string) ?? 'เกิดข้อผิดพลาด');
      return reply.status(status).send({
        code,
        message: Array.isArray(message) ? message[0] : message,
        issues: body.issues,
      });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return reply.status(409).send({ code: 'CONFLICT', message: 'ข้อมูลนี้มีอยู่แล้ว' });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      return reply.status(404).send({ code: 'NOT_FOUND', message: 'ไม่พบข้อมูล' });
    }
    // Log the error class and message only — never the request body (C6).
    this.log.error(err instanceof Error ? `${err.name}: ${err.message}` : 'unknown error');
    return reply.status(500).send({ code: 'INTERNAL', message: 'ระบบขัดข้อง กรุณาลองใหม่อีกครั้ง' });
  }
}
