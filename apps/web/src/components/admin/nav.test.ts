import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminHome, adminNav } from './nav';

const keys = (roles: string[]) => adminNav(roles).flatMap((g) => g.items.map(([, , key]) => key));
const VERIFIER_PAGES = keys(['VERIFIER']);

describe('/admin menu', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('has no ลานสนทนา for anyone while BOARD_ENABLED is off', () => {
    expect(keys(['VERIFIER', 'BOARD_MODERATOR'])).toEqual(VERIFIER_PAGES);
    expect(VERIFIER_PAGES).not.toContain('board');
    expect(keys(['BOARD_MODERATOR'])).toEqual([]);
    expect(adminHome(['BOARD_MODERATOR'])).toBe('/admin/login');
  });

  it('follows the roles while it is on (owner decision 3)', () => {
    vi.stubEnv('BOARD_ENABLED', 'true');
    expect(keys(['VERIFIER'])).toEqual(VERIFIER_PAGES);
    expect(keys(['BOARD_MODERATOR'])).toEqual(['board']);
    const both = keys(['BOARD_MODERATOR', 'VERIFIER']);
    expect(both.filter((k) => k !== 'board')).toEqual(VERIFIER_PAGES);
    expect(both.indexOf('board')).toBe(both.indexOf('ai') + 1);
    expect(adminHome(['BOARD_MODERATOR'])).toBe('/admin/board');
    expect(adminHome(['BOARD_MODERATOR', 'VERIFIER'])).toBe('/admin/giving');
  });
});
