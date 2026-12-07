import { type NextRequest, NextResponse } from 'next/server';
import { API_URL } from '@/lib/env';
import { ACCESS, clearSession, CSRF } from '@/lib/session';

export async function POST(req: NextRequest) {
  const csrf = req.cookies.get(CSRF)?.value;
  const form = await req.formData();
  if (csrf && form.get('csrf') !== csrf) return new NextResponse('Forbidden', { status: 403 });
  const at = req.cookies.get(ACCESS)?.value;
  // Revokes the api session (refresh token) server-side; cookies are cleared either way.
  if (at)
    await fetch(`${API_URL}/v1/auth/logout`, {
      method: 'POST',
      headers: { authorization: `Bearer ${at}` },
      cache: 'no-store',
    }).catch(() => undefined);
  await clearSession();
  return NextResponse.redirect(new URL('/', req.url), 303);
}
