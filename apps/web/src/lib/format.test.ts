import { describe, expect, it } from 'vitest';
import { daysLeft, yearsSince } from './format';
import { safeNext } from './safe-next';

describe('format', () => {
  const now = new Date('2026-11-28T00:00:00Z');
  it('daysLeft rounds up and never goes negative', () => {
    expect(daysLeft('2026-11-28T12:00:00Z', now)).toBe(1);
    expect(daysLeft('2026-12-03T00:00:00Z', now)).toBe(5);
    expect(daysLeft('2026-11-01T00:00:00Z', now)).toBe(0);
  });
  it('yearsSince', () => {
    expect(yearsSince(null, now)).toBe(0);
    expect(yearsSince('2024-11-01T00:00:00Z', now)).toBe(2);
  });
});

describe('safeNext (no open redirect)', () => {
  it.each([
    ['/needs/abc', '/needs/abc'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    ['https://evil.example', '/'],
    [null, '/'],
  ])('%s → %s', (input, out) => expect(safeNext(input)).toBe(out));
});
