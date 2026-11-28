import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import path from 'node:path';
import { devLogin, horizontalOverflow } from './helpers';
import { LIFF_ROUTES } from './routes';

const OUT = path.resolve(__dirname, '../../../docs/screenshots');

/** LIFF screens: 390px screenshot, no horizontal scroll at 360px, axe clean, never "ขอเงิน". */
for (const r of LIFF_ROUTES) {
  test(r.name, async ({ page }) => {
    await devLogin(page, r.login, r.path);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(r.path);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: path.join(OUT, `${r.name}-390.png`), fullPage: true });
    await expect(page.getByText(/ขอเงิน/)).toHaveCount(0);
    const res = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      res.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map(
          (v) =>
            `${v.id}: ${v.nodes
              .map((n) => n.target.join(' '))
              .slice(0, 3)
              .join(' | ')}`,
        ),
    ).toEqual([]);
    await page.setViewportSize({ width: 360, height: 780 });
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
}
