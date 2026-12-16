/** Shown on /support (client-safe). */
/** Foundation receiving account: blank until the foundation provides it. Never a person's account (C2). */
export const FOUNDATION_ACCOUNT = {
  name: '[ชื่อมูลนิธิ]',
  bank: '[ธนาคาร]',
  number: '[เลขที่บัญชี]',
} as const;

/**
 * Suggested amounts in baht (MC-Support chips "[จำนวน 1] [จำนวน 2] [จำนวน 3]"). Empty until the foundation chooses
 * them (MO-8-5): with no amounts the chips are not drawn, so no button does nothing.
 */
export const SUPPORT_AMOUNTS: readonly number[] = [];
