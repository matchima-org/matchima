import { afterEach, describe, expect, it, vi } from 'vitest';
import { contentSecurityPolicy } from './csp';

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
  it('is the same as before in every other rule while a sound server is given', () => {
    const but = (csp: string) => csp.split('; ').filter((x) => !x.startsWith('connect-src'));
    expect(but(contentSecurityPolicy({ ws: 'wss://a', http: 'https://a' }))).toEqual(
      but(contentSecurityPolicy()),
    );
  });
});
