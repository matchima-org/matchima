import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { ProofDeadlineJob } from '../src/modules/jobs/proof-deadline.job';
import { FakeNotifier, NOTIFIER } from '../src/modules/notifications/notifier';
import { MAX_ATTEMPTS, OutboxService } from '../src/modules/notifications/outbox.service';
import { createTestApp, type TestApp } from './app';
import { makeWorld, uid } from './factory';

let t: TestApp;
let outbox: OutboxService;
let fake: FakeNotifier;
beforeAll(async () => {
  t = await createTestApp();
  outbox = t.app.get(OutboxService);
  fake = t.app.get(NOTIFIER);
});
afterAll(() => t.app.close());

const bearer = (tok: string) => ({ Authorization: `Bearer ${tok}` });
const png = () =>
  sharp({
    create: {
      width: 8 + (randomBytes(1).readUInt8(0) % 40),
      height: 9,
      channels: 3,
      background: { r: randomBytes(1)[0]!, g: 7, b: 9 },
    },
  })
    .png()
    .toBuffer();
const checklist = {
  templeRegistered: true,
  creatorAuthorized: true,
  abbotEndorsed: true,
  amountMatchesEvidence: true,
  noPublicHealthData: true,
  receiverIsInstitution: true,
};
const line = (userId: string) => `U${userId}`;
/** Delivers everything due (twice: the second run must find nothing new). */
async function flush() {
  const r = await outbox.deliver(500);
  expect((await outbox.deliver(500)).sent).toBe(0);
  return r;
}

