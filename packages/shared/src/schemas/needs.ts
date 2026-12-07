import { z } from 'zod';
import { NEED_CATEGORIES, NEED_TYPES, ENDORSEMENT_DECISIONS, DECISIONS } from '../enums';
import { BoolQuery, Id, IsoDate, MAX_SATANG, PageQuery, Satang, ThaiText } from './common';

export const NEED_SORTS = ['deadline', 'remaining', 'newest'] as const;
/** Comma-separated list in the query string (`?category=MEDICAL,UTILITIES`). */
const CategoryList = z.preprocess(
  (v) => (typeof v === 'string' ? v.split(',').filter(Boolean) : v),
  z.array(z.enum(NEED_CATEGORIES)).max(NEED_CATEGORIES.length),
);
export const NeedListQuery = PageQuery.extend({
  category: CategoryList.optional(),
  province: z.string().max(80).optional(),
  taxDeductible: BoolQuery.optional(),
  closingSoon: BoolQuery.optional(),
  templeId: Id.optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(NEED_SORTS).default('deadline'),
});
export type NeedListQuery = z.infer<typeof NeedListQuery>;

const NeedFields = z.object({
  templeId: Id,
  type: z.enum(NEED_TYPES),
  category: z.enum(NEED_CATEGORIES),
  title: ThaiText(140),
  reason: ThaiText(1200),
  targetSatang: Satang.min(0).max(MAX_SATANG),
  deadline: IsoDate,
  urgent: z.boolean().default(false),
  /** Public evidence (invoice / quotation). */
  evidenceDocumentIds: z.array(Id).max(5).default([]),
  photoDocumentIds: z.array(Id).max(5).default([]),
  /** Health documents: Verifier-only, private bucket (C6). */
  medicalDocumentIds: z.array(Id).max(5).default([]),
});

function moneyRule<T extends { type: string; targetSatang: number }>(v: T, ctx: z.RefinementCtx) {
  if (v.type === 'SERVICE' && v.targetSatang !== 0)
    ctx.addIssue({ code: 'custom', path: ['targetSatang'], message: 'บริการ: แสดงได้ ยังไม่รับปัจจัย' });
  if (v.type !== 'SERVICE' && v.targetSatang < 100)
    ctx.addIssue({ code: 'custom', path: ['targetSatang'], message: 'ระบุยอดที่ต้องการ' });
}
export const CreateNeedBody = NeedFields.superRefine(moneyRule);
export type CreateNeedBody = z.infer<typeof CreateNeedBody>;
export const UpdateNeedBody = NeedFields.omit({ templeId: true }).partial();
export type UpdateNeedBody = z.infer<typeof UpdateNeedBody>;

export const EndorseBody = z.object({
  decision: z.enum(ENDORSEMENT_DECISIONS),
  note: z.string().trim().max(500).optional(),
  /** Version of the advisor-approved endorsement statement the abbot saw. */
  statementVersion: z.string().max(20).default('v1-draft'),
});
export type EndorseBody = z.infer<typeof EndorseBody>;

/** UI-A1 checklist, 6 items. All must be true to approve. */
export const NEED_CHECKLIST = [
  ['templeRegistered', 'วัดอยู่ในทะเบียน พศ. / ยืนยันแล้ว'],
  ['creatorAuthorized', 'ผู้สร้างเป็นพระที่ยืนยันตัวตนหรือไวยาวัจกรที่วัดแต่งตั้ง'],
  ['abbotEndorsed', 'เจ้าอาวาสรับรองแล้ว'],
  ['amountMatchesEvidence', 'ยอดตรงกับหลักฐานประกอบ'],
  ['noPublicHealthData', 'ไม่มีข้อมูลสุขภาพในส่วนสาธารณะ'],
  ['receiverIsInstitution', 'บัญชีรับเงินเป็นของวัด / มูลนิธิ'],
] as const;
export type NeedChecklistKey = (typeof NEED_CHECKLIST)[number][0];
export const NeedChecklist = z.object(
  Object.fromEntries(NEED_CHECKLIST.map(([k]) => [k, z.boolean()])) as Record<
    NeedChecklistKey,
    z.ZodBoolean
  >,
);
export const NeedDecisionBody = z
  .object({
    decision: z.enum(DECISIONS),
    checklist: NeedChecklist,
    note: z.string().trim().max(1000).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.decision === 'APPROVE' && !Object.values(v.checklist).every(Boolean))
      ctx.addIssue({
        code: 'custom',
        path: ['checklist'],
        message: 'ต้องผ่าน checklist ครบ 6 ข้อก่อนอนุมัติ',
      });
    if (v.decision !== 'APPROVE' && !v.note)
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'ระบุบันทึกถึงวัด' });
  });
export type NeedDecisionBody = z.infer<typeof NeedDecisionBody>;

export const CloseNeedBody = z.object({
  decision: z.enum(['APPROVE', 'REQUEST_CHANGES']),
  note: z.string().trim().max(1000).optional(),
});
export type CloseNeedBody = z.infer<typeof CloseNeedBody>;

export const ProofBody = z.object({
  receiptDocumentIds: z.array(Id).max(10).default([]),
  photoDocumentIds: z.array(Id).max(10).default([]),
  reportText: z.string().trim().max(2000).optional(),
  spentSatang: Satang.min(0).max(MAX_SATANG),
  surplusNote: z.string().trim().max(1000).optional(),
  messageToDonors: z.string().trim().max(500).optional(),
  /** When set, this submission corrects an earlier Proof (append-only: never edited). */
  correctsProofId: Id.optional(),
});
export type ProofBody = z.infer<typeof ProofBody>;

export const PauseNeedBody = z.object({ paused: z.boolean(), note: ThaiText(500) });
