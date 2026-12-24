import { Global, Injectable, Module } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Role } from '@matchima/shared';
import { actorId, actorRoleLabel, type Actor } from '../domain/actor';
import type { Tx } from './prisma.service';

/** Keys that must never be written to the audit log (C6: health data, documents, tokens). */
const FORBIDDEN_KEYS =
  /(password|token|secret|totp|health|medical|diagnos|symptom|accountNumber|documentUrl|signedUrl|idToken)/i;

export function sanitize(value: unknown, depth = 0): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  if (depth > 4) return '[…]';
  if (Array.isArray(value))
    return value.slice(0, 50).map((v) => sanitize(v, depth + 1) ?? null) as Prisma.InputJsonValue;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    const out: Record<string, Prisma.InputJsonValue | null> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.test(k)) continue;
      out[k] = sanitize(v, depth + 1) ?? null;
    }
    return out;
  }
  if (typeof value === 'string') return value.length > 500 ? value.slice(0, 500) + '…' : value;
  return value as Prisma.InputJsonValue;
}

export interface AuditEntry {
  actor: Actor;
  action: string;
  entityType: string;
  entityId: string;
  templeId?: string;
  /** Role to write when the actor's kind does not say it (ผู้ดูแลห้อง is a member's role). */
  role?: Role;
  before?: unknown;
  after?: unknown;
  meta?: unknown;
}

/** Every state change and every Verifier action writes one row here, inside the caller's transaction. */
@Injectable()
export class AuditService {
  async record(tx: Tx, e: AuditEntry) {
    return tx.auditLog.create({
      data: {
        actorKind: e.actor.kind,
        actorId: actorId(e.actor),
        actorRole: e.role ?? actorRoleLabel(e.actor, e.templeId),
        action: e.action,
        entityType: e.entityType,
        entityId: e.entityId,
        before: sanitize(e.before),
        after: sanitize(e.after),
        meta: sanitize(e.meta),
      },
    });
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
