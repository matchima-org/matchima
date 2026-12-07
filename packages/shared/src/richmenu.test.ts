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
});