describe('outbox', () => {
  it('enqueue is idempotent per key and skips users without LINE (Verifiers)', async () => {
    const w = await makeWorld(t.prisma);
    await t.prisma.user.update({ where: { id: w.verifierA }, data: { lineUserId: null } });
    const key = uid('k');
    const n = await t.prisma.$transaction(async (tx) => {
      const a = await outbox.enqueue(tx, [
        { userId: w.donor, key, payload: { template: 'slip.rejected', needId: 'x', title: 'ก' } },
        {
          userId: w.verifierA,
          key: `${key}-v`,
          payload: { template: 'slip.rejected', needId: 'x', title: 'ก' },
        },
      ]);
      const b = await outbox.enqueue(tx, [
        { userId: w.donor, key, payload: { template: 'slip.rejected', needId: 'x', title: 'ก' } },
      ]);
      return [a, b];
    });
    expect(n).toEqual([1, 0]);
    expect(
      await t.prisma.notificationOutbox.count({ where: { idempotencyKey: { startsWith: key } } }),
    ).toBe(1);
  });

  it('a rolled-back change leaves no message (same transaction)', async () => {
    const w = await makeWorld(t.prisma);
    const key = uid('rollback');
    await expect(
      t.prisma.$transaction(async (tx) => {
        await outbox.enqueue(tx, [
          { userId: w.donor, key, payload: { template: 'slip.rejected', needId: 'x', title: 'ก' } },
        ]);
        throw new Error('business change failed');
      }),
    ).rejects.toThrow();
    expect(await t.prisma.notificationOutbox.count({ where: { idempotencyKey: key } })).toBe(0);
  });

  it('transient failure → FAILED with backoff → retried later and SENT once', async () => {
    const w = await makeWorld(t.prisma);
    const key = uid('retry');
    await t.prisma.$transaction((tx) =>
      outbox.enqueue(tx, [
        {
          userId: w.donor,
          key,
          payload: { template: 'slip.rejected', needId: 'x', title: 'ทดสอบลองใหม่' },
        },
      ]),
    );
    await outbox.deliver(500); // drain anything else due first
    fake.failNext = 0;
    await t.prisma.notificationOutbox.update({
      where: { idempotencyKey: key },
      data: { status: 'PENDING', attempts: 0, nextAttemptAt: t.clock.now() },
    });
    fake.failNext = 1;
    await outbox.deliver(500);
    let row = await t.prisma.notificationOutbox.findUniqueOrThrow({
      where: { idempotencyKey: key },
    });
    expect(row).toMatchObject({ status: 'FAILED', attempts: 1 });
    expect(row.nextAttemptAt.getTime()).toBeGreaterThan(t.clock.now().getTime());
    expect((await outbox.deliver(500)).sent).toBe(0); // not due yet
    t.clock.set(new Date(row.nextAttemptAt.getTime() + 1));
    await outbox.deliver(500);
    row = await t.prisma.notificationOutbox.findUniqueOrThrow({ where: { idempotencyKey: key } });
    expect(row).toMatchObject({ status: 'SENT', attempts: 2, lastError: null });
    expect(fake.messagesTo(line(w.donor)).filter((m) => m.includes('ทดสอบลองใหม่'))).toHaveLength(1);
  });

  it(`gives up after ${MAX_ATTEMPTS} attempts (DEAD); a Verifier can requeue it`, async () => {
    const w = await makeWorld(t.prisma);
    const key = uid('dead');
    await t.prisma.$transaction((tx) =>
      outbox.enqueue(tx, [
        { userId: w.donor, key, payload: { template: 'slip.rejected', needId: 'x', title: 'ก' } },
      ]),
    );
    await t.prisma.notificationOutbox.update({
      where: { idempotencyKey: key },
      data: { attempts: MAX_ATTEMPTS - 1, status: 'FAILED', nextAttemptAt: new Date(0) },
    });
    fake.failNext = 1;
    await outbox.deliver(500);
    const row = await t.prisma.notificationOutbox.findUniqueOrThrow({
      where: { idempotencyKey: key },
    });
    expect(row.status).toBe('DEAD');
    fake.failNext = 0;
    const va = await t.adminLogin(w.verifierA);
    const dead = await t
      .http()
      .get('/v1/admin/notifications')
      .query({ status: 'DEAD' })
      .set(bearer(va))
      .expect(200);
    expect(dead.body.map((r: { id: string }) => r.id)).toContain(row.id);
    expect(JSON.stringify(dead.body)).not.toContain('payload'); // no message text in the ops view
    await t.http().post(`/v1/admin/notifications/${row.id}/retry`).set(bearer(va)).expect(200);
    await t.http().post(`/v1/admin/notifications/${row.id}/retry`).set(bearer(va)).expect(409);
    await outbox.deliver(500);
    expect(
      (await t.prisma.notificationOutbox.findUniqueOrThrow({ where: { id: row.id } })).status,
    ).toBe('SENT');
    const donorTok = await t.login(w.donor);
    await t.http().get('/v1/admin/notifications').set(bearer(donorTok)).expect(401);
  });

  it('two workers delivering at once send each message once (claim lock)', async () => {
    const w = await makeWorld(t.prisma);
    const keys = [uid('c'), uid('c'), uid('c')];
    await t.prisma.$transaction((tx) =>
      outbox.enqueue(
        tx,
        keys.map((key) => ({
          userId: w.donor2,
          key,
          payload: { template: 'slip.rejected', needId: 'x', title: key },
        })),
      ),
    );
    const [a, b] = await Promise.all([outbox.deliver(500), outbox.deliver(500)]);
    expect(a.sent + b.sent).toBeGreaterThanOrEqual(3);
    for (const key of keys)
      expect(fake.messagesTo(line(w.donor2)).filter((m) => m.includes(key))).toHaveLength(1);
  });

  it('a user anonymised after queueing (no LINE id) → DEAD, nothing sent', async () => {
    const w = await makeWorld(t.prisma);
    const key = uid('anon');
    await t.prisma.$transaction((tx) =>
      outbox.enqueue(tx, [
        {
          userId: w.outsider,
          key,
          payload: { template: 'slip.rejected', needId: 'x', title: 'ก' },
        },
      ]),
    );
    await t.prisma.user.update({ where: { id: w.outsider }, data: { lineUserId: null } });
    await outbox.deliver(500);
    expect(
      await t.prisma.notificationOutbox.findUniqueOrThrow({ where: { idempotencyKey: key } }),
    ).toMatchObject({ status: 'DEAD', lastError: 'no LINE user' });
  });

  // This app runs with the live rooms off, as every deployment does until the owner opens them.
  it('a message about a live room queued before the rooms were switched off is not sent', async () => {
    const w = await makeWorld(t.prisma);
    const keys = [uid('live-opened'), uid('live-cancelled')];
    const before = fake.sent.length;
    await t.prisma.$transaction((tx) =>
      outbox.enqueue(tx, [
        {
          userId: w.outsider,
          key: keys[0]!,
          payload: { template: 'live.opened', roomId: 'r', title: '[หัวข้อห้อง]' },
        },
        {
          userId: w.outsider,
          key: keys[1]!,
          payload: {
            template: 'live.cancelled',
            roomId: 'r',
            title: '[หัวข้อห้อง]',
            startsAt: '2026-12-26T12:30:00.000Z',
          },
        },
      ]),
    );
    await outbox.deliver(500);
    for (const idempotencyKey of keys)
      expect(
        await t.prisma.notificationOutbox.findUniqueOrThrow({ where: { idempotencyKey } }),
      ).toMatchObject({ status: 'DEAD', lastError: 'live rooms are off' });
    // other messages may be waiting in the same database: none of what went out is about a room
    expect(JSON.stringify(fake.sent.slice(before))).not.toContain('[หัวข้อห้อง]');
  });
});

