import { describe, expect, it } from 'vitest';
import { assertNotProduction, FakeInProductionError } from './fakes';

describe('assertNotProduction', () => {
  it('throws in production', () => {
    expect(() => assertNotProduction('FakeX', 'production')).toThrow(FakeInProductionError);
  });
  it('allows development, test and unset', () => {
    for (const env of ['development', 'test', undefined])
      expect(() => assertNotProduction('FakeX', env)).not.toThrow();
  });
});
