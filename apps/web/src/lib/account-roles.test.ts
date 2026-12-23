import { describe, expect, it } from 'vitest';
import { isSangha } from './account-roles';

describe('isSangha', () => {
  it('is true for the people of a temple only, never for the site’s own team', () => {
    for (const r of ['MONK', 'STEWARD', 'ABBOT']) expect(isSangha(['DONOR', r]), r).toBe(true);
    expect(isSangha([])).toBe(false);
    expect(isSangha(['DONOR', 'VERIFIER', 'BOARD_MODERATOR'])).toBe(false);
  });
});
