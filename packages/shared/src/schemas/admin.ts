import { z } from 'zod';
import { REPORT_TARGETS } from '../enums';
import { Id, PageQuery, ThaiText } from './common';

export const AUDIT_ACTOR_FILTERS = ['ALL', 'VERIFIER', 'TEMPLE', 'SYSTEM'] as const;
export const AUDIT_ENTITY_FILTERS = [
  'ALL',
  'NEED',
  'IDENTITY',
  'MONEY',
  'RECEIVER',
  'TEMPLE',
  'DOCUMENT',
] as const;
export const AuditQuery = PageQuery.extend({
  actor: z.enum(AUDIT_ACTOR_FILTERS).default('ALL'),
  entity: z.enum(AUDIT_ENTITY_FILTERS).default('ALL'),
  q: z.string().trim().max(100).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});
export type AuditQuery = z.infer<typeof AuditQuery>;

export const FollowUpBody = z.object({
  needId: Id,
  channel: z.enum(['PHONE', 'LINE', 'COORDINATOR']),
  note: ThaiText(500),
});

export const REPORT_REASONS = [
  'FAKE_TEMPLE',
  'FAKE_NEED',
  'WRONG_ACCOUNT',
  'HEALTH_DATA_EXPOSED',
  'OTHER',
] as const;
export const ReportBody = z.object({
  targetType: z.enum(REPORT_TARGETS),
  targetId: Id,
  reason: z.enum(REPORT_REASONS),
  detail: z.string().trim().max(1000).optional(),
});
export type ReportBody = z.infer<typeof ReportBody>;

export const PdpaRequestBody = z.object({
  kind: z.enum(['EXPORT', 'DELETE']),
  note: z.string().trim().max(500).optional(),
});
