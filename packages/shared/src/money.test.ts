import { describe, expect, it } from 'vitest';
import {
  assertSatang,
  bahtToSatang,
  formatBaht,
  fundedPercent,
  parseBahtToSatang,
  remainingSatang,
} from './money';

describe('money', () => {
  it('parses baht strings into integer satang without floats', () => {
    expect(parseBahtToSatang('3,200')).toBe(320000);
    expect(parseBahtToSatang('0.1')).toBe(10);
    expect(parseBahtToSatang('19.99')).toBe(1999);
    expect(parseBahtToSatang(' 1 000 ')).toBe(100000);
    expect(parseBahtToSatang('1.234')).toBeNull();
    expect(parseBahtToSatang('-5')).toBeNull();
    expect(parseBahtToSatang('abc')).toBeNull();
    expect(parseBahtToSatang('')).toBeNull();
  });
  it('formats with Thai grouping', () => {
    expect(formatBaht(320000)).toBe('3,200');
    expect(formatBaht(320050)).toBe('3,200.50');
    expect(formatBaht(-3000)).toBe('-30');
    expect(formatBaht(0)).toBe('0');
  });
  it('rejects non-integer satang', () => {
    expect(() => assertSatang(1.5)).toThrow();
    expect(() => formatBaht(0.5)).toThrow();
    expect(() => bahtToSatang(1.5)).toThrow();
    expect(bahtToSatang(300)).toBe(30000);
  });
  it('never shows 100% before target is met', () => {
    expect(fundedPercent(319999, 320000)).toBe(99);
    expect(fundedPercent(320000, 320000)).toBe(100);
    expect(fundedPercent(500000, 320000)).toBe(100);
    expect(fundedPercent(1, 0)).toBe(0);
    expect(remainingSatang(100, 300)).toBe(200);
    expect(remainingSatang(400, 300)).toBe(0);
  });
});
