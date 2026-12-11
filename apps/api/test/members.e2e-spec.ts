import { createTestApp, type TestApp } from './app';
import { makeWorld } from './factory';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.app.close());
const bearer = (tok: string) => ({ Authorization: `Bearer ${tok}` });

describe('/admin/members (work order step 7)', () => {
  it('lists data requests and audits the view', async () => {
    const w = await makeWorld(t.prisma);
    const donor = await t.login(w.donor);
    await t.http().post('/v1/me/requests').set(bearer(donor)).send({ kind: 'DELETE' }).expect(200);
    const va = await t.adminLogin(w.verifierA);
    const before = await t.prisma.auditLog.count({ where: { action: 'member.requests.view' } });
    const r = await t.http().get('/v1/admin/members/requests').set(bearer(va)).expect(200);
    expect(r.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: w.donor, kind: 'DELETE', status: 'PENDING' }),
      ]),
    );
    expect(await t.prisma.auditLog.count({ where: { action: 'member.requests.view' } })).toBe(
      before + 1,
    );
  });

  it('opening one member writes member.view with the Verifier as actor', async () => {
    const w = await makeWorld(t.prisma);
    const va = await t.adminLogin(w.verifierA);
    const r = await t.http().get(`/v1/admin/members/${w.donor}`).set(bearer(va)).expect(200);
    expect(r.body).toMatchObject({
      id: w.donor,
      lineLinked: true,
      notify: { givingReports: true },
    });
    const log = await t.prisma.auditLog.findFirstOrThrow({
      where: { action: 'member.view', entityId: w.donor },
      orderBy: { createdAt: 'desc' },
    });
    expect(log.actorId).toBe(w.verifierA);
    await t.http().get('/v1/admin/members/does-not-exist').set(bearer(va)).expect(404);
  });

  it('members and donors cannot read member data (a LINE session is not an admin session)', async () => {
    const w = await makeWorld(t.prisma);
    const donor = await t.login(w.donor);
    const before = await t.prisma.auditLog.count({ where: { action: { startsWith: 'member.' } } });
    await t.http().get('/v1/admin/members/requests').set(bearer(donor)).expect(401);
    await t.http().get(`/v1/admin/members/${w.donor2}`).set(bearer(donor)).expect(401);
    await t.http().get('/v1/admin/members/requests').expect(401);
    expect(await t.prisma.auditLog.count({ where: { action: { startsWith: 'member.' } } })).toBe(
      before,
    );
  });
});
