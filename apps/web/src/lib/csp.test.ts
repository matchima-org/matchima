import { afterEach, describe, expect, it, vi } from 'vitest';
import { contentSecurityPolicy, newNonce } from './csp';

const rule = (csp: string, name: string) =>
  csp
    .split('; ')
    .find((x) => x.startsWith(`${name} `))
    ?.split(' ')
    .slice(1);

describe('content security policy', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('reaches nothing but this site and LINE unless a sound server is given', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const line = ['https://*.line.me', 'https://*.line-scdn.net', 'https://*.line-apps.com'];
    expect(rule(contentSecurityPolicy(), 'connect-src')).toEqual(["'self'", ...line]);
    const sound = { ws: 'wss://sound.example.com', http: 'https://sound.example.com' };
    expect(rule(contentSecurityPolicy(sound), 'connect-src')).toEqual([
      "'self'",
      ...line,
      sound.ws,
      sound.http,
    ]);
  });
  it('allows what only development needs in development only', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const live = contentSecurityPolicy();
    expect(live).not.toContain('unsafe-eval');
    expect(live).not.toContain('localhost');
    expect(rule(live, 'connect-src')).not.toContain('ws:');
    vi.stubEnv('NODE_ENV', 'development');
    expect(contentSecurityPolicy()).toContain('unsafe-eval');
  });
  it('lets inline scripts run only by their nonce when there is one', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(rule(contentSecurityPolicy(null, 'abc123=='), 'script-src')).toEqual([
      "'self'",
      "'nonce-abc123=='",
      'https://static.line-scdn.net',
    ]);
    expect(rule(contentSecurityPolicy(), 'script-src')).toContain("'unsafe-inline'");
    // the order is about scripts: the pages set styles in their markup
    expect(rule(contentSecurityPolicy(null, 'abc'), 'style-src')).toContain("'unsafe-inline'");
  });
  it('takes nothing for a nonce that is not one', () => {
    for (const x of ['', "a' 'unsafe-inline", 'a; script-src *', 'a b'])
      expect(() => contentSecurityPolicy(null, x), x).toThrow('not a nonce');
  });
  it('makes a new nonce each time, of 16 random bytes', () => {
    const many = Array.from({ length: 50 }, newNonce);
    expect(new Set(many).size).toBe(50);
    for (const x of many) expect(atob(x)).toHaveLength(16);
  });
  it('is the same as before in every other rule while a sound server is given', () => {
    const but = (csp: string) => csp.split('; ').filter((x) => !x.startsWith('connect-src'));
    expect(but(contentSecurityPolicy({ ws: 'wss://a', http: 'https://a' }))).toEqual(
      but(contentSecurityPolicy()),
    );
  });
});
