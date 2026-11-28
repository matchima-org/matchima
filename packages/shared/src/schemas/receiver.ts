import { z } from 'zod';
import { ThaiText } from './common';

export const THAI_BANKS = {
  BBL: 'ธนาคารกรุงเทพ',
  KBANK: 'ธนาคารกสิกรไทย',
  KTB: 'ธนาคารกรุงไทย',
  SCB: 'ธนาคารไทยพาณิชย์',
  BAY: 'ธนาคารกรุงศรีอยุธยา',
  TTB: 'ธนาคารทหารไทยธนชาต',
  GSB: 'ธนาคารออมสิน',
  BAAC: 'ธ.ก.ส.',
} as const;
export type BankCode = keyof typeof THAI_BANKS;
export const BankCodeSchema = z.enum(Object.keys(THAI_BANKS) as [BankCode, ...BankCode[]]);

const INSTITUTION_WORDS = ['วัด', 'สำนักสงฆ์', 'ที่พักสงฆ์', 'มูลนิธิ', 'สมาคม'];
const PERSON_PREFIXES = [
  'นาย',
  'นาง',
  'นางสาว',
  'น.ส.',
  'ด.ช.',
  'ด.ญ.',
  'พระ',
  'สามเณร',
  'ส.ณ.',
  'mr',
  'mrs',
  'ms',
  'miss',
];

/**
 * C2 first line of defence: the receiving account must be in the name of a temple or a foundation.
 * The Verifier checklist (passbook vs. name) is the authoritative check; this only rejects obvious personal accounts.
 */
export function isInstitutionalAccountName(name: string): boolean {
  const n = name.trim().toLowerCase();
  if (!n) return false;
  if (PERSON_PREFIXES.some((p) => n.startsWith(p.toLowerCase()))) return false;
  return INSTITUTION_WORDS.some((w) => n.includes(w));
}

export const ReceiverAccountInput = z.object({
  bankCode: BankCodeSchema,
  accountName: ThaiText(160).refine(isInstitutionalAccountName, {
    message: 'ไม่รับบัญชีชื่อบุคคลหรือชื่อพระ ชื่อบัญชีต้องเป็นชื่อวัดหรือมูลนิธิ',
  }),
  accountNumber: z.string().regex(/^\d{10,15}$/, 'เลขบัญชีเป็นตัวเลข 10–15 หลัก'),
  /** PromptPay for juristic persons is a 13-digit tax ID. Phone-number PromptPay (personal) is rejected (C2). */
  promptPayTaxId: z
    .string()
    .regex(/^\d{13}$/, 'PromptPay ต้องเป็นเลขประจำตัวผู้เสียภาษี 13 หลักของวัดหรือมูลนิธิ')
    .optional(),
});
export type ReceiverAccountInput = z.infer<typeof ReceiverAccountInput>;
