import type { KpiReport } from '@matchima/shared';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { ANONYMISED_NAME } from '../src/modules/privacy/privacy.service';
import { createTestApp, type TestApp } from './app';
import { makeWorld, uid } from './factory';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.app.close());
const bearer = (tok: string) => ({ Authorization: `Bearer ${tok}` });
const day = 86_400_000;

describe('HTTP hardening', () => {
  it('security headers on every response', async () => {
    const r = await t.http().get('/v1/needs').expect(200);
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['content-security-policy']).toContain("default-src 'self'");
    const scripts = /script-src ([^;]*)/.exec(r.headers['content-security-policy'] ?? '')?.[1];
    expect(scripts).toBe("'self'");
    expect(r.headers['x-frame-options']).toBeDefined();
    expect(r.headers['strict-transport-security']).toBeDefined();
    expect(r.headers['x-powered-by']).toBeUndefined();
  });

  it('the pages of the api need no inline script (/docs, off in production)', async () => {
    const r = await t.http().get('/docs').expect(200);
    const tags = r.text.match(/<script[^>]*>[^<]*/g) ?? [];
    expect(tags.length).toBeGreaterThan(0);
    for (const x of tags) expect(x).toMatch(/^<script src="[^"]+"[^>]*>\s*$/);
  });

  it('size limits: JSON body ≤ 1 MB, upload ≤ 10 MB, one file', async () => {
    const w = await makeWorld(t.prisma);
    const tok = await t.login(w.monk);
    const json = await t
      .http()
      .post('/v1/sangha/needs')
      .set(bearer(tok))
      .set('content-type', 'application/json')
      .send(JSON.stringify({ title: 'x'.repeat(1_100_000) }))
      .then(
        (r) => r.status,
        (e: { code?: string }) => e.code,
      );
    expect([413, 'ECONNRESET', 'EPIPE']).toContain(json);
    const big = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } })
      .png()
      .toBuffer();
    const docsBefore = await t.prisma.document.count({ where: { ownerId: w.monk } });
    // The server stops reading at the limit: the client sees 400/413 or a reset connection.
    const outcome = await t
      .http()
      .post('/v1/documents')
      .set(bearer(tok))
      .field('purpose', 'NEED_PHOTO')
      .attach('file', Buffer.concat([big, randomBytes(10 * 1024 * 1024 + 10)]), 'big.png')
      .then(
        (r) => r.status,
        (e: { code?: string }) => e.code,
      );
    expect([400, 413, 'ECONNRESET', 'EPIPE']).toContain(outcome);
    expect(await t.prisma.document.count({ where: { ownerId: w.monk } })).toBe(docsBefore);
  });

  it('health: live and ready (DB) outside /v1, not rate-limited', async () => {
    await t.http().get('/health/live').expect(200, { status: 'ok' });
    await t.http().get('/health/ready').expect(200, { status: 'ok', db: 'ok' });
  });
});

describe('PDPA: export and delete (= anonymise)', () => {
  it('export returns only the caller’s data and is audited', async () => {
    const w = await makeWorld(t.prisma);
    const tok = await t.login(w.donor);
    await t.http().post(`/v1/temples/${w.templeId}/follow`).set(bearer(tok));
    const r = await t.http().get('/v1/me/data-export').set(bearer(tok)).expect(200);
    expect(r.headers['content-disposition']).toContain('attachment');
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.body.user.id).toBe(w.donor);
    expect(JSON.stringify(r.body)).not.toContain(w.donor2);
    expect(JSON.stringify(r.body)).not.toMatch(/passwordHash|totpSecret|refreshTokenHash/);
    expect(
      await t.prisma.auditLog.count({ where: { action: 'pdpa.export', entityId: w.donor } }),
    ).toBe(1);
    await t.http().get('/v1/me/data-export').expect(401);
  });

  it('delete anonymises the person, keeps append-only money records, and locks the account at once', async () => {
    const w = await makeWorld(t.prisma);
    const tok = await t.login(w.steward);
    const need = await t.prisma.need.create({
      data: {
        id: uid('need'),
        templeId: w.templeId,
        createdById: w.monk,
        type: 'FINANCIAL',
        category: 'UTILITIES',
        title: 'ค่าไฟ',
        reason: 'r',
        targetSatang: 100_000,
        deadline: new Date(Date.now() + 10 * day),
        status: 'OPEN',
        verifiedAt: new Date(),
        receiverId: w.receiverId,
      },
    });
    const donation = await t.prisma.donation.create({
      data: {
        needId: need.id,
        donorId: w.steward,
        receiverId: w.receiverId,
        amountSatang: 10_000,
        confirmedBy: 'SYSTEM',
      },
    });
    await t.prisma.notificationOutbox.create({
      data: { userId: w.steward, template: 'slip.rejected', payload: {}, idempotencyKey: uid('k') },
    });
    await t.http().post('/v1/me/delete').set(bearer(tok)).send({ confirm: 'yes' }).expect(400);
    await t
      .http()
      .post('/v1/me/delete')
      .set(bearer(tok))
      .send({ confirm: 'ลบบัญชี' })
      .expect(200, { status: 'ANONYMISED' });

    const u = await t.prisma.user.findUniqueOrThrow({ where: { id: w.steward } });
    expect(u).toMatchObject({
      displayName: ANONYMISED_NAME,
      lineUserId: null,
      status: 'ANONYMISED',
    });
    expect(await t.prisma.session.count({ where: { userId: w.steward, revokedAt: null } })).toBe(0);
    expect(
      await t.prisma.roleAssignment.count({ where: { userId: w.steward, revokedAt: null } }),
    ).toBe(0);
    expect(await t.prisma.templeMember.findFirst({ where: { userId: w.steward } })).toMatchObject({
      status: 'REMOVED',
    });
    expect(
      await t.prisma.notificationOutbox.count({ where: { userId: w.steward, status: 'PENDING' } }),
    ).toBe(0);
    // money record untouched (append-only), still counted for the Need
    expect(await t.prisma.donation.findUniqueOrThrow({ where: { id: donation.id } })).toMatchObject(
      { amountSatang: 10_000, donorId: w.steward },
    );
    // the still-unexpired access token no longer works
    await t.http().get('/v1/me').set(bearer(tok)).expect(401);
    const log = await t.prisma.auditLog.findFirstOrThrow({
      where: { action: 'pdpa.anonymise', entityId: w.steward },
    });
    expect(JSON.stringify(log)).not.toContain(w.steward + '@');
  });

  it('a Verifier account cannot self-delete through the user endpoint', async () => {
    const w = await makeWorld(t.prisma);
    const tok = await t.login(w.verifierA);
    await t.http().post('/v1/me/delete').set(bearer(tok)).send({ confirm: 'ลบบัญชี' }).expect(403);
  });
});

