// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

const visit = vi.hoisted(() => ({ token: '', from: '', headerReads: 0 }));
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      get: (n: string) => (visit.token && n === 'sd_at' ? { value: visit.token } : undefined),
    }),
  headers: () => {
    visit.headerReads++;
    return Promise.resolve(new Headers(visit.from ? { 'x-forwarded-for': visit.from } : {}));
  },
}));

import { api, apiByIdOrNull, ApiError, apiOrNull } from './api';

/** The api limits requests per address: what each kind of read tells it about who is asking. */
describe('api()', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Object.assign(visit, { token: '', from: '', headerReads: 0 });
  });
  const answer = (status = 200, body: unknown = {}) => {
    const f = vi.fn((_url: string, _init?: RequestInit) =>
      Promise.resolve(Response.json(body, { status })),
    );
    vi.stubGlobal('fetch', f);
    return () => new Headers(f.mock.calls.at(-1)?.[1]?.headers);
  };

  it('sends the visitor’s own address with a read for one visitor, signed in or not', async () => {
    const sent = answer();
    Object.assign(visit, { token: 't1', from: '203.0.113.7' });
    await api('/me', { auth: true });
    expect(sent().get('authorization')).toBe('Bearer t1');
    expect(sent().get('x-forwarded-for')).toBe('203.0.113.7');
    visit.token = '';
    await api('/board/threads', { auth: 'optional' });
    expect(sent().get('authorization')).toBeNull();
    expect(sent().get('x-forwarded-for')).toBe('203.0.113.7');
  });

  it('leaves a public read alone: no address, so the page can still be cached', async () => {
    const sent = answer();
    visit.from = '203.0.113.7';
    await api('/needs');
    expect(sent().get('x-forwarded-for')).toBeNull();
    expect(visit.headerReads).toBe(0);
  });

  it('refuses a member’s read without a session, and reports the api’s own refusal', async () => {
    answer();
    await expect(api('/me', { auth: true })).rejects.toMatchObject({ status: 401 });
    answer(429, { code: 'RATE_LIMITED', message: 'x' });
    visit.token = 't1';
    await expect(api('/me', { auth: true })).rejects.toEqual(
      new ApiError(429, 'RATE_LIMITED', 'x'),
    );
  });

  it('a page with an id in its address is not there when the id cannot be one, and other faults stay faults', async () => {
    answer(404, { code: 'NOT_FOUND' });
    expect(await apiOrNull('/needs/n1')).toBeNull();
    expect(await apiByIdOrNull('/live/rooms/r1')).toBeNull();
    answer(400, { code: 'VALIDATION' });
    expect(await apiByIdOrNull('/live/rooms/%E0%B8%81')).toBeNull();
    await expect(apiOrNull('/needs/%E0%B8%81')).rejects.toMatchObject({ status: 400 });
    answer(500);
    await expect(apiByIdOrNull('/live/rooms/r1')).rejects.toMatchObject({ status: 500 });
  });
});
