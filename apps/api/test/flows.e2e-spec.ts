import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { createTestApp, type TestApp } from './app';
import { makeWorld, uid } from './factory';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.app.close());

const bearer = (tok: string) => ({ Authorization: `Bearer ${tok}` });
const checklist = {
  templeRegistered: true,
  creatorAuthorized: true,
  abbotEndorsed: true,
  amountMatchesEvidence: true,
  noPublicHealthData: true,
  receiverIsInstitution: true,
};
/** A real PNG, unique across runs (slip hashes are unique in the DB, which persists between test runs). */
const png = () => {
  const [r, g, b] = randomBytes(3);
  return sharp({
    create: {
      width: 8 + (randomBytes(1).readUInt8(0) % 32),
      height: 8,
      channels: 3,
      background: { r, g, b },
    },
  })
    .png()
    .toBuffer();
};
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

async function upload(
  status: number,
  tok: string,
  purpose: string,
  file?: Buffer,
  filename = 'file.png',
) {
  return t
    .http()
    .post('/v1/documents')
    .set(bearer(tok))
    .field('purpose', purpose)
    .attach('file', file ?? (await png()), filename)
    .expect(status);
}

describe('temple flow → donor flow → proof → close (end to end over HTTP)', () => {
  let w: Awaited<ReturnType<typeof makeWorld>>;
  let tok: Record<'monk' | 'abbot' | 'steward' | 'donor' | 'donor2' | 'va' | 'vb', string>;
  let needId: string;
  let medicalDocId: string;

  beforeAll(async () => {
    w = await makeWorld(t.prisma, { eDonation: true });
    tok = {
      monk: await t.login(w.monk),
      abbot: await t.login(w.abbot),
      steward: await t.login(w.steward),
      donor: await t.login(w.donor),
      donor2: await t.login(w.donor2),
      va: await t.adminLogin(w.verifierA),
      vb: await t.adminLogin(w.verifierB),
    };
  });

  it('uploads: sniffed by content, routed to the bucket by purpose (health → private)', async () => {
    const fakePng = Buffer.from('<?php echo 1; ?>');
    await upload(400, tok.monk, 'NEED_PHOTO', fakePng, 'evil.png');
    await upload(400, tok.monk, 'SLIP');
    const med = await upload(201, tok.monk, 'MEDICAL_DOC');
    expect(med.body).toMatchObject({ bucket: 'PRIVATE', url: null });
    medicalDocId = med.body.id;
    const photo = await upload(201, tok.monk, 'NEED_PHOTO');
    expect(photo.body.bucket).toBe('PUBLIC');
  });

  it('monk creates + submits; donor cannot create; abbot endorses; not public until a Verifier approves (C1)', async () => {
    const body = {
      templeId: w.templeId,
      type: 'FINANCIAL',
      category: 'MEDICAL',
      title: 'ค่ารักษาพระอาพาธ',
      reason: 'ค่าผ่าตัดต้อกระจก',
      targetSatang: 50_000,
      deadline: inDays(20),
      medicalDocumentIds: [medicalDocId],
    };
    await t.http().post('/v1/sangha/needs').set(bearer(tok.donor)).send(body).expect(403);
    await t.http().post('/v1/sangha/needs').set(bearer(tok.abbot)).send(body).expect(403);
    await t
      .http()
      .post('/v1/sangha/needs')
      .set(bearer(tok.monk))
      .send({ ...body, deadline: inDays(-1) })
      .expect(400);
    const { body: need } = await t
      .http()
      .post('/v1/sangha/needs')
      .set(bearer(tok.monk))
      .send(body)
      .expect(201);
    needId = need.id;
    expect(need.status).toBe('DRAFT');
    // Frontend never sets status (SM): unknown fields are stripped, status is not part of the schema
    await t
      .http()
      .patch(`/v1/sangha/needs/${needId}`)
      .set(bearer(tok.monk))
      .send({ status: 'OPEN', title: 'ค่ารักษาพระอาพาธ (ต้อกระจก)' })
      .expect(200);
    expect((await t.prisma.need.findUniqueOrThrow({ where: { id: needId } })).status).toBe('DRAFT');

    await t
      .http()
      .post(`/v1/sangha/needs/${needId}/endorsement`)
      .set(bearer(tok.abbot))
      .send({ decision: 'ENDORSE' })
      .expect(409);
    await t.http().post(`/v1/sangha/needs/${needId}/submit`).set(bearer(tok.monk)).expect(200);
    const q = await t
      .http()
      .get(`/v1/sangha/temples/${w.templeId}/endorsements`)
      .set(bearer(tok.abbot))
      .expect(200);
    expect(q.body.map((n: { id: string }) => n.id)).toContain(needId);
    await t
      .http()
      .post(`/v1/sangha/needs/${needId}/endorsement`)
      .set(bearer(tok.steward))
      .send({ decision: 'ENDORSE' })
      .expect(403);
    await t
      .http()
      .post(`/v1/sangha/needs/${needId}/endorsement`)
      .set(bearer(tok.abbot))
      .send({ decision: 'ENDORSE' })
      .expect(200);

    await t.http().get(`/v1/needs/${needId}`).expect(404);
    const queue = await t.http().get('/v1/admin/needs').set(bearer(tok.va)).expect(200);
    expect(queue.body.map((n: { id: string }) => n.id)).toContain(needId);
    await t
      .http()
      .post(`/v1/admin/needs/${needId}/decision`)
      .set(bearer(tok.va))
      .send({ decision: 'APPROVE', checklist: { ...checklist, noPublicHealthData: false } })
      .expect(400);
    const r = await t
      .http()
      .post(`/v1/admin/needs/${needId}/decision`)
      .set(bearer(tok.va))
      .send({ decision: 'APPROVE', checklist })
      .expect(200);
    expect(r.body.status).toBe('OPEN');
    expect(r.body.receiverId).toBe(w.receiverId);
  });

  it('public: list + detail show the Need, never health documents (C6); tax badge from receiver (C7)', async () => {
    const list = await t
      .http()
      .get('/v1/needs')
      .query({ category: 'MEDICAL', pageSize: 50 })
      .expect(200);
    const card = list.body.items.find((c: { id: string }) => c.id === needId);
    expect(card).toMatchObject({ taxDeductible: true, raisedSatang: 0, templeVerified: true });
    const d = await t.http().get(`/v1/needs/${needId}`).expect(200);
    expect(JSON.stringify(d.body)).not.toContain(medicalDocId);
    expect(d.body.receiver).toMatchObject({ type: 'TEMPLE', taxDeductible: true });
    await t.http().get(`/v1/temples/${w.templeId}`).expect(200);
    const s = await t.http().get('/v1/stats/transparency').expect(200);
    expect(s.body.platformHeldSatang).toBe(0);
  });

  it('give: QR is the temple account (C2/C5); amount above remaining refused', async () => {
    await t.http().post(`/v1/needs/${needId}/give`).send({ amountSatang: 60_000 }).expect(422);
    const g = await t
      .http()
      .post(`/v1/needs/${needId}/give`)
      .send({ amountSatang: 30_000 })
      .expect(200);
    expect(g.body.receiver).toMatchObject({ type: 'TEMPLE', accountNumber: '1234567890' });
    expect(g.body.qrPayload).toContain('0994000123456');
  });

  it('slips: auto-confirm, duplicate image refused, mismatch goes to review, FUNDED stops donations', async () => {
    const slip1 = await png();
    await t
      .http()
      .post(`/v1/needs/${needId}/slips`)
      .field('amountSatang', '30000')
      .attach('file', slip1, 'x.png')
      .expect(401);
    const ref = uid('REF').replace(/-/g, '');
    const a = await t
      .http()
      .post(`/v1/needs/${needId}/slips`)
      .set(bearer(tok.donor))
      .field('amountSatang', '30000')
      .attach('file', slip1, `slip_amt-300.00_ref-${ref}.png`)
      .expect(201);
    expect(a.body.status).toBe('CONFIRMED');
    await t
      .http()
      .post(`/v1/needs/${needId}/slips`)
      .set(bearer(tok.donor))
      .field('amountSatang', '30000')
      .attach('file', slip1, `slip_amt-300.00_ref-${ref}.png`)
      .expect(409);
    // same transaction reference on a different image → duplicate ref → review
    const b = await t
      .http()
      .post(`/v1/needs/${needId}/slips`)
      .set(bearer(tok.donor))
      .field('amountSatang', '30000')
      .attach('file', await png(), `slip_amt-300.00_ref-${ref}.png`)
      .expect(201);
    expect(b.body.status).toBe('NEEDS_REVIEW');
    expect(b.body.issues).toContain('DUPLICATE_REF');
    // wrong receiver
    const c = await t
      .http()
      .post(`/v1/needs/${needId}/slips`)
      .set(bearer(tok.donor2))
      .field('amountSatang', '20000')
      .attach('file', await png(), 'slip_amt-200.00_acc-5555555555.png')
      .expect(201);
    expect(c.body.issues).toContain('WRONG_RECEIVER');
    await t
      .http()
      .post(`/v1/admin/slips/${c.body.id}/resolve`)
      .set(bearer(tok.va))
      .send({ action: 'REJECT', note: 'บัญชีปลายทางไม่ใช่ของวัด' })
      .expect(200);
    // amount mismatch → verifier records the slip amount
    const d = await t
      .http()
      .post(`/v1/needs/${needId}/slips`)
      .set(bearer(tok.donor2))
      .field('amountSatang', '30000')
      .attach('file', await png(), 'slip_amt-200.00.png')
      .expect(201);
    expect(d.body.issues).toContain('AMOUNT_MISMATCH');
    const tabs = await t
      .http()
      .get('/v1/admin/slips')
      .query({ tab: 'mismatch' })
      .set(bearer(tok.va))
      .expect(200);
    expect(tabs.body.map((s: { id: string }) => s.id)).toContain(d.body.id);
    const res = await t
      .http()
      .post(`/v1/admin/slips/${d.body.id}/resolve`)
      .set(bearer(tok.va))
      .send({ action: 'RECORD_SLIP_AMOUNT', note: 'ยอดตามสลิป' })
      .expect(200);
    expect(res.body).toEqual({ status: 'CONFIRMED', amountSatang: 20_000 });
    await t
      .http()
      .post(`/v1/admin/slips/${d.body.id}/resolve`)
      .set(bearer(tok.va))
      .send({ action: 'REJECT', note: 'x' })
      .expect(409);
    const need = await t.prisma.need.findUniqueOrThrow({ where: { id: needId } });
    expect(need.status).toBe('FUNDED');
    await t.http().post(`/v1/needs/${needId}/give`).send({ amountSatang: 100 }).expect(409);
    const mine = await t.http().get('/v1/me/giving').set(bearer(tok.donor2)).expect(200);
    expect(mine.body.items.length).toBe(2);
  });

  it('proof: only the steward; MATERIAL rules via state machine; Verifier closes; nothing closes without proof', async () => {
    await t
      .http()
      .post(`/v1/admin/needs/${needId}/close`)
      .set(bearer(tok.va))
      .send({ decision: 'APPROVE' })
      .expect(409);
    const receipt = await upload(201, tok.steward, 'PROOF_RECEIPT');
    await t
      .http()
      .post(`/v1/sangha/needs/${needId}/proofs`)
      .set(bearer(tok.monk))
      .send({ receiptDocumentIds: [receipt.body.id], spentSatang: 50_000 })
      .expect(403);
    const notMine = await upload(201, tok.monk, 'PROOF_RECEIPT');
    await t
      .http()
      .post(`/v1/sangha/needs/${needId}/proofs`)
      .set(bearer(tok.steward))
      .send({ receiptDocumentIds: [notMine.body.id], spentSatang: 50_000 })
      .expect(400);
    const p = await t
      .http()
      .post(`/v1/sangha/needs/${needId}/proofs`)
      .set(bearer(tok.steward))
      .send({
        receiptDocumentIds: [receipt.body.id],
        spentSatang: 50_000,
        messageToDonors: 'อนุโมทนาบุญ',
      })
      .expect(201);
    expect(p.body).toMatchObject({ status: 'FULFILLED', complete: true });
    await t
      .http()
      .post(`/v1/admin/needs/${needId}/close`)
      .set(bearer(tok.va))
      .send({ decision: 'APPROVE' })
      .expect(200);
    const d = await t.http().get(`/v1/needs/${needId}`).expect(200);
    expect(d.body.status).toBe('CLOSED');
    expect(d.body.proofs.length).toBe(1);
  });

  it('Verifier views a private health document: signed URL + audit row; users cannot', async () => {
    await t
      .http()
      .get(`/v1/admin/documents/${medicalDocId}/url`)
      .set(bearer(tok.donor))
      .expect(401);
    const r = await t
      .http()
      .get(`/v1/admin/documents/${medicalDocId}/url`)
      .set(bearer(tok.va))
      .expect(200);
    expect(r.body.expiresIn).toBeGreaterThan(0);
    expect(
      await t.prisma.auditLog.count({ where: { action: 'document.view', entityId: medicalDocId } }),
    ).toBe(1);
  });

  it('audit log is read-only, filterable and exports CSV', async () => {
    const r = await t
      .http()
      .get('/v1/admin/audit')
      .query({ q: needId })
      .set(bearer(tok.va))
      .expect(200);
    const actions = r.body.items.map((i: { action: string }) => i.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'need.create',
        'need.endorse',
        'need.approve',
        'need.fund',
        'need.fulfill',
        'need.close',
      ]),
    );
    const csv = await t
      .http()
      .get('/v1/admin/audit.csv')
      .query({ entity: 'NEED' })
      .set(bearer(tok.va))
      .expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text.split('\r\n')[0]).toContain('createdAt');
  });
});

