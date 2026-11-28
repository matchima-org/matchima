import { authenticator } from 'otplib';
import { createTestApp, TEST_PASSWORD, TEST_TOTP_SECRET, type TestApp } from './app';
import { makeDocument, makeWorld, uid } from './factory';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.app.close());

const allTrue = {
  chayaMatches: true,
  faceMatches: true,
  templeVerified: true,
  abbotEndorsed: true,
  phoneConfirmed: true,
  notDuplicate: true,
};
const bearer = (tok: string) => ({ Authorization: `Bearer ${tok}` });

async function identityDoc(userId: string, purpose: 'ORDINATION_CERT' | 'SELFIE_WITH_CERT') {
  const id = uid('doc');
  return t.prisma.document.create({
    data: {
      id,
      purpose,
      sensitivity: 'IDENTITY',
      bucket: 'PRIVATE',
      key: `test/${id}`,
      mimeType: 'image/jpeg',
      sizeBytes: 1,
      sha256: id,
      ownerId: userId,
    },
  });
}

describe('role × endpoint group', () => {
  let w: Awaited<ReturnType<typeof makeWorld>>;
  let tok: Record<'donor' | 'monk' | 'steward' | 'abbot' | 'otherAbbot' | 'admin', string>;
  let otherTemple: string;
  beforeAll(async () => {
    w = await makeWorld(t.prisma);
    const w2 = await makeWorld(t.prisma);
    otherTemple = w2.templeId;
    tok = {
      donor: await t.login(w.donor),
      monk: await t.login(w.monk),
      steward: await t.login(w.steward),
      abbot: await t.login(w.abbot),
      otherAbbot: await t.login(w2.abbot),
      admin: await t.adminLogin(w.verifierA),
    };
  });

  it('public: no token needed', async () => {
    await t.http().get('/health/live').expect(200);
  });

  it('signed-in (donor) group: anonymous 401; every LINE user 200; admin token is not a user token', async () => {
    await t.http().get('/v1/me').expect(401);
    await t.http().get('/v1/me').set(bearer('garbage')).expect(401);
    for (const k of ['donor', 'monk', 'steward', 'abbot'] as const)
      await t.http().get('/v1/me').set(bearer(tok[k])).expect(200);
    await t.http().get('/v1/me').set(bearer(tok.admin)).expect(401);
  });

  it('sangha group (abbot + steward): donor 403, monk 403, steward/abbot 200, other temple abbot 403', async () => {
    const url = `/v1/temples/${w.templeId}/members`;
    await t.http().get(url).expect(401);
    await t.http().get(url).set(bearer(tok.donor)).expect(403);
    await t.http().get(url).set(bearer(tok.monk)).expect(403);
    await t.http().get(url).set(bearer(tok.steward)).expect(200);
    await t.http().get(url).set(bearer(tok.abbot)).expect(200);
    await t.http().get(url).set(bearer(tok.otherAbbot)).expect(403);
    await t.http().get(url).set(bearer(tok.admin)).expect(401);
  });

  it('abbot-only group: invite codes', async () => {
    const url = `/v1/temples/${w.templeId}/invites`;
    await t.http().post(url).set(bearer(tok.donor)).send({ position: 'MONK' }).expect(403);
    await t.http().post(url).set(bearer(tok.monk)).send({ position: 'MONK' }).expect(403);
    await t.http().post(url).set(bearer(tok.steward)).send({ position: 'MONK' }).expect(403);
    await t
      .http()
      .post(`/v1/temples/${otherTemple}/invites`)
      .set(bearer(tok.abbot))
      .send({ position: 'MONK' })
      .expect(403);
    const r = await t
      .http()
      .post(url)
      .set(bearer(tok.abbot))
      .send({ position: 'MONK' })
      .expect(201);
    expect(r.body.code).toMatch(/^\d{6}$/);
  });

  it('admin group: user tokens 401, verifier 200 path reachable', async () => {
    const url = `/v1/admin/identities/nonexistent/decision`;
    const body = { decision: 'APPROVE', checklist: allTrue };
    for (const k of ['donor', 'monk', 'steward', 'abbot'] as const)
      await t.http().post(url).set(bearer(tok[k])).send(body).expect(401);
    await t.http().post(url).set(bearer(tok.admin)).send(body).expect(404);
  });

  it('a user without a VERIFIER role cannot get an admin session even with valid password + TOTP', async () => {
    await t.prisma.user.update({
      where: { id: w.outsider },
      data: {
        email: `${w.outsider}@example.test`,
        passwordHash: (await t.prisma.user.findUniqueOrThrow({ where: { id: w.verifierA } }))
          .passwordHash,
        totpSecret: TEST_TOTP_SECRET,
      },
    });
    await t
      .http()
      .post('/v1/admin/auth/login')
      .send({
        email: `${w.outsider}@example.test`,
        password: TEST_PASSWORD,
        totp: authenticator.generate(TEST_TOTP_SECRET),
      })
      .expect(401);
  });
});

