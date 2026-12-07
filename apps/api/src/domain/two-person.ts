import { DomainError } from './errors';

/** Two-person rule (2P): receiving-account changes and abbot identity approval need 2 different Verifiers. */
export interface TwoPersonRequest {
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedById: string;
  firstApproverId: string | null;
}

export type ApprovalStage = 'FIRST' | 'SECOND';

export function receiverChangeApproval(req: TwoPersonRequest, verifierId: string): ApprovalStage {
  if (req.status !== 'PENDING') throw new DomainError('CONFLICT', 'คำขอนี้ดำเนินการแล้ว');
  if (verifierId === req.requestedById)
    throw new DomainError('FORBIDDEN', 'ผู้ขอเปลี่ยนบัญชีอนุมัติเองไม่ได้');
  if (!req.firstApproverId) return 'FIRST';
  if (req.firstApproverId === verifierId)
    throw new DomainError('TWO_PERSON_REQUIRED', 'ต้องเป็นผู้ตรวจคนที่ 2 ที่ไม่ใช่คนเดิม');
  return 'SECOND';
}

/** Returns true when this approval completes the identity check. */
export function identityApproval(
  required: number,
  priorApproverIds: readonly string[],
  verifierId: string,
  subjectUserId: string,
): boolean {
  if (verifierId === subjectUserId) throw new DomainError('FORBIDDEN', 'อนุมัติตัวตนของตนเองไม่ได้');
  if (priorApproverIds.includes(verifierId))
    throw new DomainError('TWO_PERSON_REQUIRED', 'ต้องเป็นผู้ตรวจคนที่ 2 ที่ไม่ใช่คนเดิม');
  return new Set([...priorApproverIds, verifierId]).size >= required;
}