describe('receiving account change needs 2 different Verifiers (2P)', () => {
  it('first approval records only; same verifier cannot approve twice; second switches the account', async () => {
    const w = await makeWorld(t.prisma);
    const steward = await t.login(w.steward);
    const va = await t.adminLogin(w.verifierA);
    const vb = await t.adminLogin(w.verifierB);
    const pb = await upload(201, steward, 'PASSBOOK');
    const body = {
      receiverType: 'TEMPLE',
      account: { accountName: 'วัดทดสอบ (บัญชีใหม่)', bankCode: 'SCB', accountNumber: '9876543210' },
      passbookDocumentId: pb.body.id,
      reason: 'ย้ายธนาคาร',
    };
    await t
      .http()
      .post(`/v1/sangha/temples/${w.templeId}/receiver-change`)
      .set(bearer(await t.login(w.monk)))
      .send(body)
      .expect(403);
    await t
      .http()
      .post(`/v1/sangha/temples/${w.templeId}/receiver-change`)
      .set(bearer(steward))
      .send({ ...body, account: { ...body.account, accountName: 'นายสมชาย ใจดี' } })
      .expect(400);
    const { body: req } = await t
      .http()
      .post(`/v1/sangha/temples/${w.templeId}/receiver-change`)
      .set(bearer(steward))
      .send(body)
      .expect(201);
    const r1 = await t
      .http()
      .post(`/v1/admin/receiver-changes/${req.id}/decision`)
      .set(bearer(va))
      .send({ approve: true })
      .expect(200);
    expect(r1.body).toEqual({ status: 'PENDING', approvals: 1 });
    expect(
      (await t.prisma.temple.findUniqueOrThrow({ where: { id: w.templeId } })).receiverId,
    ).toBe(w.receiverId);
    await t
      .http()
      .post(`/v1/admin/receiver-changes/${req.id}/decision`)
      .set(bearer(va))
      .send({ approve: true })
      .expect(409);
    const r2 = await t
      .http()
      .post(`/v1/admin/receiver-changes/${req.id}/decision`)
      .set(bearer(vb))
      .send({ approve: true })
      .expect(200);
    expect(r2.body).toEqual({ status: 'APPROVED', approvals: 2 });
    expect(
      (await t.prisma.temple.findUniqueOrThrow({ where: { id: w.templeId } })).receiverId,
    ).toBe(req.proposedReceiverId);
  });
});

