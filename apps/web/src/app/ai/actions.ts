'use server';
import { cookies } from 'next/headers';
import { ask, MEMBER_DAILY, VISITOR_DAILY, type AskResult } from '@/lib/ask';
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

/** How many questions are left today on this device. Nothing about the question itself is stored. */
export async function quota(member: boolean) {
  const limit = member ? MEMBER_DAILY : VISITOR_DAILY;
  const [d, n] = ((await cookies()).get(COOKIE)?.value ?? '').split(':');
  const used = d === today() ? Math.max(0, Number(n) || 0) : 0;
  return { limit, used, left: Math.max(0, limit - used) };
}

export async function askAction(_prev: AskState, form: FormData): Promise<AskState> {
  const q = String(form.get('q') ?? '').trim();
  const member = !!(await currentUser());
  const { limit, used, left } = await quota(member);
  if (!q) return { q, result: null, left, limit, member };
  if (left <= 0) return { q, result: { kind: 'quota', limit }, left: 0, limit, member };
  const result = await ask(q);
  (await cookies()).set(COOKIE, `${today()}:${used + 1}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 2 * 86_400,
  });
  return { q, result, left: left - 1, limit, member };
}
