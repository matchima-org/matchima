import { assertNotProduction, parseSiteMode } from '@matchima/shared';

/**
 * /support (boards MC-Support, MC-Support-Done; work order step 8): donate to the foundation that runs the site
 * by bank transfer, then attach the slip. Off unless SUPPORT_ENABLED=true (the owner turns it on once the
 * foundation gives its account). Always off in SITE_MODE=preview, whatever SUPPORT_ENABLED says. Money never passes through us (C5): the donor transfers from their own bank.
 */
export const supportEnabled = (env: Record<string, string | undefined> = process.env) =>
  env.SUPPORT_ENABLED === 'true' && parseSiteMode(env.SITE_MODE) !== 'preview';

export { FOUNDATION_ACCOUNT } from './support-account';

export const SLIP_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const SLIP_MAX_BYTES = 5 * 1024 * 1024;

export interface SupportSlip {
  amountSatang: number;
  file: { type: string; size: number };
  /** Donor asked for an anumodana receipt (MC-Support checkbox); terms wait for the lawyer (MO-8-6). */
  wantsReceipt?: boolean;
}
export type SupportResult =
  { ok: true; status: 'received'; amountSatang: number } | { ok: false; error: 'amount' | 'file' };

/** Where a support slip goes. The real receiver (foundation review queue) is not built: the fake stores nothing. */
export interface SupportReceiver {
  readonly name: string;
  receive(slip: SupportSlip): Promise<SupportResult>;
}

export function validateSlip(s: SupportSlip): SupportResult | null {
  if (!Number.isSafeInteger(s.amountSatang) || s.amountSatang < 100 || s.amountSatang > 100_000_000)
    return { ok: false, error: 'amount' };
  if (
    !(SLIP_TYPES as readonly string[]).includes(s.file.type) ||
    s.file.size <= 0 ||
    s.file.size > SLIP_MAX_BYTES
  )
    return { ok: false, error: 'file' };
  return null;
}

export class FakeSupportReceiver implements SupportReceiver {
  readonly name = 'fake';
  async receive(slip: SupportSlip): Promise<SupportResult> {
    assertNotProduction('FakeSupportReceiver');
    return validateSlip(slip) ?? { ok: true, status: 'received', amountSatang: slip.amountSatang };
  }
}

let receiver: SupportReceiver | null = null;
export const supportReceiver = () => (receiver ??= new FakeSupportReceiver());
