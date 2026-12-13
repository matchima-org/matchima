// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { middleware, previewGate } from './middleware';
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
