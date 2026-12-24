// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
import { endsSoon } from './session';

const token = (claims: object) =>
  `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;

describe('endsSoon', () => {
  const t = token({ iat: 1000, exp: 1900 });
  it('is true in the last third of a pass and after its end', () => {
    expect(endsSoon(t, 1000_000)).toBe(false);
    expect(endsSoon(t, 1599_000)).toBe(false);
    expect(endsSoon(t, 1601_000)).toBe(true);
    expect(endsSoon(t, 2000_000)).toBe(true);
  });
  it('does not guess about a pass it cannot read', () => {
    for (const x of ['', 'x', 'a.b.c', token({})]) expect(endsSoon(x, 1000_000)).toBe(false);
  });
});
