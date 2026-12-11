import { describe, expect, it } from 'vitest';
import { RICH_MENUS, RICHMENU_SIZE, richMenuAreas } from './richmenu';

describe('rich menus', () => {
  it.each(RICH_MENUS)('$key tiles cover 2500×1686 exactly, without overlap', (def) => {
    const areas = richMenuAreas(def, 'https://example.test');
    const total = areas.reduce((s, a) => s + a.bounds.width * a.bounds.height, 0);
    expect(total).toBe(RICHMENU_SIZE.width * RICHMENU_SIZE.height);
    for (const a of areas) {
      expect(a.bounds.x + a.bounds.width).toBeLessThanOrEqual(RICHMENU_SIZE.width);
      expect(a.bounds.y + a.bounds.height).toBeLessThanOrEqual(RICHMENU_SIZE.height);
      expect(a.action.uri.startsWith('https://example.test/')).toBe(true);
    }
  });
  it('monk-facing menu never says ขอเงิน', () => {
    expect(JSON.stringify(RICH_MENUS)).not.toContain('ขอเงิน');
  });
  it('three menus: visitor (default), member, sangha', () => {
    expect(RICH_MENUS.map((m) => m.key)).toEqual(['visitor', 'member', 'sangha']);
  });
  it('every tile opens a page that exists on the site (no hidden or coming-soon targets)', () => {
    const SITE =
      /^\/(pariyatti|patipatti|knowledge|ai|giving|login|me(\/giving)?|liff(\/[a-z/]+)?)$/;
    for (const m of RICH_MENUS) for (const t of m.tiles) expect(t.path).toMatch(SITE);
  });
  it('the visitor menu never needs sign-in; only the member menu opens /me', () => {
    const paths = (k: string) => RICH_MENUS.find((m) => m.key === k)!.tiles.map((t) => t.path);
    expect(paths('visitor').some((p) => p.startsWith('/me'))).toBe(false);
    expect(paths('member')).toEqual(expect.arrayContaining(['/me', '/me/giving']));
  });
});
