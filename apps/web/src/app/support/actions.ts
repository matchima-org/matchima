'use server';
import { notFound } from 'next/navigation';
import { currentUser } from '@/lib/me';
import { supportEnabled, supportReceiver, type SupportResult } from '@/lib/support';

export type SupportState = SupportResult | { ok: false; error: 'login' } | null;

/** Slip for the foundation. Gate, sign-in and validation are checked here, never trusted from the browser. */
export async function sendSupportSlip(_prev: SupportState, form: FormData): Promise<SupportState> {
  if (!supportEnabled()) notFound();
  if (!(await currentUser())) return { ok: false, error: 'login' };
  const baht = Number(String(form.get('amount') ?? '').replace(/,/g, ''));
  const file = form.get('file');
  if (!(file instanceof File)) return { ok: false, error: 'file' };
  return supportReceiver().receive({
    amountSatang: Number.isFinite(baht) ? Math.round(baht * 100) : NaN,
    file: { type: file.type, size: file.size },
    wantsReceipt: form.get('receipt') === 'on',
  });
}
