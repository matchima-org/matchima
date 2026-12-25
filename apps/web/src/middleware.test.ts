// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readdirSync } from 'node:fs';
import { config, middleware, previewGate } from './middleware';
import { closedInPreview, isProxyPath } from './lib/site-mode';

const req = (path: string, method = 'GET') =>
  new NextRequest(new URL(path, 'http://localhost:3000'), { method });

describe('closedInPreview', () => {
  it('closes sign-in, account, admin, LIFF, dev, auth, support, report and give pages', () => {
    for (const p of [
      '/login',
      '/signup',
      '/welcome',
      '/me',
      '/me/giving',
      '/me/account',
      '/admin',
      '/admin/login',
      '/admin/giving/slips',
      '/liff',
      '/liff/temple/new',
      '/dev/login',
      '/auth/dev-login',
      '/auth/liff',
      '/support',
      '/giving/report',
      '/giving/needs/abc/give',
    ])
      expect(closedInPreview(p), p).toBe(true);
  });
  it('keeps reading pages open', () => {
    for (const p of [
      '/',
      '/health',
      '/healthz',
      '/knowledge',
      '/knowledge/tipitaka',
      '/pariyatti',
      '/patipatti/safety',
      '/ai',
      '/search',
      '/giving',
      '/giving/needs',
      '/giving/needs/abc',
      '/giving/temples/t1',
      '/giving/transparency',
      '/about',
      '/privacy',
      '/membership', // a prefix of /me is not /me
      '/supporters', // a prefix of /support is not /support
    ])
      expect(closedInPreview(p), p).toBe(false);
  });
  it('knows the proxies', () => {
    expect(isProxyPath('/bff/v1/needs')).toBe(true);
    expect(isProxyPath('/bff-admin/v1/admin/queue')).toBe(true);
    expect(isProxyPath('/bffx')).toBe(false);
  });
});

describe('previewGate', () => {
  it('rewrites a closed page to the preview notice and marks it noindex', () => {
    const r = previewGate(req('/login?next=/me'));
    expect(r.headers.get('x-middleware-rewrite')).toBe('http://localhost:3000/preview-closed');
    expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');
  });
  it('lets reading pages through with noindex', () => {
    const r = previewGate(req('/knowledge'));
    expect(r.headers.get('x-middleware-rewrite')).toBeNull();
    expect(r.headers.get('x-middleware-next')).toBe('1');
    expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');
  });
  it('refuses every write through the proxies with 403 PREVIEW_READ_ONLY', async () => {
    for (const [path, method] of [
      ['/bff/v1/donations/slip', 'POST'],
      ['/bff/v1/me', 'PATCH'],
      ['/bff/v1/me', 'DELETE'],
      ['/bff-admin/v1/admin/needs/1/verify', 'POST'],
      ['/bff/v1/x', 'PUT'],
    ] as const) {
      const r = previewGate(req(path, method));
      expect(r.status, `${method} ${path}`).toBe(403);
      expect(await r.json()).toMatchObject({ code: 'PREVIEW_READ_ONLY' });
    }
  });
  it('lets reads through the proxy', () => {
    expect(previewGate(req('/bff/v1/public/needs')).status).toBe(200);
    expect(previewGate(req('/bff/v1/public/needs', 'HEAD')).status).toBe(200);
  });
});

describe('middleware', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('uses the preview gate when SITE_MODE=preview', async () => {
    vi.stubEnv('SITE_MODE', 'preview');
    const r = await middleware(req('/me'));
    expect(r.headers.get('x-middleware-rewrite')).toBe('http://localhost:3000/preview-closed');
  });
  it('changes nothing in live mode', async () => {
    vi.stubEnv('SITE_MODE', 'live');
    for (const p of ['/me', '/login', '/admin']) {
      const r = await middleware(req(p));
      expect(r.headers.get('x-middleware-rewrite')).toBeNull();
      expect(r.headers.get('x-robots-tag')).toBeNull();
    }
    const w = await middleware(req('/bff/v1/me', 'PATCH'));
    expect(w.status).toBe(200);
  });
});

