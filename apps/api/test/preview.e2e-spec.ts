import { createTestApp, type TestApp } from './app';
import { makeWorld } from './factory';

/** SITE_MODE=preview (DECISIONS MO-9-2): reads work, every write is refused before it reaches a controller. */
let t: TestApp;
const prev = process.env.SITE_MODE;
beforeAll(async () => {
  process.env.SITE_MODE = 'preview';
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
  if (prev === undefined) delete process.env.SITE_MODE;
  else process.env.SITE_MODE = prev;
});

describe('preview mode (read-only api)', () => {
  it('answers every health check', async () => {
    await t.http().get('/health').expect(200, { status: 'ok' });
    await t.http().get('/health/live').expect(200);
    await t.http().get('/health/ready').expect(200);
  });

  it('serves public reads', async () => {
    await t.http().get('/v1/needs').expect(200);
  });

  it('refuses sign-in, admin sign-in and every write with 403 PREVIEW_READ_ONLY', async () => {
    const w = await makeWorld(t.prisma);
    const users = await t.prisma.user.count();
    const writes: [string, string][] = [
      ['post', '/v1/auth/dev-login'],
      ['post', '/v1/auth/liff'],
      ['post', '/v1/auth/refresh'],
      ['post', '/v1/admin/auth/login'],
      ['post', '/v1/needs/x/donations'],
      ['patch', '/v1/me'],
      ['put', '/v1/me'],
      ['delete', '/v1/me'],
      ['post', '/v1/admin/notifications/x/retry'],
      ['post', '/v1/webhooks/line'],
      ['post', '/health'],
    ];
    for (const [method, path] of writes) {
      const r = await (
        t.http() as unknown as Record<string, (p: string) => import('supertest').Test>
      )[method]!(path).send({ userId: w.monk });
      expect([method, path, r.status]).toEqual([method, path, 403]);
      expect(r.body).toMatchObject({ code: 'PREVIEW_READ_ONLY' });
    }
    expect(await t.prisma.user.count()).toBe(users);
  });
});
