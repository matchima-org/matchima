import { z } from 'zod';
import { MEMBER_POSITIONS, TEMPLE_KINDS, DECISIONS, RECEIVER_TYPES } from '../enums';
import { Id, ThaiText } from './common';
import { ReceiverAccountInput } from './receiver';

export const RegisterTempleBody = z
  .object({
    kind: z.enum(TEMPLE_KINDS),
    name: ThaiText(160),
    province: ThaiText(80),
    district: ThaiText(80),
    registryNo: z.string().trim().max(40).optional(),
    lat: z.number().min(5).max(21).optional(),
    lng: z.number().min(97).max(106).optional(),
    position: z.enum(['STEWARD', 'ABBOT']),
    receiver: ReceiverAccountInput,
    eDonationEnrolled: z.boolean(),
    eDonationUnitNo: z.string().trim().max(40).optional(),
    passbookDocumentId: Id,
    appointmentDocumentId: Id.optional(),
    photoDocumentIds: z.array(Id).max(3).default([]),
  })
  .superRefine((v, ctx) => {
    if (v.position === 'STEWARD' && !v.appointmentDocumentId)
      ctx.addIssue({
        code: 'custom',
        path: ['appointmentDocumentId'],
        message: 'แนบหนังสือแต่งตั้งไวยาวัจกร',
      });
    if (v.eDonationEnrolled && !v.eDonationUnitNo)
      ctx.addIssue({ code: 'custom', path: ['eDonationUnitNo'], message: 'ระบุเลขหน่วยรับบริจาค' });
  });
export type RegisterTempleBody = z.infer<typeof RegisterTempleBody>;

export const JoinTempleBody = z.object({
  inviteCode: z.string().regex(/^\d{6}$/, 'รหัสเชิญ 6 หลัก'),
  position: z.enum(['MONK', 'NOVICE', 'STEWARD']),
});
export type JoinTempleBody = z.infer<typeof JoinTempleBody>;

export const CreateInviteBody = z.object({ position: z.enum(['MONK', 'NOVICE', 'STEWARD']) });

export const MemberDecisionBody = z.object({
  approve: z.boolean(),
  note: z.string().trim().max(300).optional(),
});

export const IdentitySubmitBody = z
  .object({
    templeId: Id,
    chaya: z.string().trim().max(120).optional(),
    formerName: ThaiText(160),
    pansa: z.number().int().min(0).max(90).optional(),
    position: z.enum(MEMBER_POSITIONS),
    ordinationDocumentId: Id.optional(),
    selfieDocumentId: Id,
    appointmentDocumentId: Id.optional(),
    consent: z.literal(true, { error: 'ต้องยินยอมให้เก็บข้อมูลเพื่อยืนยันตัวตน' }),
  })
  .superRefine((v, ctx) => {
    if (v.position !== 'STEWARD' && !v.ordinationDocumentId)
      ctx.addIssue({ code: 'custom', path: ['ordinationDocumentId'], message: 'แนบรูปใบสุทธิ' });
    if (v.position === 'STEWARD' && !v.appointmentDocumentId)
      ctx.addIssue({
        code: 'custom',
        path: ['appointmentDocumentId'],
        message: 'แนบหนังสือแต่งตั้งไวยาวัจกร (C3)',
      });
    if ((v.position === 'MONK' || v.position === 'ABBOT') && !v.chaya)
      ctx.addIssue({ code: 'custom', path: ['chaya'], message: 'ระบุฉายา' });
  });
export type IdentitySubmitBody = z.infer<typeof IdentitySubmitBody>;

export const IDENTITY_CHECKLIST = [
  ['chayaMatches', 'ฉายาตรงกับใบสุทธิ'],
  ['faceMatches', 'ใบหน้าตรงกับรูปคู่'],
  ['templeVerified', 'วัดผ่านการตรวจแล้ว'],
  ['abbotEndorsed', 'เจ้าอาวาสรับรองแล้ว'],
  ['phoneConfirmed', '(เจ้าอาวาส) โทรยืนยันกับวัด'],
  ['notDuplicate', 'ไม่ซ้ำกับบัญชีอื่น'],
] as const;
export type IdentityChecklistKey = (typeof IDENTITY_CHECKLIST)[number][0];
export const IdentityDecisionBody = z.object({
  decision: z.enum(DECISIONS),
  checklist: z.object(
    Object.fromEntries(IDENTITY_CHECKLIST.map(([k]) => [k, z.boolean()])) as Record<
      IdentityChecklistKey,
      z.ZodBoolean
    >,
  ),
  note: z.string().trim().max(1000).optional(),
});
export type IdentityDecisionBody = z.infer<typeof IdentityDecisionBody>;

export const TempleDecisionBody = z.object({
  decision: z.enum(DECISIONS),
  note: z.string().trim().max(1000).optional(),
});
export const SuspendTempleBody = z.object({ suspended: z.boolean(), reason: ThaiText(500) });

export const ReceiverChangeBody = z
  .object({
    receiverType: z.enum(RECEIVER_TYPES),
    foundationId: Id.optional(),
    account: ReceiverAccountInput.optional(),
    eDonationEnrolled: z.boolean().default(false),
    passbookDocumentId: Id.optional(),
    reason: ThaiText(500),
  })
  .superRefine((v, ctx) => {
    if (v.receiverType === 'FOUNDATION' && !v.foundationId)
      ctx.addIssue({ code: 'custom', path: ['foundationId'], message: 'เลือกมูลนิธิพันธมิตร' });
    if (v.receiverType === 'TEMPLE' && (!v.account || !v.passbookDocumentId))
      ctx.addIssue({ code: 'custom', path: ['account'], message: 'ระบุบัญชีชื่อวัดและแนบหน้าสมุดบัญชี' });
  });
export type ReceiverChangeBody = z.infer<typeof ReceiverChangeBody>;
export const ReceiverChangeDecisionBody = z.object({
  approve: z.boolean(),
  note: z.string().trim().max(500).optional(),
});
