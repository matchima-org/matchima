import { describe, expect, it } from 'vitest';
import { formatClock } from './meditation-timer';

describe('formatClock', () => {
  it('shows mm:ss with Arabic digits by default (home card)', () => {
    expect(formatClock(20 * 60)).toBe('20:00');
    expect(formatClock(5 * 60)).toBe('05:00');
    expect(formatClock(61.2)).toBe('01:02');
  });
  it('shows Thai digits on the ปฏิบัติ pages', () => {
    expect(formatClock(20 * 60, true)).toBe('๒๐:๐๐');
    expect(formatClock(9, true)).toBe('๐๐:๐๙');
  });
  it('never goes below zero', () => {
    expect(formatClock(-3)).toBe('00:00');
  });
});
