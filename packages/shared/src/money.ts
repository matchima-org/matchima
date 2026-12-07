/** Money is always integer satang (1 baht = 100 satang). Never floats. */
export const SATANG_PER_BAHT = 100;

export function assertSatang(value: number): number {
  if (!Number.isSafeInteger(value))
    throw new RangeError(`amount must be an integer number of satang: ${value}`);
  return value;
}

/** Parses user input in baht ("3,200" / "3200.50") into satang without floating point. */
export function parseBahtToSatang(input: string): number | null {
  const s = input.replace(/[,\s]/g, '');
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const whole = Number(m[1]);
  const frac = Number((m[2] ?? '').padEnd(2, '0') || '0');
  return whole * SATANG_PER_BAHT + frac;
}

export function bahtToSatang(baht: number): number {
  if (!Number.isSafeInteger(baht)) throw new RangeError('whole baht only');
  return baht * SATANG_PER_BAHT;
}

/** "3,200" or "3,200.50" (Thai locale grouping). UI formatting only. */
export function formatBaht(satang: number): string {
  assertSatang(satang);
  const negative = satang < 0;
  const abs = Math.abs(satang);
  const whole = Math.floor(abs / SATANG_PER_BAHT);
  const frac = abs % SATANG_PER_BAHT;
  const grouped = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 0 }).format(whole);
  return `${negative ? '-' : ''}${grouped}${frac ? '.' + String(frac).padStart(2, '0') : ''}`;
}

/** Integer percentage 0–100, floored, so a bar never shows 100% before the target is met. */
export function fundedPercent(raisedSatang: number, targetSatang: number): number {
  if (targetSatang <= 0) return 0;
  return Math.min(100, Math.floor((raisedSatang * 100) / targetSatang));
}

export function remainingSatang(raisedSatang: number, targetSatang: number): number {
  return Math.max(0, targetSatang - raisedSatang);
}
