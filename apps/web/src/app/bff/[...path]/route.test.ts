// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const setSession = vi.hoisted(() => vi.fn());
vi.mock('@/lib/session', async (orig) => ({
  ...(await orig<typeof import('@/lib/session')>()),
  setSession,
}));
import { GET, POST } from './route';

/** An access token that has `left` seconds of its 900 left. */
const pass = (left: number) => {
  const exp = Math.floor(Date.now() / 1000) + left;
  return `h.${Buffer.from(JSON.stringify({ iat: exp - 900, exp })).toString('base64url')}.s`;
};

describe('the proxy and a session that is about to end', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });
  const call = async (
    path: string,
    token: string | null,
    { method = 'GET', status = 200 }: { method?: string; status?: number } = {},
  ) => {
    const asked: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string | URL) => {
        const at = new URL(url).pathname;
        asked.push(at);
        if (at.endsWith('/auth/refresh'))
          return Promise.resolve(Response.json({ accessToken: 'new', refreshToken: 'next' }));
        const first = asked.filter((x) => x === at).length === 1;
        return Promise.resolve(Response.json({}, { status: first ? status : 200 }));
      }),
    );
    const cookie = `sd_rt=old; sd_csrf=c${token ? `; sd_at=${token}` : ''}`;
    const req = new NextRequest(`http://localhost:3000/bff/${path}`, {
      method,
      headers: { cookie, 'x-sd-csrf': 'c' },
    });
    const ctx = { params: Promise.resolve({ path: path.split('/') }) };
    const res = await (method === 'GET' ? GET : POST)(req, ctx);
    return { status: res.status, asked };
  };

  it('renews ahead of time on what the pages of a live room ask by themselves', async () => {
    const r = await call('live/rooms/r1/state', pass(200));
    expect(r).toEqual({ status: 200, asked: ['/v1/live/rooms/r1/state', '/v1/auth/refresh'] });
    expect(setSession).toHaveBeenCalledWith({ accessToken: 'new', refreshToken: 'next' });
  });
  it('leaves a pass alone that is still good for long', async () => {
    const r = await call('live/rooms/r1/state', pass(800));
    expect(r.asked).toEqual(['/v1/live/rooms/r1/state']);
    expect(setSession).not.toHaveBeenCalled();
  });
  it('does not renew ahead of time on what a member presses: two at once would sign them out', async () => {
    expect((await call('live/rooms/r1/hand', pass(200), { method: 'POST' })).asked).toHaveLength(1);
    expect((await call('board/threads', pass(200))).asked).toHaveLength(1);
    expect((await call('live/rooms', null)).asked).toHaveLength(1);
  });
  it('renews once and asks again after the api refused, as before', async () => {
    const r = await call('live/rooms/r1/state', pass(-5), { status: 401 });
    expect(r.status).toBe(200);
    expect(r.asked).toEqual([
      '/v1/live/rooms/r1/state',
      '/v1/auth/refresh',
      '/v1/live/rooms/r1/state',
    ]);
  });
});
