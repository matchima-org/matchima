import { NextResponse, type NextRequest } from 'next/server';
import { API_URL, SITE_URL } from '@/lib/env';
import { setSession } from '@/lib/session';

/** LIFF id token → api (verifies with LINE) → session cookies. Same-origin only. */
export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(SITE_URL).origin && origin !== req.nextUrl.origin)
    return NextResponse.json({ code: 'FORBIDDEN' }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { idToken?: unknown } | null;
  if (!body || typeof body.idToken !== 'string' || body.idToken.length > 4096)
    return NextResponse.json({ code: 'VALIDATION' }, { status: 400 });
  const r = await fetch(`${API_URL}/v1/auth/liff`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idToken: body.idToken }),
    cache: 'no-store',
  });
  if (!r.ok) return NextResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 });
  await setSession(await r.json());
  return new NextResponse(null, { status: 204 });
}