describe('KPI report (PRD §7)', () => {
  it('counts verification, funding, proof on time, time to fund and donor repeat', async () => {
    const w = await makeWorld(t.prisma);
    const va = await t.adminLogin(w.verifierA);
    const get = async () =>
      (await t.http().get('/v1/admin/stats').set(bearer(va)).expect(200)).body as KpiReport;
    const before = await get();
    const now = t.clock.now().getTime();
    const at = (d: number) => new Date(now + d * day);
    const mk = (over: Record<string, unknown>) =>
      t.prisma.need.create({
        data: {
          id: uid('kpi'),
          templeId: w.templeId,
          createdById: w.monk,
          type: 'FINANCIAL',
          category: 'MEDICAL',
          title: 'kpi',
          reason: 'r',
          targetSatang: 10_000,
          deadline: at(30),
          receiverId: w.receiverId,
          ...over,
        },
      });
    // approved, funded in 4 days, proof on day 10 → on time
    const a = await mk({
      status: 'CLOSED',
      verifiedAt: at(-90),
      fundedAt: at(-86),
      fulfilledAt: at(-76),
      closedAt: at(-75),
    });
    // approved, funded in 6 days, no proof after 40 days → late
    await mk({ status: 'FUNDED', verifiedAt: at(-46), fundedAt: at(-40) });
    // approved, expired with nothing raised
    await mk({ status: 'EXPIRED', verifiedAt: at(-50), expiredAt: at(-20) });
    // rejected
    await mk({ status: 'REJECTED', rejectedAt: at(-5) });
    // donor gives twice to different Needs within 60 days; donor2 once, 100 days ago
    const b = await mk({ status: 'OPEN', verifiedAt: at(-3) });
    const give = (donorId: string, needId: string, d: number) =>
      t.prisma.donation.create({
        data: {
          needId,
          donorId,
          receiverId: w.receiverId,
          amountSatang: 1_000,
          confirmedBy: 'SYSTEM',
          createdAt: at(d),
        },
      });
    await give(w.donor, a.id, -88);
    await give(w.donor, b.id, -40);
    await give(w.donor2, a.id, -100);

    const after = await get();
    const d = (k: 'verificationRate' | 'fundingConversion' | 'proofCompletion' | 'donorRepeat') => [
      after[k].numerator - before[k].numerator,
      after[k].denominator - before[k].denominator,
    ];
    expect(d('verificationRate')).toEqual([4, 5]);
    expect(d('fundingConversion')).toEqual([2, 3]);
    expect(d('proofCompletion')).toEqual([1, 2]);
    expect(d('donorRepeat')).toEqual([1, 2]);
    expect(after.verificationRate.target).toBe(80);
    const med = after.timeToFund.find((r) => r.category === 'MEDICAL')!;
    expect(med.targetDays).toBe(7);
    expect(med.count).toBeGreaterThanOrEqual(2);
    await t
      .http()
      .get('/v1/admin/stats')
      .set(bearer(await t.login(w.donor)))
      .expect(401);
  });
});