describe('session renewal on a page load', () => {
  afterEach(() => vi.unstubAllGlobals());
  const visit = (answer: () => Promise<Response>) => {
    const f = vi.fn((_url: string, _init?: RequestInit) => answer());
    vi.stubGlobal('fetch', f);
    return {
      f,
      go: () =>
        middleware(
          new NextRequest('http://localhost:3000/me', {
            headers: { cookie: 'sd_rt=old', 'x-forwarded-for': '203.0.113.7' },
          }),
        ),
    };
  };
  const refused = (status: number) => () => Promise.resolve(Response.json({}, { status }));

  it('sends the visitor’s own address, and keeps the new session', async () => {
    const v = visit(() => Promise.resolve(Response.json({ accessToken: 'a', refreshToken: 'b' })));
    const r = await v.go();
    expect(new Headers(v.f.mock.calls[0]?.[1]?.headers).get('x-forwarded-for')).toBe('203.0.113.7');
    expect([r.cookies.get('sd_at')?.value, r.cookies.get('sd_rt')?.value]).toEqual(['a', 'b']);
  });
  it('ends the session when the api refuses it', async () => {
    const r = await visit(refused(401)).go();
    expect(r.cookies.get('sd_rt')?.value).toBe('');
  });
  it('signs nobody out while the api is busy, restarting or out of reach', async () => {
    for (const answer of [refused(429), refused(503), () => Promise.reject(new Error('down'))]) {
      const r = await visit(answer).go();
      expect(r.cookies.get('sd_rt')).toBeUndefined();
    }
  });
});

describe('middleware and ลานสนทนา', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const ask = (path: string, init?: { method?: string; cookie?: string }) =>
    middleware(
      new NextRequest(new URL(path, 'http://localhost:3000'), {
        method: init?.method,
        headers: init?.cookie ? { cookie: init.cookie } : {},
      }),
    );
  const rewritten = (r: Response) => r.headers.get('x-middleware-rewrite');

  it('leaves the microphone closed while the board is off, and opens it to our own pages while it is on', async () => {
    expect((await ask('/pativedha/board/new')).headers.get('permissions-policy')).toBeNull();
    vi.stubEnv('BOARD_ENABLED', 'true');
    expect((await ask('/pativedha/board/new')).headers.get('permissions-policy')).toBe(
      'camera=(), microphone=(self), geolocation=(self)',
    );
    vi.stubEnv('SITE_MODE', 'preview');
    expect((await ask('/pativedha/board/new')).headers.get('permissions-policy')).toBeNull();
  });

  it('preview: the board’s pages answer 404 by themselves, the rest of /me and /admin stays closed', async () => {
    vi.stubEnv('SITE_MODE', 'preview');
    for (const p of [
      '/pativedha/board',
      '/me/board',
      '/admin/board',
      '/pativedha/live',
      '/admin/live',
    ])
      expect(rewritten(await ask(p)), p).toBeNull();
    for (const p of ['/me', '/me/giving', '/admin', '/admin/giving', '/me/boards', '/admin/lives'])
      expect(rewritten(await ask(p)), p).toContain('/preview-closed');
    const w = await ask('/bff/board/threads', { method: 'POST' });
    expect([w.status, ((await w.json()) as { code: string }).code]).toEqual([
      403,
      'PREVIEW_READ_ONLY',
    ]);
  });

  it('never renews a session for a picture or a sound: a refresh cookie works once', async () => {
    const renew = vi.fn(() =>
      Promise.resolve(Response.json({ accessToken: 'a', refreshToken: 'b' })),
    );
    vi.stubGlobal('fetch', renew);
    await ask('/pativedha/board/media/m1', { cookie: 'sd_rt=old' });
    expect(renew).not.toHaveBeenCalled();
    await ask('/pativedha/board', { cookie: 'sd_rt=old' });
    expect(renew).toHaveBeenCalledTimes(1);
  });
});

describe('middleware and ห้องสนทนาสด', () => {
  afterEach(() => vi.unstubAllEnvs());
  const ask = async () => {
    const { headers } = await middleware(req('/pativedha/live/r1'));
    const connect = headers.get('content-security-policy')?.match(/connect-src ([^;]*)/)?.[1];
    return { mic: headers.get('permissions-policy'), connect };
  };

  it('opens the microphone and the one address of the sound only while the rooms are on', async () => {
    vi.stubEnv('LIVEKIT_URL', 'wss://sound.example.com');
    const off = await ask();
    expect(off.mic).toBeNull();
    expect(off.connect).toContain("'self'");
    expect(off.connect).not.toContain('sound.example.com');
    vi.stubEnv('LIVE_ENABLED', 'true');
    const on = await ask();
    expect(on.mic).toBe('camera=(), microphone=(self), geolocation=(self)');
    expect(on.connect?.split(' ')).toEqual(
      expect.arrayContaining(["'self'", 'wss://sound.example.com', 'https://sound.example.com']),
    );
    vi.stubEnv('SITE_MODE', 'preview');
    expect(await ask()).toEqual(off);
  });
  it('adds nothing to the policy that is not an address of a sound server', async () => {
    vi.stubEnv('LIVE_ENABLED', 'true');
    for (const x of [
      'wss://a.example.com; script-src *',
      'wss://a.example.com https://b.example.com',
      'wss://a.example.com/path',
      'javascript:alert(1)',
      '',
    ]) {
      vi.stubEnv('LIVEKIT_URL', x);
      expect((await ask()).connect, x).not.toMatch(/example|script|alert/);
    }
  });
});