describe('temple blocked by overdue proof; suspended temple; reports', () => {
  it('overdue FUNDED Need blocks new Needs (403 TEMPLE_BLOCKED)', async () => {
    const w = await makeWorld(t.prisma);
    const n = await t.prisma.need.create({
      data: {
        templeId: w.templeId,
        createdById: w.monk,
        type: 'FINANCIAL',
        category: 'UTILITIES',
        title: 'x',
        reason: 'x',
        targetSatang: 100,
        deadline: new Date(Date.now() + 1e9),
        status: 'FUNDED',
        fundedAt: new Date(Date.now() - 40 * 86_400_000),
      },
    });
    await t.prisma.donation.create({
      data: {
        needId: n.id,
        donorId: w.donor,
        receiverId: w.receiverId,
        amountSatang: 100,
        confirmedBy: 'SYSTEM',
      },
    });
    const r = await t
      .http()
      .post('/v1/sangha/needs')
      .set(bearer(await t.login(w.monk)))
      .send({
        templeId: w.templeId,
        type: 'FINANCIAL',
        category: 'OTHER',
        title: 'ใหม่',
        reason: 'ใหม่',
        targetSatang: 1000,
        deadline: inDays(10),
      })
      .expect(403);
    expect(r.body.code).toBe('TEMPLE_BLOCKED');
    const od = await t
      .http()
      .get('/v1/admin/overdue')
      .set(bearer(await t.adminLogin(w.verifierA)))
      .expect(200);
    expect(od.body.overdue.map((x: { id: string }) => x.id)).toContain(n.id);
    expect(od.body.soon.map((x: { id: string }) => x.id)).not.toContain(n.id);
  });

  it('report of exposed health data pauses the Need immediately; anonymous reports allowed', async () => {
    const w = await makeWorld(t.prisma);
    const n = await t.prisma.need.create({
      data: {
        templeId: w.templeId,
        createdById: w.monk,
        type: 'FINANCIAL',
        category: 'MEDICAL',
        title: 'x',
        reason: 'x',
        targetSatang: 1000,
        deadline: new Date(Date.now() + 1e9),
        status: 'OPEN',
        verifiedAt: new Date(),
        receiverId: w.receiverId,
      },
    });
    await t
      .http()
      .post('/v1/reports')
      .send({ targetType: 'NEED', targetId: n.id, reason: 'HEALTH_DATA_EXPOSED' })
      .expect(201);
    expect(
      (await t.prisma.need.findUniqueOrThrow({ where: { id: n.id } })).pausedAt,
    ).not.toBeNull();
    await t.http().post(`/v1/needs/${n.id}/give`).send({ amountSatang: 100 }).expect(409);
  });

  it('suspending a temple stops giving and hides its Needs from the list', async () => {
    const w = await makeWorld(t.prisma);
    const n = await t.prisma.need.create({
      data: {
        templeId: w.templeId,
        createdById: w.monk,
        type: 'FINANCIAL',
        category: 'OTHER',
        title: 'x',
        reason: 'x',
        targetSatang: 1000,
        deadline: new Date(Date.now() + 1e9),
        status: 'OPEN',
        verifiedAt: new Date(),
        receiverId: w.receiverId,
      },
    });
    const va = await t.adminLogin(w.verifierA);
    await t
      .http()
      .post(`/v1/admin/temples/${w.templeId}/suspension`)
      .set(bearer(va))
      .send({ suspended: true, reason: 'ตรวจสอบเพิ่มเติม' })
      .expect(200);
    await t.http().post(`/v1/needs/${n.id}/give`).send({ amountSatang: 100 }).expect(409);
    const list = await t.http().get('/v1/needs').query({ templeId: w.templeId }).expect(200);
    expect(list.body.total).toBe(0);
  });
});

