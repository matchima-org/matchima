import { CONSENT_KINDS, CONSENT_VERSION } from '@matchima/shared';
import { reportRecipients } from '../src/modules/notifications/notification-events';
import { createTestApp, type TestApp } from './app';
import { makeWorld } from './factory';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.app.close());
const bearer = (tok: string) => ({ Authorization: `Bearer ${tok}` });

describe('Matchima.org account (work order step 2)', () => {
  it('shows defaults for a new account: giving reports on, others off, not onboarded', async () => {
    const w = await makeWorld(t.prisma);
    const tok = await t.login(w.donor);
    const r = await t.http().get('/v1/me/account').set(bearer(tok)).expect(200);
    expect(r.body).toMatchObject({
      displayName: w.donor,
      lineLinked: true,
      locale: 'th',
      onboarded: false,
      notify: { lessons: false, givingReports: true, news: false },
      consents: [],
      requests: [],
    });
    await t.http().get('/v1/me/account').expect(401);
  });

  it('updates name and notification choices, marks onboarding done once, audits without values', async () => {
    const w = await makeWorld(t.prisma);
    const tok = await t.login(w.donor);
    const r = await t
      .http()
      .patch('/v1/me/account')
      .set(bearer(tok))
      .send({
        displayName: '  คุณทดสอบ  ',
        notifyNews: true,
        notifyGivingReports: false,
        onboarded: true,
      })
      .expect(200);
    expect(r.body.displayName).toBe('คุณทดสอบ');
    expect(r.body.notify).toEqual({ lessons: false, givingReports: false, news: true });
    expect(r.body.onboarded).toBe(true);
    const log = await t.prisma.auditLog.findFirstOrThrow({
      where: { action: 'account.update', entityId: w.donor },
    });
    expect(JSON.stringify(log)).not.toContain('คุณทดสอบ');
  });

  it('rejects unknown fields, empty names and over-long names', async () => {
    const w = await makeWorld(t.prisma);
    const tok = await t.login(w.donor);
    for (const body of [
      { role: 'VERIFIER' },
      { displayName: '   ' },
      { displayName: 'ก'.repeat(61) },
    ])
      await t.http().patch('/v1/me/account').set(bearer(tok)).send(body).expect(400);
  });

  it('records all three sign-up consents once per version (idempotent)', async () => {
    const w = await makeWorld(t.prisma);
    const tok = await t.login(w.donor);
    const body = { version: CONSENT_VERSION, accepted: [...CONSENT_KINDS] };
    await t.http().post('/v1/me/consents').set(bearer(tok)).send(body).expect(200);
    await t.http().post('/v1/me/consents').set(bearer(tok)).send(body).expect(200);
    expect(await t.prisma.consent.count({ where: { userId: w.donor } })).toBe(3);
    await t
      .http()
      .post('/v1/me/consents')
      .set(bearer(tok))
      .send({ version: CONSENT_VERSION, accepted: ['TERMS'] })
      .expect(400);
    await t
      .http()
      .post('/v1/me/consents')
      .set(bearer(tok))
      .send({ version: 'other', accepted: [...CONSENT_KINDS] })
      .expect(400);
  });

  it('a delete request only queues a request: the account and its data stay untouched', async () => {
    const w = await makeWorld(t.prisma);
    const tok = await t.login(w.donor);
    const a = await t
      .http()
      .post('/v1/me/requests')
      .set(bearer(tok))
      .send({ kind: 'DELETE' })
      .expect(200);
    expect(a.body).toMatchObject({ kind: 'DELETE', status: 'PENDING', created: true });
    const again = await t
      .http()
      .post('/v1/me/requests')
      .set(bearer(tok))
      .send({ kind: 'DELETE' })
      .expect(200);
    expect(again.body).toMatchObject({ id: a.body.id, created: false });
    await t.http().post('/v1/me/requests').set(bearer(tok)).send({ kind: 'EXPORT' }).expect(200);
    const u = await t.prisma.user.findUniqueOrThrow({ where: { id: w.donor } });
    expect(u.status).toBe('ACTIVE');
    expect(u.lineUserId).toBe(`U${w.donor}`);
    expect(await t.prisma.pdpaRequest.count({ where: { userId: w.donor } })).toBe(2);
    expect(
      await t.prisma.auditLog.count({ where: { action: 'pdpa.request', actorId: w.donor } }),
    ).toBe(2);
    // Still signed in: nothing was revoked.
    await t.http().get('/v1/me/account').set(bearer(tok)).expect(200);
    await t.http().post('/v1/me/requests').set(bearer(tok)).send({ kind: 'WIPE' }).expect(400);
  });

  it('donors who switched off giving reports do not get the "รายงานผล" message', async () => {
    const w = await makeWorld(t.prisma);
    await t.prisma.userSettings.create({ data: { userId: w.donor2, notifyGivingReports: false } });
    await t.prisma.userSettings.create({ data: { userId: w.outsider, notifyNews: true } });
    expect(await reportRecipients(t.prisma, [w.donor, w.donor2, w.outsider])).toEqual([
      w.donor,
      w.outsider,
    ]);
    expect(await reportRecipients(t.prisma, [])).toEqual([]);
  });
});
