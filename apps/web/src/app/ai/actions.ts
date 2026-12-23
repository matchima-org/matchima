'use server';
import { cookies, headers } from 'next/headers';
import { ask, MEMBER_DAILY, VISITOR_DAILY, type AskResult } from '@/lib/ask';
import {
  addressCount,
  addressUsed,
  visitorAddress,
  VISITOR_ADDRESS_DAILY,
} from '@/lib/ask/address';
import { currentUser } from '@/lib/me';

export interface AskState {
  q: string;
  result: AskResult | null;
  left: number;
  limit: number;
  member: boolean;
}

const COOKIE = 'mc_ask';
/** Day in Bangkok time (quota resets at 00:00 Thai time). */
const today = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);

/**
 * How many questions are left today: on this device, and for a visitor also from this address ("นับต่ออุปกรณ์และ
 * IP", MO-6-3). Nothing about the question itself is stored, and the address is not kept (lib/ask/address).
 */
export async function quota(member: boolean) {
  const limit = member ? MEMBER_DAILY : VISITOR_DAILY;
  const [d, n] = ((await cookies()).get(COOKIE)?.value ?? '').split(':');
  const used = d === today() ? Math.max(0, Number(n) || 0) : 0;
  const address = member ? null : visitorAddress(await headers());
  const here = address ? VISITOR_ADDRESS_DAILY - addressUsed(address, today()) : limit;
  return { limit, used, left: Math.max(0, Math.min(limit - used, here)), address };
}

export async function askAction(_prev: AskState, form: FormData): Promise<AskState> {
  const q = String(form.get('q') ?? '').trim();
  const member = !!(await currentUser());
  const { limit, used, left, address } = await quota(member);
  if (!q) return { q, result: null, left, limit, member };
  if (left <= 0) return { q, result: { kind: 'quota', limit }, left: 0, limit, member };
  const result = await ask(q);
  if (address) addressCount(address, today());
  (await cookies()).set(COOKIE, `${today()}:${used + 1}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 2 * 86_400,
  });
  return { q, result, left: left - 1, limit, member };
}