it('OpenAPI document is served at /docs', async () => {
  const r = await t.http().get('/docs-json').expect(200);
  expect(Object.keys(r.body.paths)).toEqual(
    expect.arrayContaining(['/v1/needs', '/v1/admin/needs/{id}/decision', '/v1/needs/{id}/slips']),
  );
});

it('donor follows and unfollows a temple', async () => {
  const w = await makeWorld(t.prisma);
  const tok = await t.login(w.donor);
  await t.http().post(`/v1/me/follows/${w.templeId}`).set(bearer(tok)).expect(204);
  await t.http().post(`/v1/me/follows/${w.templeId}`).set(bearer(tok)).expect(204);
  expect((await t.http().get('/v1/me/follows').set(bearer(tok)).expect(200)).body).toEqual([
    w.templeId,
  ]);
  await t.http().delete(`/v1/me/follows/${w.templeId}`).set(bearer(tok)).expect(204);
  expect((await t.http().get('/v1/me/follows').set(bearer(tok)).expect(200)).body).toEqual([]);
});

it('optional query params may be omitted (regression: /v1/temples without ?q)', async () => {
  await t.http().get('/v1/temples').expect(200);
  await t.http().get('/v1/needs').expect(200);
  await t
    .http()
    .get('/v1/temples')
    .query({ q: 'x'.repeat(81) })
    .expect(400);
});

it('temple profile is members-only and shows only the last 4 digits of the account', async () => {
  const w = await makeWorld(t.prisma);
  const other = await makeWorld(t.prisma);
  const steward = await t.login(w.steward);
  const res = await t
    .http()
    .get(`/v1/temples/${w.templeId}/profile`)
    .set(bearer(steward))
    .expect(200);
  expect(res.body.myPosition).toBe('STEWARD');
  expect(res.body.receiver.accountNumberLast4).toHaveLength(4);
  expect(JSON.stringify(res.body)).not.toMatch(/"accountNumber"/);
  await t
    .http()
    .get(`/v1/temples/${w.templeId}/profile`)
    .set(bearer(await t.login(w.donor)))
    .expect(403);
  await t
    .http()
    .get(`/v1/temples/${w.templeId}/profile`)
    .set(bearer(await t.login(other.steward)))
    .expect(403);
});
