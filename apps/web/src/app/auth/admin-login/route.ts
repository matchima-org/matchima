import { type NextRequest, NextResponse } from 'next/server';
import { API_URL } from '@/lib/env';
import { setAdminSession } from '@/lib/session';

/** Verifier sign-in: email + password + TOTP (2FA) → api → httpOnly admin cookie. */
export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.nextUrl.host)
    return new NextResponse('Forbidden', { status: 403 });
  const f = await req.formData();
  const body = {
    email: String(f.get('email') ?? ''),
    password: String(f.get('password') ?? ''),
    totp: String(f.get('totp') ?? ''),
  };
  const r = await fetch(`${API_URL}/v1/admin/auth/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': req.headers.get('x-forwarded-for') ?? '',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  if (!r.ok)
    return NextResponse.redirect(
      new URL(`/admin/login?error=${r.status === 429 ? 'rate' : '1'}`, req.url),
      303,
    );
  const t = (await r.json()) as { accessToken: string; expiresIn: number };
  await setAdminSession(t.accessToken, t.expiresIn);
  return NextResponse.redirect(new URL('/admin/giving', req.url), 303);
}
