import { boardEnabled, liveEnabled, liveSocketOrigin } from '@matchima/shared';
import { NextResponse, type NextRequest } from 'next/server';
import { contentSecurityPolicy, newNonce } from './lib/csp';
import { inlineScripts } from './lib/inline-scripts';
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

/** On to the page, with the request headers as they stand now: Next.js takes the nonce of its scripts from there. */
const onward = (req: NextRequest) => NextResponse.next({ request: { headers: req.headers } });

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
    res = NextResponse.rewrite(new URL(PREVIEW_CLOSED_PATH, req.url), {
      request: { headers: req.headers },
    });
  } else {
    res = onward(req);
  }
  res.headers.set('X-Robots-Tag', ROBOTS_NOINDEX);
  return res;
}

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const live = liveEnabled();
  const nonce = isProxyPath(path) || inlineScripts(path) ? null : newNonce();
  const policy = contentSecurityPolicy(
    live ? liveSocketOrigin(process.env.LIVEKIT_URL) : null,
    nonce,
  );
  if (nonce) req.headers.set('content-security-policy', policy);
  const res = isPreview() ? previewGate(req) : await withSession(req);
  // next.config.ts closes the microphone for the whole site. ลานสนทนา records sound in the browser and people speak in
  // ห้องสนทนาสด, so while either is on our own pages may ask for it (every page: a click from any of them can lead there
  // without a new document). The rooms also need the one address their sound comes from.
  if (boardEnabled() || live)
    res.headers.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(self)');
  // Otherwise the policy of next.config.ts stands.
  if (nonce || live) res.headers.set('Content-Security-Policy', policy);
  return res;
}

/**
 * Silent session refresh for page loads: the access cookie lives 15 min, the refresh cookie 30 days.
 * When only the refresh cookie is left, rotate it here so server components see a valid access token.
 */
async function withSession(req: NextRequest) {
  // the proxies and auth routes handle their own cookies (outside the refresh below, as before preview mode)
  const path = req.nextUrl.pathname;
  if (path.startsWith('/bff/') || path.startsWith('/auth/')) return NextResponse.next();
  // Pictures of a thread load at the same time, and a refresh cookie works once: using it twice signs the member out.
  if (path.startsWith('/pativedha/board/media/')) return onward(req);
  const rt = req.cookies.get(REFRESH)?.value;
  if (req.cookies.get(ACCESS) || !rt) return onward(req);
  const from = req.headers.get('x-forwarded-for');
  const r = await fetch(`${API_URL}/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(from && { 'x-forwarded-for': from }) },
    body: JSON.stringify({ refreshToken: rt }),
  }).catch(() => null);
  if (!r?.ok) {
    const res = onward(req);
    // Signed out only when the api refuses the session; a busy or restarting api must not sign anyone out.
    if (r && r.status < 500 && r.status !== 429) res.cookies.delete(REFRESH);
    return res;
  }
  const t = (await r.json()) as { accessToken: string; refreshToken: string };
  req.cookies.set(ACCESS, t.accessToken);
  req.cookies.set(REFRESH, t.refreshToken);
  const res = onward(req);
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
  // Left out: what Next.js serves itself, and the files of public/, which all stand at the top. An address further down
  // that only looks like a file (/giving/needs/x.png) is a page and has to come through here.
  matcher: ['/((?!_next/|favicon|[^/]+\\.(?:png|svg|jpg|ico|txt|xml)$).*)'],
};
