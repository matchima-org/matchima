import { type NextRequest, NextResponse } from 'next/server';
import { API_URL } from '@/lib/env';
import { ADMIN, CSRF, clearAdminSession } from '@/lib/session';

export async function POST(req: NextRequest) {
  const f = await req.formData();
  if (String(f.get('csrf') ?? '') !== req.cookies.get(CSRF)?.value)
    return new NextResponse('Forbidden', { status: 403 });
  const tok = req.cookies.get(ADMIN)?.value;
  if (tok)
    await fetch(`${API_URL}/v1/admin/auth/logout`, {
      method: 'POST',
      headers: { authorization: `Bearer ${tok}` },
    }).catch(() => null);
  await clearAdminSession();
  return NextResponse.redirect(new URL('/admin/login', req.url), 303);
}
