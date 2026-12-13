import { NextResponse, type NextRequest } from 'next/server';
import {
  closedInPreview,
  isPreview,
  isProxyPath,
  PREVIEW_CLOSED_PATH,
  READ_METHODS,
  ROBOTS_NOINDEX,
} from './lib/site-mode';

const ACCESS = 'sd_at';
const REFRESH = 'sd_rt';
const API_URL = process.env.API_URL ?? 'http://localhost:4000';

/**
 * SITE_MODE=preview (DECISIONS MO-9-2): nobody signs in, nothing is written, search engines stay out.
 * Closed pages are rewritten to the preview notice; writes through the proxies get 403 PREVIEW_READ_ONLY.
 */
export function previewGate(req: NextRequest): NextResponse {
  const path = req.nextUrl.pathname;
  let res: NextResponse;
  if (isProxyPath(path)) {
    res = READ_METHODS.has(req.method)
      ? NextResponse.next()
      : NextResponse.json(
          { code: 'PREVIEW_READ_ONLY', message: 'ฉบับทดลองแสดงผล ยังไม่เปิดให้บันทึกข้อมูล' },
          { status: 403 },
        );
  } else if (closedInPreview(path)) {
    res = NextResponse.rewrite(new URL(PREVIEW_CLOSED_PATH, req.url));
  } else {
    res = NextResponse.next();
  }
  res.headers.set('X-Robots-Tag', ROBOTS_NOINDEX);
  return res;
}

/**
 * Silent session refresh for page loads: the access cookie lives 15 min, the refresh cookie 30 days.
 * When only the refresh cookie is left, rotate it here so server components see a valid access token.
 */
export async function middleware(req: NextRequest) {
  if (isPreview()) return previewGate(req);
  // the proxies and auth routes handle their own cookies (outside the refresh below, as before preview mode)
  const path = req.nextUrl.pathname;
  if (path.startsWith('/bff/') || path.startsWith('/auth/')) return NextResponse.next();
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
  // bff/ and auth/ are matched so preview mode can close them; outside preview they pass straight through.
  matcher: ['/((?!_next/|favicon|.*\\.(?:png|svg|jpg|ico|txt|xml)$).*)'],
};