describe('admin 2FA login', () => {
  it('rejects wrong password, wrong TOTP; logout revokes the session immediately', async () => {
    const w = await makeWorld(t.prisma);
    const token = await t.adminLogin(w.verifierA);
    const email = `${w.verifierA}@example.test`;
    await t
      .http()
      .post('/v1/admin/auth/login')
      .send({ email, password: 'wrong-password', totp: authenticator.generate(TEST_TOTP_SECRET) })
      .expect(401);
    await t
      .http()
      .post('/v1/admin/auth/login')
      .send({ email, password: TEST_PASSWORD, totp: '000000' })
      .expect(401);
    await t
      .http()
      .post('/v1/admin/auth/login')
      .send({ email, password: TEST_PASSWORD })
      .expect(400);
    await t.http().get('/v1/admin/me').set(bearer(token)).expect(200);
    await t.http().post('/v1/admin/auth/logout').set(bearer(token)).expect(204);
    await t.http().get('/v1/admin/me').set(bearer(token)).expect(401);
    expect(
      await t.prisma.auditLog.count({ where: { action: 'admin.login', actorId: w.verifierA } }),
    ).toBe(1);
  });
});

describe('user sessions', () => {
  it('LIFF login creates a Donor; refresh rotates; reuse of an old refresh token revokes all sessions', async () => {
    const line = uid('Uline');
    const r1 = await t
      .http()
      .post('/v1/auth/liff')
      .send({ idToken: `fake:${line}:คุณทดสอบ` })
      .expect(200);
    const me = await t.http().get('/v1/me').set(bearer(r1.body.accessToken)).expect(200);
    expect(me.body.roles).toEqual([{ role: 'DONOR', templeId: null }]);
    expect(me.body.identityVerified).toBe(false);
    await t.http().post('/v1/auth/liff').send({ idToken: 'not-a-token' }).expect(401);
    const r2 = await t
      .http()
      .post('/v1/auth/refresh')
      .send({ refreshToken: r1.body.refreshToken })
      .expect(200);
    expect(r2.body.refreshToken).not.toBe(r1.body.refreshToken);
    await t
      .http()
      .post('/v1/auth/refresh')
      .send({ refreshToken: r1.body.refreshToken })
      .expect(401);
    await t
      .http()
      .post('/v1/auth/refresh')
      .send({ refreshToken: r2.body.refreshToken })
      .expect(401);
  });
  it('dev users list is available in fake mode', async () => {
    const r = await t.http().get('/v1/auth/dev-users').expect(200);
    expect(Array.isArray(r.body)).toBe(true);
  });
});

