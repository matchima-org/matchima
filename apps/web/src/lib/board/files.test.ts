import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { boardFile } from './files';

const ask = (headers: Record<string, string> = {}) =>
  new NextRequest('https://matchima.test/pativedha/board/media/m1', { headers });

describe('pictures and sounds of ลานสนทนา on their way through the web server', () => {
  const api = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
  beforeEach(() => {
    vi.stubEnv('BOARD_ENABLED', 'true');
    vi.stubGlobal('fetch', api);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    api.mockReset();
  });

  it('does not even ask the api while the board is off', async () => {
    vi.stubEnv('BOARD_ENABLED', 'false');
    expect((await boardFile(ask(), 'board/media/m1', 'token')).status).toBe(404);
    expect(api).not.toHaveBeenCalled();
  });
  it('passes on the range and who asks, and gives back the file with the api’s own headers', async () => {
    api.mockResolvedValue(
      new Response('xx', {
        status: 206,
        headers: {
          'content-type': 'audio/wav',
          'content-range': 'bytes 0-1/9',
          'cache-control': 'private, no-store',
          'x-internal': 'secret',
        },
      }),
    );
    const r = await boardFile(ask({ range: 'bytes=0-1' }), 'board/media/m1', 'token');
    expect(new Headers(api.mock.calls[0]![1].headers).get('range')).toBe('bytes=0-1');
    expect(new Headers(api.mock.calls[0]![1].headers).get('authorization')).toBe('Bearer token');
    expect(r.status).toBe(206);
    expect(r.headers.get('content-range')).toBe('bytes 0-1/9');
    expect(r.headers.get('cache-control')).toBe('private, no-store');
    expect(r.headers.get('x-internal')).toBeNull();
    expect(await r.text()).toBe('xx');
  });
  it('answers 404 at once for a file this visitor may not have, whatever the api’s reason', async () => {
    for (const status of [401, 403, 404, 500]) {
      const refused = Response.json({ code: 'X', message: 'เหตุผลภายใน' }, { status });
      refused.clone(); // as Next does: a cancel() on one copy never ends while the other is open
      api.mockResolvedValue(refused);
      const r = await boardFile(ask(), 'board/media/m1', undefined);
      expect([r.status, await r.text()], String(status)).toEqual([404, '']);
    }
    api.mockResolvedValue(new Response('', { status: 429 }));
    expect((await boardFile(ask(), 'board/media/m1', undefined)).status).toBe(429);
  });
});
