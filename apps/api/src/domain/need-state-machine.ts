import type { ExpiredPolicy, NeedStatus, NeedType } from '@sahadhammika/shared';
import { activePosition, type Actor } from './actor';
import { DomainError } from './errors';

/**
 * The only place a Need's status may change (rule SM). Pure: no I/O.
 * Lifecycle (CLAUDE.md §4, PRD §4):
 *   DRAFT → ENDORSED → OPEN → FUNDED → FULFILLED → CLOSED
 *   ENDORSED → REJECTED | CHANGES_REQUESTED;  CHANGES_REQUESTED → DRAFT (creator revises)
 *   OPEN → EXPIRED (deadline passed, not fully funded)
 *   EXPIRED → FULFILLED  only when D4 = USE_FOR_SAME_PURPOSE and some money was received (proof still required)
 *   OPEN → FULFILLED     only for SERVICE needs (no money; closing evidence is the temple's report)
 */
export type NeedEvent =
  | 'ENDORSE'
  | 'APPROVE'
  | 'REJECT'
  | 'REQUEST_CHANGES'
  | 'REVISE'
  | 'FUND'
  | 'EXPIRE'
  | 'FULFILL'
  | 'CLOSE';

export interface NeedSnapshot {
  id: string;
  templeId: string;
  status: NeedStatus;
  type: NeedType;
  createdById: string;
  submittedAt: Date | null;
  deadline: Date;
  targetSatang: number;
  /** abbot who endorsed (latest ENDORSE), if any */
  endorsedById: string | null;
}

export interface TransitionContext {
  now: Date;
  raisedSatang: number;
  expiredPolicy: ExpiredPolicy;
  proof?: { receipts: number; deliveryPhotos: number; reports: number };
}

export type TimestampField =
  | 'endorsedAt'
  | 'verifiedAt'
  | 'rejectedAt'
  | 'fundedAt'
  | 'expiredAt'
  | 'fulfilledAt'
  | 'closedAt'
  | null;

interface Rule {
  from: NeedStatus;
  to: NeedStatus;
  event: NeedEvent;
  stamp: TimestampField;
}

export const TRANSITIONS: readonly Rule[] = [
  { event: 'ENDORSE', from: 'DRAFT', to: 'ENDORSED', stamp: 'endorsedAt' },
  { event: 'APPROVE', from: 'ENDORSED', to: 'OPEN', stamp: 'verifiedAt' },
  { event: 'REJECT', from: 'ENDORSED', to: 'REJECTED', stamp: 'rejectedAt' },
  { event: 'REQUEST_CHANGES', from: 'ENDORSED', to: 'CHANGES_REQUESTED', stamp: null },
  { event: 'REVISE', from: 'CHANGES_REQUESTED', to: 'DRAFT', stamp: null },
  { event: 'FUND', from: 'OPEN', to: 'FUNDED', stamp: 'fundedAt' },
  { event: 'EXPIRE', from: 'OPEN', to: 'EXPIRED', stamp: 'expiredAt' },
  { event: 'FULFILL', from: 'FUNDED', to: 'FULFILLED', stamp: 'fulfilledAt' },
  { event: 'FULFILL', from: 'EXPIRED', to: 'FULFILLED', stamp: 'fulfilledAt' },
  { event: 'FULFILL', from: 'OPEN', to: 'FULFILLED', stamp: 'fulfilledAt' },
  { event: 'CLOSE', from: 'FULFILLED', to: 'CLOSED', stamp: 'closedAt' },
];

export interface TransitionResult {
  from: NeedStatus;
  to: NeedStatus;
  event: NeedEvent;
  stamp: TimestampField;
}

const invalid = (msg: string, need: NeedSnapshot, event: NeedEvent): never => {
  throw new DomainError('INVALID_TRANSITION', msg, { needId: need.id, status: need.status, event });
};
const forbidden = (msg: string): never => {
  throw new DomainError('FORBIDDEN', msg);
};

function requireVerifier(actor: Actor, need: NeedSnapshot) {
  if (actor.kind !== 'VERIFIER') forbidden('เฉพาะทีมตรวจสอบ');
  const id = (actor as { userId: string }).userId;
  // Separation of duties: nobody approves their own item.
  if (id === need.createdById || id === need.endorsedById)
    forbidden('ผู้ตรวจต้องไม่ใช่ผู้แจ้งหรือผู้รับรองรายการ');
}