describe('which scripts a page may run (PO 2026-12-25, order ก8)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const scripts = (csp: string | null) => csp?.match(/script-src ([^;]*)/)?.[1] ?? null;
  const nonceOf = (csp: string | null) => scripts(csp)?.match(/'nonce-([^']+)'/)?.[1];
  const visit = async (path: string, cookie = '') => {
    const r = await middleware(
      new NextRequest(new URL(path, 'http://localhost:3000'), { headers: { cookie } }),
    );
    return {
      csp: r.headers.get('content-security-policy'),
      // what the page is drawn with: Next.js puts the nonce it finds here on its own scripts
      drawnWith: r.headers.get('x-middleware-request-content-security-policy'),
      cookies: r.headers.get('x-middleware-request-cookie'),
    };
  };
  const strict = async (path: string, cookie?: string) => {
    const v = await visit(path, cookie);
    expect(scripts(v.csp), path).not.toContain('unsafe-inline');
    expect(nonceOf(v.csp), path).toBeTruthy();
    expect(v.drawnWith, path).toBe(v.csp);
    return v;
  };

  const SIGN_IN = [
    '/login',
    '/signup',
    '/welcome',
    '/me',
    '/me/account',
    '/me/board',
    '/me/giving',
    '/support',
    '/liff',
    '/liff/temple/new',
    '/admin',
    '/admin/login',
    '/admin/members/u1',
    '/admin/board',
    '/admin/live',
    '/giving/needs/n1/give',
    '/giving/report',
    '/privacy',
  ];
  const MEMBERS_TEXT = [
    '/pativedha/board',
    '/pativedha/board/new',
    '/pativedha/board/t/t1',
    '/pativedha/board/media/m1',
    '/pativedha/live',
    '/pativedha/live/r1',
    '/giving',
    '/giving/needs',
    '/giving/needs/n1',
    '/giving/temples/t1',
    '/giving/transparency',
  ];
  const READING_PAGES = [
    '/',
    '/about',
    '/terms',
    '/pariyatti',
    '/pariyatti/a/b/c',
    '/patipatti/safety',
    '/knowledge',
    '/knowledge/sources',
    '/library/religion/x',
    '/search?q=a',
  ];

  it('pages behind the sign-in and pages with members’ text run only scripts with the nonce of the request', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    for (const p of [...SIGN_IN, ...MEMBERS_TEXT]) await strict(p);
    const [a, b] = [await strict('/me'), await strict('/me')];
    expect(nonceOf(a.csp)).not.toBe(nonceOf(b.csp));
  });
  it('a page nobody has put on a list is on the strict side', async () => {
    for (const p of ['/something-new', '/aboutx', '/knowledgeable', '/about%']) await strict(p);
  });
  it('holds with the switches on, in preview and while a session is renewed', async () => {
    vi.stubEnv('LIVE_ENABLED', 'true');
    vi.stubEnv('LIVEKIT_URL', 'wss://sound.example.com');
    expect((await strict('/pativedha/live/r1')).csp).toContain('wss://sound.example.com');
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ accessToken: 'new-a', refreshToken: 'new-r' }))),
    );
    expect((await strict('/me', 'sd_rt=old')).cookies).toContain('sd_at=new-a');
    vi.stubEnv('SITE_MODE', 'preview');
    await strict('/me');
  });
  it('every page comes through here, also one whose address ends like a file; real files do not', () => {
    const comesThrough = (path: string) => new RegExp(`^${config.matcher[0]}$`).test(path);
    for (const p of [
      '/',
      '/me',
      '/giving/needs/x.png',
      '/pativedha/board/t/x.svg',
      '/admin/a/b.txt',
    ])
      expect(comesThrough(p), p).toBe(true);
    const files = readdirSync('public', { withFileTypes: true });
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(f.isFile(), `${f.name}: a folder in public/ needs its own line in the matcher`).toBe(
        true,
      );
      expect(comesThrough(`/${f.name}`), f.name).toBe(false);
    }
    for (const p of ['/robots.txt', '/sitemap.xml', '/icon.svg', '/_next/static/a.js'])
      expect(comesThrough(p), p).toBe(false);
  });
  it('reading pages keep the policy of next.config.ts', async () => {
    for (const p of READING_PAGES)
      expect(await visit(p), p).toMatchObject({ csp: null, drawnWith: null });
  });
  it('a reading page that comes to show members’ text changes sides with the switch', async () => {
    const pages = ['/knowledge/tipitaka/vinaya/x', '/knowledge/%74ipitaka/vinaya/x', '/pativedha'];
    for (const p of pages) expect((await visit(p)).csp, p).toBeNull();
    vi.stubEnv('BOARD_ENABLED', 'true');
    for (const p of pages) await strict(p);
    vi.stubEnv('BOARD_ENABLED', '');
    vi.stubEnv('LIVE_ENABLED', 'true');
    await strict('/pativedha');
  });
});
