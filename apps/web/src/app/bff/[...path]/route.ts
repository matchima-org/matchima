import { type NextRequest, NextResponse } from 'next/server';
import { withCheckedTags, writesTags } from '@/lib/board/write-check';
import { API_URL } from '@/lib/env';
import { ACCESS, CSRF, CSRF_HEADER, endsSoon, REFRESH, setSession } from '@/lib/session';

/**
 * Backend-for-frontend proxy: forwards browser calls to the api with the bearer token from the httpOnly cookie.
 * Only /v1 paths; request bodies are streamed through untouched and never logged.
 */
const MAX_BODY = 11 * 1024 * 1024;

/**
 * The pages of ห้องสนทนาสด ask these again and again by themselves, for as long as a room lasts. A refresh cookie works
 * once, and using it twice signs the member out everywhere, so these calls renew the session while the old pass is
 * still good: a click in another tab at the same moment then has no need to renew anything.
 */
const asksByItself = (method: string, path: string[]) => method === 'GET' && path[0] === 'live';

async function forward(
  req: NextRequest,
  path: string[],
  body: ArrayBuffer | undefined,
  token: string | undefined,
) {
  const url = new URL(`${API_URL}/v1/${path.map(encodeURIComponent).join('/')}`);
  req.nextUrl.searchParams.forEach((v, k) => url.searchParams.append(k, v));
  const headers = new Headers();
  for (const h of ['content-type', 'accept']) {
    const v = req.headers.get(h);
    if (v) headers.set(h, v);
  }
  if (token) headers.set('authorization', `Bearer ${token}`);
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) headers.set('x-forwarded-for', fwd);
  return fetch(url, { method: req.method, headers, body, cache: 'no-store' });
}

async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (req.method !== 'GET') {
    // CSRF: double-submit cookie + same-origin check.
    const cookie = req.cookies.get(CSRF)?.value;
    const header = req.headers.get(CSRF_HEADER);
    const origin = req.headers.get('origin');
    if (origin && new URL(origin).host !== req.nextUrl.host)
      return NextResponse.json({ code: 'FORBIDDEN', message: 'คำขอไม่ถูกต้อง' }, { status: 403 });
    if (req.cookies.get(ACCESS) || req.cookies.get(REFRESH)) {
      if (!cookie || cookie !== header)
        return NextResponse.json({ code: 'FORBIDDEN', message: 'กรุณาโหลดหน้าใหม่' }, { status: 403 });
    }
    if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY)
      return NextResponse.json({ code: 'VALIDATION', message: 'ไฟล์ใหญ่เกิน 10 MB' }, { status: 413 });
  }
  // Read the body once so it can be replayed after a token refresh.
  let body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.arrayBuffer();
  if (body && body.byteLength > MAX_BODY)
    return NextResponse.json({ code: 'VALIDATION', message: 'ไฟล์ใหญ่เกิน 10 MB' }, { status: 413 });
  if (body && writesTags(req.method, path)) {
    const checked = await withCheckedTags(body);
    if ('refusal' in checked) {
      const { status, code, message } = checked.refusal;
      return NextResponse.json({ code, message }, { status });
    }
    body = checked.body;
  }
  const access = req.cookies.get(ACCESS)?.value;
  let res = await forward(req, path, body, access);
  const ahead = !!access && res.ok && asksByItself(req.method, path) && endsSoon(access);
  // Access token expired: refresh once with the refresh cookie, then retry.
  if ((res.status === 401 || ahead) && req.cookies.get(REFRESH)) {
    const from = req.headers.get('x-forwarded-for');
    const r = await fetch(`${API_URL}/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(from && { 'x-forwarded-for': from }) },
      body: JSON.stringify({ refreshToken: req.cookies.get(REFRESH)!.value }),
      cache: 'no-store',
    });
    if (r.ok) {
      const tokens = (await r.json()) as { accessToken: string; refreshToken: string };
      await setSession(tokens);
      if (!ahead) res = await forward(req, path, body, tokens.accessToken);
    }
  }
  const out = new NextResponse(res.status === 204 ? null : await res.arrayBuffer(), {
    status: res.status,
  });
  for (const h of ['content-type', 'content-disposition', 'retry-after']) {
    const v = res.headers.get(h);
    if (v) out.headers.set(h, v);
  }
  out.headers.set('cache-control', 'no-store');
  return out;
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
