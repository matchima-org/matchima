import { afterEach, describe, expect, it, vi } from 'vitest';
import { assertContentFakeAllowed, assertNotProduction, FakeInProductionError } from './fakes';

describe('assertNotProduction', () => {
  it('throws in production', () => {
    expect(() => assertNotProduction('FakeX', 'production')).toThrow(FakeInProductionError);
  });
  it('allows development, test and unset', () => {
    for (const env of ['development', 'test', undefined])
      expect(() => assertNotProduction('FakeX', env)).not.toThrow();
  });
});

describe('assertNotProduction ignores SITE_MODE', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('still throws in production when SITE_MODE=preview is set', () => {
    vi.stubEnv('SITE_MODE', 'preview');
    expect(() => assertNotProduction('FakeSlipVerifier', 'production')).toThrow(
      FakeInProductionError,
    );
  });
});

describe('assertContentFakeAllowed', () => {
  it('throws in production in live mode', () => {
    expect(() => assertContentFakeAllowed('FakeCorpus', 'production', 'live')).toThrow(
      FakeInProductionError,
    );
  });
  it('allows production in preview mode', () => {
    expect(() => assertContentFakeAllowed('FakeCorpus', 'production', 'preview')).not.toThrow();
  });
  it('allows development and test in any mode', () => {
    for (const env of ['development', 'test', undefined])
      for (const mode of ['live', 'preview'] as const)
        expect(() => assertContentFakeAllowed('FakeCorpus', env, mode)).not.toThrow();
  });
});
