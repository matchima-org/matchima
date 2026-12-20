import type { NeedStatus, SanghaNeedRow } from '@matchima/shared';

/** Where a Need sits for the people who wrote it (LIFF M2 / T1 tabs). */
export type SanghaStage =
  'draft' | 'endorse' | 'review' | 'changes' | 'open' | 'proof' | 'closed' | 'rejected';

export function stage(
  n: Pick<SanghaNeedRow, 'status' | 'submitted' | 'lastAbbotDecision' | 'proofCount'>,
): SanghaStage {
  const s: NeedStatus = n.status;
  if (s === 'DRAFT')
    return n.submitted
      ? 'endorse'
      : n.lastAbbotDecision && n.lastAbbotDecision.decision !== 'ENDORSE'
        ? 'changes'
        : 'draft';
  if (s === 'ENDORSED') return 'review';
  if (s === 'CHANGES_REQUESTED') return 'changes';
  if (s === 'OPEN') return 'open';
  if (s === 'FUNDED' || s === 'EXPIRED') return n.proofCount > 0 ? 'review' : 'proof';
  if (s === 'FULFILLED') return 'review';
  if (s === 'CLOSED') return 'closed';
  return 'rejected';
}

export const STAGE_LABEL: Record<SanghaStage, string> = {
  draft: 'ร่าง · ยังไม่ส่ง',
  endorse: 'รอเจ้าอาวาสรับรอง',
  review: 'กำลังตรวจ',
  changes: 'ทีมขอข้อมูลเพิ่ม',
  open: 'เปิดรับ',
  proof: 'รอหลักฐาน',
  closed: 'ปิดแล้ว',
  rejected: 'ไม่ผ่านการตรวจ',
};

/**
 * Badge look per stage (boards UI-M2-MyRequests, UI-T1-Home): waiting = dark outline, "changes requested" = solid
 * kasaya, open = kasaya outline, proof due = red outline.
 */
export const STAGE_TONE: Record<
  SanghaStage,
  'neutral' | 'open' | 'verified' | 'overdue' | 'solid'
> = {
  draft: 'neutral',
  endorse: 'neutral',
  review: 'neutral',
  changes: 'solid',
  open: 'open',
  proof: 'overdue',
  closed: 'verified',
  rejected: 'neutral',
};

/** The note the writer must act on: the Verifier's (CHANGES_REQUESTED) or the abbot's (RETURN / DECLINE). */
export function changeNote(n: SanghaNeedRow): string | null {
  if (n.status === 'CHANGES_REQUESTED') return n.lastVerifierNote;
  if (
    n.status === 'DRAFT' &&
    !n.submitted &&
    n.lastAbbotDecision &&
    n.lastAbbotDecision.decision !== 'ENDORSE'
  )
    return n.lastAbbotDecision.note;
  return null;
}
