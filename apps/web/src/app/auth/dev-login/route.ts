import { type NextRequest, NextResponse } from 'next/server';
import { API_URL, FAKE_AUTH } from '@/lib/env';
import { safeNext } from '@/lib/safe-next';
import { setSession } from '@/lib/session';

/** Dev-only: signs in as a seeded user. Disabled unless NEXT_PUBLIC_AUTH_MODE=fake and not production (api refuses too). */
export async function POST(req: NextRequest) {
  if (!FAKE_AUTH) return new NextResponse('Not found', { status: 404 });
  const form = await req.formData();
  const userId = String(form.get('userId') ?? '');
  const next = safeNext(String(form.get('next') ?? '/'));
  const r = await fetch(`${API_URL}/v1/auth/dev-login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ userId }),
    cache: 'no-store',
  });
  if (!r.ok)
    return NextResponse.redirect(
      new URL(`/dev/login?error=1&next=${encodeURIComponent(next)}`, req.url),
      303,
    );
  await setSession(await r.json());
  return NextResponse.redirect(new URL(next, req.url), 303);
}