/** Validates the event for this need and actor and returns the resulting status. Throws DomainError otherwise. */
export function transition(
  need: NeedSnapshot,
  event: NeedEvent,
  actor: Actor,
  ctx: TransitionContext,
): TransitionResult {
  const rule = TRANSITIONS.find((r) => r.event === event && r.from === need.status);
  if (!rule) return invalid(`ทำรายการ ${event} ไม่ได้ในสถานะ ${need.status}`, need, event);

  switch (event) {
    case 'ENDORSE': {
      if (activePosition(actor, need.templeId) !== 'ABBOT') forbidden('เฉพาะเจ้าอาวาสของวัดนี้');
      if ((actor as { userId: string }).userId === need.createdById)
        forbidden('เจ้าอาวาสรับรองรายการที่ตนเองแจ้งไม่ได้');
      if (!need.submittedAt) invalid('รายการยังไม่ได้ส่งให้รับรอง', need, event);
      break;
    }
    case 'APPROVE':
    case 'REJECT':
    case 'REQUEST_CHANGES':
      requireVerifier(actor, need);
      if (event === 'APPROVE' && need.deadline.getTime() <= ctx.now.getTime())
        invalid('วันปิดรับผ่านไปแล้ว', need, event);
      break;
    case 'REVISE':
      if (actor.kind !== 'USER' || actor.userId !== need.createdById) forbidden('เฉพาะผู้แจ้งรายการ');
      break;
    case 'FUND':
      if (actor.kind !== 'SYSTEM') forbidden('ระบบเปลี่ยนเป็นครบยอดเอง');
      if (need.type === 'SERVICE') invalid('รายการบริการไม่รับปัจจัย', need, event);
      if (ctx.raisedSatang < need.targetSatang) invalid('ยอดยังไม่ครบ', need, event);
      break;
    case 'EXPIRE':
      if (actor.kind !== 'SYSTEM') forbidden('ระบบเปลี่ยนเป็นหมดเวลาเอง');
      if (need.deadline.getTime() > ctx.now.getTime()) invalid('ยังไม่ถึงวันปิดรับ', need, event);
      if (need.type !== 'SERVICE' && ctx.raisedSatang >= need.targetSatang)
        invalid('ยอดครบแล้ว', need, event);
      break;
    case 'FULFILL': {
      if (activePosition(actor, need.templeId) !== 'STEWARD')
        forbidden('เฉพาะไวยาวัจกรของวัดนี้แนบหลักฐาน');
      const p = ctx.proof ?? { receipts: 0, deliveryPhotos: 0, reports: 0 };
      if (need.status === 'OPEN' && need.type !== 'SERVICE') invalid('ยังไม่ครบยอด', need, event);
      if (need.status === 'EXPIRED') {
        if (ctx.expiredPolicy !== 'USE_FOR_SAME_PURPOSE')
          invalid('รายการหมดเวลา รอทีมตรวจพิจารณา (D4)', need, event);
        if (ctx.raisedSatang <= 0) invalid('รายการหมดเวลาโดยไม่มียอดร่วมบุญ', need, event);
      }
      if (need.type === 'SERVICE') {
        if (p.reports < 1) invalid('แนบรายงานจากวัด', need, event);
      } else {
        if (p.receipts < 1) invalid('ต้องมีใบเสร็จ / หลักฐานการชำระ', need, event);
        if (need.type === 'MATERIAL' && p.deliveryPhotos < 1)
          invalid('สิ่งของต้องมีรูปการส่งมอบ', need, event);
      }
      break;
    }
    case 'CLOSE': {
      requireVerifier(actor, need);
      const p = ctx.proof ?? { receipts: 0, deliveryPhotos: 0, reports: 0 };
      // Hard rule (PRD §4): no Need reaches CLOSED without proof.
      if (p.receipts + p.reports < 1) invalid('ปิดรายการไม่ได้หากไม่มีหลักฐาน', need, event);
      if (need.type === 'MATERIAL' && p.deliveryPhotos < 1)
        invalid('สิ่งของต้องมีรูปการส่งมอบ', need, event);
      break;
    }
  }
  return { from: rule.from, to: rule.to, event, stamp: rule.stamp };
}

/** Events available from a status (ignores actor/guards). For UI hints and tests. */
export function eventsFrom(status: NeedStatus): NeedEvent[] {
  return TRANSITIONS.filter((r) => r.from === status).map((r) => r.event);
}

/** Statuses in which donations may be offered. */
export const ACCEPTS_DONATIONS: readonly NeedStatus[] = ['OPEN'];
/** Statuses visible on public pages. DRAFT/ENDORSED/REJECTED/CHANGES_REQUESTED are never public (C1). */
export const PUBLIC_STATUSES: readonly NeedStatus[] = [
  'OPEN',
  'FUNDED',
  'FULFILLED',
  'CLOSED',
  'EXPIRED',
];
/** Statuses in which the creator may edit the content. */
export const EDITABLE_STATUSES: readonly NeedStatus[] = ['DRAFT', 'CHANGES_REQUESTED'];