describe('one full Need lifecycle → every LINE message (fake notifier)', () => {
  it('submit → endorse → approve → donations → funded → reminders → proof → close', async () => {
    const w = await makeWorld(t.prisma);
    const tok = {
      monk: await t.login(w.monk),
      abbot: await t.login(w.abbot),
      steward: await t.login(w.steward),
      donor: await t.login(w.donor),
      donor2: await t.login(w.donor2),
      va: await t.adminLogin(w.verifierA),
    };
    await flush();
    const before = fake.sent.length;
    const title = `ค่าน้ำประปา ${uid('n')}`;
    const deadline = new Date(t.clock.now().getTime() + 20 * 86_400_000).toISOString();
    const { body: need } = await t
      .http()
      .post('/v1/sangha/needs')
      .set(bearer(tok.monk))
      .send({
        templeId: w.templeId,
        type: 'MATERIAL',
        category: 'UTILITIES',
        title,
        reason: 'ค่าน้ำประปาเดือนนี้',
        targetSatang: 50_000,
        deadline,
      })
      .expect(201);
    await t.http().post(`/v1/sangha/needs/${need.id}/submit`).set(bearer(tok.monk)).expect(200);
    await t
      .http()
      .post(`/v1/sangha/needs/${need.id}/endorsement`)
      .set(bearer(tok.abbot))
      .send({ decision: 'ENDORSE' })
      .expect(200);
    await t
      .http()
      .post(`/v1/admin/needs/${need.id}/decision`)
      .set(bearer(tok.va))
      .send({ decision: 'APPROVE', checklist })
      .expect(200);
    await flush();

    for (const [who, amount] of [
      ['donor', 30_000],
      ['donor2', 20_000],
    ] as const)
      await t
        .http()
        .post(`/v1/needs/${need.id}/slips`)
        .set(bearer(tok[who]))
        .field('amountSatang', String(amount))
        .attach(
          'file',
          await png(),
          `slip_amt-${amount / 100}.00_ref-${uid('R').replace(/-/g, '')}.png`,
        )
        .expect(201);
    expect((await t.prisma.need.findUniqueOrThrow({ where: { id: need.id } })).status).toBe(
      'FUNDED',
    );
    await flush();

    // Proof reminders: 7 days left, 3 days left, then overdue. Running the job twice sends nothing new.
    const job = t.app.get(ProofDeadlineJob);
    const clockStart = t.clock.now();
    for (const d of [23, 4, 3]) {
      t.clock.advanceDays(d);
      await job.run();
      await job.run();
      await flush();
    }

    const receipt = await t
      .http()
      .post('/v1/documents')
      .set(bearer(tok.steward))
      .field('purpose', 'PROOF_RECEIPT')
      .attach('file', await png(), 'r.png')
      .expect(201);
    const photo = await t
      .http()
      .post('/v1/documents')
      .set(bearer(tok.steward))
      .field('purpose', 'PROOF_PHOTO')
      .attach('file', await png(), 'p.png')
      .expect(201);
    await t
      .http()
      .post(`/v1/sangha/needs/${need.id}/proofs`)
      .set(bearer(tok.steward))
      .send({
        receiptDocumentIds: [receipt.body.id],
        photoDocumentIds: [photo.body.id],
        spentSatang: 50_000,
      })
      .expect(201);
    tok.va = await t.adminLogin(w.verifierA); // the 8-hour Verifier session ended while the clock moved 30 days
    await t
      .http()
      .post(`/v1/admin/needs/${need.id}/close`)
      .set(bearer(tok.va))
      .send({ decision: 'REQUEST_CHANGES', note: 'ใบเสร็จไม่ชัด' })
      .expect(200);
    await t
      .http()
      .post(`/v1/admin/needs/${need.id}/close`)
      .set(bearer(tok.va))
      .send({ decision: 'APPROVE' })
      .expect(200);
    await flush();

    const sent = fake.sent.slice(before).filter((s) => s.kind === 'push' && s.text.includes(title));
    const by = (id: string) =>
      sent.filter((s) => s.to === line(id)).map((s) => (s.kind === 'push' ? s.text : ''));
    const has = (id: string, ...parts: string[]) =>
      expect(by(id).some((m) => parts.every((p) => m.includes(p)))).toBe(true);

    has(w.abbot, 'รอการรับรอง', '/temple/endorse');
    has(w.monk, 'ผ่านการตรวจสอบและเผยแพร่แล้ว');
    has(w.donor, 'อนุโมทนาบุญ', '300 บาท');
    has(w.donor2, 'อนุโมทนาบุญ', '200 บาท');
    for (const s of [w.monk, w.steward]) {
      has(s, 'ได้รับยอดร่วมบุญครบแล้ว', 'รูปการส่งมอบ', `/temple/proof/${need.id}`);
      has(s, 'อีก 7 วัน');
      has(s, 'อีก 3 วัน');
      has(s, 'เลยกำหนดส่งหลักฐาน');
      has(s, 'หลักฐานของ', 'ใบเสร็จไม่ชัด');
      has(s, 'ปิดเรียบร้อยแล้ว');
    }
    for (const d of [w.donor, w.donor2]) {
      has(d, 'ได้รับยอดร่วมบุญครบแล้ว', 'อนุโมทนาบุญ');
      has(d, 'รายงานผล', `/needs/${need.id}`);
    }
    // Each reminder exactly once per person, even though the job ran twice.
    expect(by(w.steward).filter((m) => m.includes('อีก 7 วัน'))).toHaveLength(1);
    // Nobody in the sangha is told about money for themselves; the abbot is not spammed with donor messages.
    expect(by(w.abbot).some((m) => m.includes('อนุโมทนาบุญ'))).toBe(false);
    expect(sent.filter((s) => s.to === line(w.verifierA))).toHaveLength(0);
    // Total: abbot 1, monk 1+1+3+1+1=7, steward 6, donors 3 each.
    expect(sent).toHaveLength(1 + 7 + 6 + 3 + 3);
    t.clock.set(clockStart);
  });

  it('identity approval (abbot + Verifier over HTTP) sends a message and links the sangha rich menu', async () => {
    const w = await makeWorld(t.prisma);
    const newcomer = uid('newmonk');
    await t.prisma.user.create({
      data: { id: newcomer, displayName: newcomer, lineUserId: line(newcomer) },
    });
    const tok = await t.login(newcomer);
    const abbotTok = await t.login(w.abbot);
    const admin = await t.adminLogin(w.verifierA);
    const doc = (purpose: 'ORDINATION_CERT' | 'SELFIE_WITH_CERT') => {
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
          ownerId: newcomer,
        },
      });
    };
    const { body: inv } = await t
      .http()
      .post(`/v1/temples/${w.templeId}/invites`)
      .set(bearer(abbotTok))
      .send({ position: 'MONK' })
      .expect(201);
    const { body: member } = await t
      .http()
      .post('/v1/onboarding/join')
      .set(bearer(tok))
      .send({ inviteCode: inv.code, position: 'MONK' })
      .expect(201);
    const { body: idv } = await t
      .http()
      .post('/v1/onboarding/identity')
      .set(bearer(tok))
      .send({
        templeId: w.templeId,
        chaya: 'ปัญญาวโร',
        formerName: 'สมชาย',
        pansa: 1,
        position: 'MONK',
        ordinationDocumentId: (await doc('ORDINATION_CERT')).id,
        selfieDocumentId: (await doc('SELFIE_WITH_CERT')).id,
        consent: true,
      })
      .expect(201);
    await t
      .http()
      .post(`/v1/temples/${w.templeId}/members/${member.id}/decision`)
      .set(bearer(abbotTok))
      .send({ approve: true })
      .expect(200);
    await flush();
    const before = fake.sent.length;
    const all = {
      chayaMatches: true,
      faceMatches: true,
      templeVerified: true,
      abbotEndorsed: true,
      phoneConfirmed: true,
      notDuplicate: true,
    };
    await t
      .http()
      .post(`/v1/admin/identities/${idv.id}/decision`)
      .set(bearer(admin))
      .send({ decision: 'APPROVE', checklist: all })
      .expect(200);
    await flush();
    const mine = fake.sent.slice(before).filter((s) => s.to === line(newcomer));
    expect(mine.map((s) => s.kind).sort()).toEqual(['push', 'richmenu']);
    expect(mine.find((s) => s.kind === 'push')).toMatchObject({
      text: expect.stringContaining('ยืนยันตัวตนกับ'),
    });
  });
});
