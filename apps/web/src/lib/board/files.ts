import 'server-only';
import { boardEnabled } from '@matchima/shared';
import { type NextRequest, NextResponse } from 'next/server';
import { API_URL } from '../env';

const PASS_ON = [
  'content-type',
  'content-length',
  'content-range',
  'content-disposition',
  'accept-ranges',
  'cache-control',
  'x-content-type-options',
] as const;

/**
 * A picture or a sound of ลานสนทนา, streamed from the api. The api decides on every request whether this visitor may
 * have it, so there is no link to the storage anywhere. Range is passed on: Safari plays no sound without it.
 */
export async function boardFile(req: NextRequest, path: string, token: string | undefined) {
  if (!boardEnabled()) return new NextResponse(null, { status: 404 });
  const headers = new Headers();
  for (const h of ['range', 'x-forwarded-for']) {
    const v = req.headers.get(h);
    if (v) headers.set(h, v);
  }
  if (token) headers.set('authorization', `Bearer ${token}`);
  const res = await fetch(`${API_URL}/v1/${path}`, { headers, cache: 'no-store' });
  if (!res.ok && res.status !== 416) {
    // The answer is a short error text. It is read to its end, not cancelled: Next keeps a second copy of the stream,
    // and cancel() on one of two copies waits for the other for ever.
    await res.arrayBuffer().catch(() => undefined);
    // signed out or not allowed looks the same as not there
    return new NextResponse(null, { status: res.status === 429 ? 429 : 404 });
  }
  const out = new Headers();
  for (const h of PASS_ON) {
    const v = res.headers.get(h);
    if (v) out.set(h, v);
  }
  return new NextResponse(res.body, { status: res.status, headers: out });
}
