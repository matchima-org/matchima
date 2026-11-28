import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import path from 'node:path';
import { devLogin, horizontalOverflow } from './helpers';
import { DONOR_ROUTES, WIDTHS } from './routes';

const OUT = path.resolve(__dirname, '../../../docs/screenshots');

/** Phase 5 DoD: screenshots at 390 + 1440, no horizontal scroll at 360, axe has no serious/critical violations. */
for (const r of DONOR_ROUTES) {
  test.describe(r.name, () => {
    test.beforeEach(async ({ page }) => {
      if ('login' in r) await devLogin(page, r.login, r.path);
    });

    for (const w of WIDTHS) {
      test(`screenshot ${w.label}`, async ({ page }) => {
        await page.setViewportSize({ width: w.width, height: w.height });
        await page.goto(r.path);
        await page.waitForLoadState('networkidle');
        await page.screenshot({ path: path.join(OUT, `${r.name}-${w.label}.png`), fullPage: true });
      });
    }

    test('no horizontal scroll at 360px', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 780 });
      await page.goto(r.path);
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });

    test('axe: no serious or critical violations', async ({ page }) => {
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(r.path);
        const res = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        const bad = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(
          bad.map(
            (v) =>
              `${width}px ${v.id}: ${v.nodes
                .map((n) => n.target.join(' '))
                .slice(0, 3)
                .join(' | ')}`,
          ),
        ).toEqual([]);
      }
    });
  });
}
