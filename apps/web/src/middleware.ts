import { NextResponse, type NextRequest } from 'next/server';

const ACCESS = 'sd_at';
const REFRESH = 'sd_rt';
const API_URL = process.env.API_URL ?? 'http://localhost:4000';

/**
 * Silent session refresh for page loads: the access cookie lives 15 min, the refresh cookie 30 days.
 * When only the refresh cookie is left, rotate it here so server components see a valid access token.
 */
export async function middleware(req: NextRequest) {
  const rt = req.cookies.get(REFRESH)?.value;
  if (req.cookies.get(ACCESS) || !rt) return NextResponse.next();
  const r = await fetch(`${API_URL}/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken: rt }),
  }).catch(() => null);
  if (!r?.ok) {
    const res = NextResponse.next();
    res.cookies.delete(REFRESH);
    return res;
  }
  const t = (await r.json()) as { accessToken: string; refreshToken: string };
  req.cookies.set(ACCESS, t.accessToken);
  req.cookies.set(REFRESH, t.refreshToken);
  const res = NextResponse.next({ request: { headers: req.headers } });
  const base = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  };
  res.cookies.set(ACCESS, t.accessToken, { ...base, maxAge: 15 * 60 });
  res.cookies.set(REFRESH, t.refreshToken, { ...base, maxAge: 30 * 24 * 3600 });
  return res;
}

export const config = {
  matcher: ['/((?!_next/|bff/|auth/|favicon|.*\\.(?:png|svg|jpg|ico|txt|xml)$).*)'],
};
