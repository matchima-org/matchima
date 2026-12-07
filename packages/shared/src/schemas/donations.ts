import { z } from 'zod';
import { Id, MAX_SATANG, PositiveSatang } from './common';

export const GiveIntentBody = z.object({
  amountSatang: PositiveSatang.max(MAX_SATANG),
  anonymous: z.boolean().default(false),
});
export type GiveIntentBody = z.infer<typeof GiveIntentBody>;

/** Multipart text fields that accompany the slip image. */
export const SlipUploadFields = z.object({
  amountSatang: z.coerce.number().int().positive().max(MAX_SATANG),
  anonymous: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});
export type SlipUploadFields = z.infer<typeof SlipUploadFields>;

export const SlipResolveBody = z.object({
  /** RECORD_SLIP_AMOUNT: record what the slip shows (UI-A3 "บันทึกตามสลิป"). REJECT: "ไม่นับยอด". */
  action: z.enum(['RECORD_SLIP_AMOUNT', 'RECORD_CLAIMED_AMOUNT', 'REJECT']),
  slipAmountSatang: PositiveSatang.max(MAX_SATANG).optional(),
  note: z.string().trim().min(1).max(500),
});
export type SlipResolveBody = z.infer<typeof SlipResolveBody>;

/** Correction of a recorded amount: a new ADJUSTMENT row referencing the original (append-only). */
export const DonationAdjustBody = z.object({
  donationId: Id,
  deltaSatang: z
    .number()
    .int()
    .safe()
    .refine((v) => v !== 0),
  note: z.string().trim().min(1).max(500),
});
export type DonationAdjustBody = z.infer<typeof DonationAdjustBody>;

export interface GiveIntent {
  needId: string;
  amountSatang: number;
  receiver: {
    type: 'TEMPLE' | 'FOUNDATION';
    accountName: string;
    bankName: string;
    /** Juristic account of a temple or partner foundation (C2): shown in full so donors can transfer without the QR. */
    accountNumber: string;
  };
  /** EMVCo payload for the receiver's QR (bank-issued, or generated PromptPay), or null when none is available. */
  qrPayload: string | null;
  /** true when the QR came from the receiver's bank (e.g. e-Donation QR) rather than generated PromptPay */
  qrFromBank: boolean;
  taxDeductible: boolean;
  remainingSatang: number;
}
