import { IDENTITY_CHECKLIST } from '@sahadhammika/shared';
import { createHmac, randomBytes } from 'node:crypto';
import { type Page } from '@playwright/test';

/** Fake-mode login through the dev user picker (exactly what a developer clicks). */
export async function devLogin(page: Page, userId: string, next = '/') {
  await page.goto(`/dev/login?next=${encodeURIComponent(next)}`);
  await page
    .locator('form', { has: page.locator(`input[name="userId"][value="${userId}"]`) })
    .getByRole('button')
    .click();
  await page.waitForURL((u) => !u.pathname.startsWith('/dev/login'));
}

export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

export const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
/** Seeded local Verifiers (apps/api/prisma/seed.ts). Local-only credentials, never used outside dev. */
const ADMIN = {
  password: process.env.E2E_ADMIN_PASSWORD ?? 'local-dev-only-password',
  totpSecret: process.env.E2E_TOTP_SECRET ?? 'KVKFKRCPNZQUYMLXOVYDSQKJKZDTSRLD',
};

/** A fresh LINE user per run (fake auth only accepts "fake:<lineUserId>:<name>"). Cookies land in the page's context. */
export async function liffLogin(page: Page, name: string) {
  const id = `e2e-${randomBytes(6).toString('hex')}`;
  const r = await page.request.post('/auth/liff', { data: { idToken: `fake:${id}:${name}` } });
  if (r.status() !== 204) throw new Error(`liff login failed: ${r.status()}`);
}

function base32(s: string) {
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of s.replace(/=+$/, '')) bits += a.indexOf(c).toString(2).padStart(5, '0');
  return Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
}
export function totp(secret: string, now = Date.now()) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const h = createHmac('sha1', base32(secret)).update(msg).digest();
  const o = h[h.length - 1]! & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** Verifier api session (the admin UI arrives in Phase 7; here the api is called directly). */
export async function adminApi(page: Page, email = 'verifier-a@example.test') {
  const r = await page.request.post(`${API}/v1/admin/auth/login`, {
    data: { email, password: ADMIN.password, totp: totp(ADMIN.totpSecret) },
  });
  if (!r.ok()) throw new Error(`admin login failed: ${r.status()} ${await r.text()}`);
  const { accessToken } = (await r.json()) as { accessToken: string };
  const headers = { authorization: `Bearer ${accessToken}` };
  return {
    get: async <T>(path: string) =>
      (await (await page.request.get(`${API}/v1${path}`, { headers })).json()) as T,
    post: async (path: string, data: unknown) =>
      page.request.post(`${API}/v1${path}`, { headers, data }),
  };
}

export const allChecklist = () => Object.fromEntries(IDENTITY_CHECKLIST.map(([k]) => [k, true]));

/** 1×1 PNG: valid image for upload tests (the api re-encodes and strips metadata). */
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
export const file = (name: string) => ({ name, mimeType: 'image/png', buffer: PNG });