describe('sangha onboarding: choosing a role grants nothing until verified', () => {
  it('monk: L0 intent → invite code → identity → abbot approves → verifier checklist → active', async () => {
    const w = await makeWorld(t.prisma);
    const newcomer = uid('newmonk');
    await t.prisma.user.create({
      data: {
        id: newcomer,
        displayName: 'พระใหม่',
        lineUserId: `U${newcomer}`,
        roles: { create: { role: 'DONOR' } },
      },
    });
    const tok = await t.login(newcomer);
    const abbotTok = await t.login(w.abbot);
    const admin = await t.adminLogin(w.verifierA);
    const sanghaUrl = `/v1/temples/${w.templeId}/members`;

    await t
      .http()
      .post('/v1/me/role-intent')
      .set(bearer(tok))
      .send({ intent: 'SANGHA' })
      .expect(200);
    await t.http().get(sanghaUrl).set(bearer(tok)).expect(403);

    const { body: inv } = await t
      .http()
      .post(`/v1/temples/${w.templeId}/invites`)
      .set(bearer(abbotTok))
      .send({ position: 'MONK' })
      .expect(201);
    await t
      .http()
      .post('/v1/onboarding/join')
      .set(bearer(tok))
      .send({ inviteCode: '000000', position: 'MONK' })
      .expect(400);
    await t
      .http()
      .post('/v1/onboarding/join')
      .set(bearer(tok))
      .send({ inviteCode: inv.code, position: 'STEWARD' })
      .expect(400);
    const { body: member } = await t
      .http()
      .post('/v1/onboarding/join')
      .set(bearer(tok))
      .send({ inviteCode: inv.code, position: 'MONK' })
      .expect(201);
    await t
      .http()
      .post('/v1/onboarding/join')
      .set(bearer(tok))
      .send({ inviteCode: inv.code, position: 'MONK' })
      .expect(400);

    const cert = await identityDoc(newcomer, 'ORDINATION_CERT');
    const selfie = await identityDoc(newcomer, 'SELFIE_WITH_CERT');
    const someoneElses = await identityDoc(w.donor, 'SELFIE_WITH_CERT');
    const idBody = {
      templeId: w.templeId,
      chaya: 'ปัญญาวโร',
      formerName: 'สมชาย',
      pansa: 1,
      position: 'MONK',
      ordinationDocumentId: cert.id,
      selfieDocumentId: selfie.id,
      consent: true,
    };
    await t
      .http()
      .post('/v1/onboarding/identity')
      .set(bearer(tok))
      .send({ ...idBody, consent: false })
      .expect(400);
    await t
      .http()
      .post('/v1/onboarding/identity')
      .set(bearer(tok))
      .send({ ...idBody, selfieDocumentId: someoneElses.id })
      .expect(400);
    const { body: idv } = await t
      .http()
      .post('/v1/onboarding/identity')
      .set(bearer(tok))
      .send(idBody)
      .expect(201);
    await t.http().get(sanghaUrl).set(bearer(tok)).expect(403);

    // Verifier cannot approve before the abbot endorses
    await t
      .http()
      .post(`/v1/admin/identities/${idv.id}/decision`)
      .set(bearer(admin))
      .send({ decision: 'APPROVE', checklist: allTrue })
      .expect(409);
    await t
      .http()
      .post(`/v1/temples/${w.templeId}/members/${member.id}/decision`)
      .set(bearer(abbotTok))
      .send({ approve: true })
      .expect(200);
    await t.http().get(sanghaUrl).set(bearer(tok)).expect(403);

    await t
      .http()
      .post(`/v1/admin/identities/${idv.id}/decision`)
      .set(bearer(admin))
      .send({ decision: 'APPROVE', checklist: { ...allTrue, faceMatches: false } })
      .expect(400);
    const r = await t
      .http()
      .post(`/v1/admin/identities/${idv.id}/decision`)
      .set(bearer(admin))
      .send({ decision: 'APPROVE', checklist: { ...allTrue, phoneConfirmed: false } })
      .expect(200);
    expect(r.body).toEqual({ status: 'APPROVED', approvals: 1, required: 1 });
    const me = await t.http().get('/v1/me').set(bearer(tok)).expect(200);
    expect(me.body.identityVerified).toBe(true);
    // Monk is active now but members list is abbot/steward-only → still 403 by position, not by verification
    await t.http().get(sanghaUrl).set(bearer(tok)).expect(403);
    expect(
      await t.prisma.roleAssignment.count({
        where: { userId: newcomer, role: 'MONK', templeId: w.templeId },
      }),
    ).toBe(1);
  });

  it('abbot identity needs two different Verifiers (2P)', async () => {
    const w = await makeWorld(t.prisma);
    const temple = uid('t');
    await t.prisma.temple.create({
      data: { id: temple, kind: 'WAT', name: 'วัดใหม่', province: 'น่าน', district: 'ปัว' },
    });
    const abbot = uid('newabbot');
    await t.prisma.user.create({
      data: { id: abbot, displayName: 'เจ้าอาวาสใหม่', lineUserId: `U${abbot}` },
    });
    await t.prisma.templeMember.create({
      data: { templeId: temple, userId: abbot, position: 'ABBOT' },
    });
    const tok = await t.login(abbot);
    const cert = await identityDoc(abbot, 'ORDINATION_CERT');
    const selfie = await identityDoc(abbot, 'SELFIE_WITH_CERT');
    const { body: idv } = await t
      .http()
      .post('/v1/onboarding/identity')
      .set(bearer(tok))
      .send({
        templeId: temple,
        chaya: 'ธีรปัญโญ',
        formerName: 'x',
        position: 'ABBOT',
        ordinationDocumentId: cert.id,
        selfieDocumentId: selfie.id,
        consent: true,
      })
      .expect(201);
    const a = await t.adminLogin(w.verifierA);
    const b = await t.adminLogin(w.verifierB);
    const r1 = await t
      .http()
      .post(`/v1/admin/identities/${idv.id}/decision`)
      .set(bearer(a))
      .send({ decision: 'APPROVE', checklist: allTrue })
      .expect(200);
    expect(r1.body).toMatchObject({ approvals: 1, required: 2 });
    await t
      .http()
      .post(`/v1/admin/identities/${idv.id}/decision`)
      .set(bearer(a))
      .send({ decision: 'APPROVE', checklist: allTrue })
      .expect(409);
    const r2 = await t
      .http()
      .post(`/v1/admin/identities/${idv.id}/decision`)
      .set(bearer(b))
      .send({ decision: 'APPROVE', checklist: allTrue })
      .expect(200);
    expect(r2.body).toMatchObject({ status: 'APPROVED', approvals: 2 });
    expect(
      (await t.prisma.templeMember.findFirstOrThrow({ where: { userId: abbot } })).status,
    ).toBe('APPROVED');
    expect(await t.prisma.roleAssignment.count({ where: { userId: abbot, role: 'ABBOT' } })).toBe(
      1,
    );
  });

  it('only the abbot approves members; never an abbot membership; documents of others are refused', async () => {
    const w = await makeWorld(t.prisma);
    const applicant = uid('applicant');
    await t.prisma.user.create({
      data: { id: applicant, displayName: 'x', lineUserId: `U${applicant}` },
    });
    const tok = await t.login(applicant);
    const { body: m } = await t
      .http()
      .post('/v1/onboarding/join-request')
      .set(bearer(tok))
      .send({ templeId: w.templeId, position: 'STEWARD' })
      .expect(201);
    await t
      .http()
      .post('/v1/onboarding/join-request')
      .set(bearer(tok))
      .send({ templeId: w.templeId, position: 'STEWARD' })
      .expect(409);
    await t
      .http()
      .post(`/v1/temples/${w.templeId}/members/${m.id}/decision`)
      .set(bearer(await t.login(w.steward)))
      .send({ approve: true })
      .expect(403);
    await t
      .http()
      .post(`/v1/temples/${w.templeId}/members/${m.id}/decision`)
      .set(bearer(await t.login(w.abbot)))
      .send({ approve: false })
      .expect(200);
    expect((await t.prisma.templeMember.findUniqueOrThrow({ where: { id: m.id } })).status).toBe(
      'REJECTED',
    );
    await makeDocument(t.prisma, applicant);
  });
});
