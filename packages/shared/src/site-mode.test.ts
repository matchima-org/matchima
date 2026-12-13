import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentSiteMode, InvalidSiteModeError, parseSiteMode } from './site-mode';

describe('parseSiteMode', () => {
  it('defaults to live when unset or empty', () => {
    expect(parseSiteMode(undefined)).toBe('live');
    expect(parseSiteMode('')).toBe('live');
  });
  it('accepts live and preview', () => {
    expect(parseSiteMode('live')).toBe('live');
    expect(parseSiteMode('preview')).toBe('preview');
  });
  it('rejects anything else, including other casings', () => {
    for (const v of ['Preview', 'prod', 'true', ' preview'])
      expect(() => parseSiteMode(v)).toThrow(InvalidSiteModeError);
  });
});

describe('currentSiteMode', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('reads SITE_MODE at call time', () => {
    vi.stubEnv('SITE_MODE', 'preview');
    expect(currentSiteMode()).toBe('preview');
    vi.stubEnv('SITE_MODE', '');
    expect(currentSiteMode()).toBe('live');
  });
});
