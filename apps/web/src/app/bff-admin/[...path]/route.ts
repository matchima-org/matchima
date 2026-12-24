import { type NextRequest, NextResponse } from 'next/server';
import { withCheckedTags, writesTags } from '@/lib/board/write-check';
import { API_URL } from '@/lib/env';
import { ADMIN, CSRF, CSRF_HEADER } from '@/lib/session';

/**
 * Verifier proxy: only /v1/admin/* paths, bearer from the httpOnly admin cookie, JSON bodies only (no uploads in /admin).
 * Mutations need the CSRF double-submit header and a same-origin Origin.
 */
const MAX_BODY = 64 * 1024;

async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (path[0] !== 'admin') return NextResponse.json({ code: 'NOT_FOUND' }, { status: 404 });
  const token = req.cookies.get(ADMIN)?.value;
  if (!token)
    return NextResponse.json(
      { code: 'UNAUTHENTICATED', message: 'กรุณาเข้าสู่ระบบผู้ตรวจ' },
      { status: 401 },
    );
  let body: ArrayBuffer | undefined;
  if (req.method !== 'GET') {
    const origin = req.headers.get('origin');
    if (origin && new URL(origin).host !== req.nextUrl.host)
      return NextResponse.json({ code: 'FORBIDDEN', message: 'คำขอไม่ถูกต้อง' }, { status: 403 });
    const csrf = req.cookies.get(CSRF)?.value;
    if (!csrf || csrf !== req.headers.get(CSRF_HEADER))
      return NextResponse.json({ code: 'FORBIDDEN', message: 'กรุณาโหลดหน้าใหม่' }, { status: 403 });
    body = await req.arrayBuffer();
    if (body.byteLength > MAX_BODY)
      return NextResponse.json({ code: 'VALIDATION' }, { status: 413 });
    if (writesTags(req.method, path)) {
      const checked = await withCheckedTags(body);
      if ('refusal' in checked) {
        const { status, code, message } = checked.refusal;
        return NextResponse.json({ code, message }, { status });
      }
      body = checked.body;
    }
  }
  const url = new URL(`${API_URL}/v1/${path.map(encodeURIComponent).join('/')}`);
  req.nextUrl.searchParams.forEach((v, k) => url.searchParams.append(k, v));
  const res = await fetch(url, {
    method: req.method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: req.headers.get('accept') ?? 'application/json',
      ...(body?.byteLength ? { 'content-type': 'application/json' } : {}),
    },
    body: body?.byteLength ? body : undefined,
    cache: 'no-store',
  });
  const out = new NextResponse(res.status === 204 ? null : await res.arrayBuffer(), {
    status: res.status,
  });
  for (const h of ['content-type', 'content-disposition']) {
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
