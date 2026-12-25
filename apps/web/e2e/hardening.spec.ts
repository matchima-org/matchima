import { expect, test } from '@playwright/test';
import { liffLogin } from './helpers';

test('security headers on pages (CSP, framing, nosniff)', async ({ page }) => {
  const r = await page.goto('/');
  const h = r!.headers();
  expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(h['content-security-policy']).toContain("object-src 'none'");
  expect(h['x-frame-options']).toBe('DENY');
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['x-powered-by']).toBeUndefined();
  expect((await page.request.get('/healthz')).ok()).toBe(true);
});

test('an address with an id that cannot be one is a page that is not there, not a fault', async ({
  page,
}) => {
  for (const path of ['/giving/needs/x.png', '/giving/needs/x.png/give', '/giving/temples/x.png'])
    expect((await page.request.get(path)).status(), path).toBe(404);
});

for (const path of ['/login', '/liff', '/admin/login', '/giving/needs', '/privacy'])
  test(`${path} runs only scripts with the nonce of the request`, async ({ page }) => {
    const refused: string[] = [];
    page.on('console', (m) => {
      if (/Content Security Policy/i.test(m.text())) refused.push(m.text());
    });
    const r = await page.goto(path);
    const all = (await r!.headersArray()).filter(
      (h) => h.name.toLowerCase() === 'content-security-policy',
    );
    expect(all).toHaveLength(1);
    const scripts = /script-src ([^;]*)/.exec(all[0]!.value)?.[1] ?? '';
    expect(scripts).not.toContain('unsafe-inline');
    const nonce = /'nonce-([^']+)'/.exec(scripts)?.[1];
    expect(nonce).toBeTruthy();
    await page.waitForLoadState('networkidle');
    // `next dev` hangs its own panel on an empty <script data-nextjs-dev-overlay>: there is nothing in it to run, and a
    // built site does not have it
    const inline = await page.evaluate(() =>
      [...document.scripts]
        .filter((s) => !s.src && !(s.dataset.nextjsDevOverlay && !s.textContent?.trim()))
        .map((s) => s.nonce),
    );
    expect(inline.length).toBeGreaterThan(0);
    expect(new Set(inline)).toEqual(new Set([nonce]));
    expect(refused).toEqual([]);
    // a script that came in with a text does not run
    await page.evaluate(() => {
      const s = document.createElement('script');
      s.textContent = 'window.__ran = true';
      document.body.append(s);
    });
    expect(await page.evaluate(() => '__ran' in window)).toBe(false);
  });

test('cross-site POST to the BFF is refused (CSRF)', async ({ page }) => {
  await liffLogin(page, 'csrf');
  const r = await page.request.post('/bff/me/delete', {
    headers: { origin: 'https://evil.example' },
    data: { confirm: 'ลบบัญชี' },
  });
  expect(r.status()).toBe(403);
  const noToken = await page.request.post('/bff/me/delete', { data: { confirm: 'ลบบัญชี' } });
  expect(noToken.status()).toBe(403);
});

test('PDPA: download my data, then delete my account (anonymise) from /privacy', async ({
  page,
}) => {
  await liffLogin(page, 'ผู้ใช้ทดสอบลบบัญชี');
  await page.goto('/privacy');
  const exp = await page.request.get('/bff/me/data-export');
  expect(exp.ok()).toBe(true);
  expect(exp.headers()['content-disposition']).toContain('attachment');
  expect((await exp.json()).user.displayName).toBe('ผู้ใช้ทดสอบลบบัญชี');

  const del = page.getByRole('button', { name: 'ลบบัญชีของฉัน' });
  await expect(del).toBeDisabled();
  await page.getByLabel('พิมพ์คำว่า “ลบบัญชี” เพื่อยืนยัน').fill('ลบบัญชี');
  await del.click();
  await page.waitForURL((u) => u.pathname === '/');
  await page.goto('/me/giving');
  await expect(page).toHaveURL(/\/login/);
});
