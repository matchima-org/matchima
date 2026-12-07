import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { createTestApp, type TestApp } from './app';
import { makeWorld, uid } from './factory';

/** Phase 9 DoD: duplicate slip, over-target, wrong receiver, review queue; plus C5/C7 on the give path. */
let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.app.close());

const bearer = (tok: string) => ({ Authorization: `Bearer ${tok}` });
const png = () =>
  sharp({
    create: {
      width: 8 + (randomBytes(1).readUInt8(0) % 60),
      height: 8 + (randomBytes(1).readUInt8(0) % 60),
      channels: 3,
      background: { r: randomBytes(1)[0]!, g: randomBytes(1)[0]!, b: randomBytes(1)[0]! },
    },
  })
    .png()
    .toBuffer();
const ref = () => uid('R').replace(/-/g, '');

type World = Awaited<ReturnType<typeof makeWorld>>;
async function openNeed(w: World, targetSatang = 50_000, over: Record<string, unknown> = {}) {
  return t.prisma.need.create({
    data: {
      id: uid('need'),
      templeId: w.templeId,
      createdById: w.monk,
      type: 'FINANCIAL',
      category: 'UTILITIES',
      title: `ค่าไฟ ${uid('t')}`,
      reason: 'r',
      targetSatang,
      deadline: new Date(t.clock.now().getTime() + 10 * 86_400_000),
      status: 'OPEN',
      submittedAt: t.clock.now(),
      verifiedAt: new Date(t.clock.now().getTime() - 60_000),
      receiverId: w.receiverId,
      ...over,
    },
  });
}
async function slip(
  tok: string,
  needId: string,
  claimed: number,
  name: string,
  status?: number,
  file?: Buffer,
) {
  const req = t
    .http()
    .post(`/v1/needs/${needId}/slips`)
    .set(bearer(tok))
    .field('amountSatang', String(claimed))
    .attach('file', file ?? (await png()), name);
  return status ? req.expect(status) : req;
}
const raised = async (needId: string) =>
  (await t.prisma.donation.aggregate({ where: { needId }, _sum: { amountSatang: true } }))._sum
    .amountSatang ?? 0;

describe('slips & money confirmation', () => {
  let w: World;
  let tok: Record<'donor' | 'donor2' | 'va', string>;
  beforeAll(async () => {
    w = await makeWorld(t.prisma);
    tok = {
      donor: await t.login(w.donor),
      donor2: await t.login(w.donor2),
      va: await t.adminLogin(w.verifierA),
    };
  });

  it('duplicate image is refused and stores nothing; reused transaction reference goes to review', async () => {
    const n = await openNeed(w);
    const img = await png();
    const r = ref();
    const a = await slip(tok.donor, n.id, 10_000, `slip_amt-100.00_ref-${r}.png`, 201, img);
    expect(a.body.status).toBe('CONFIRMED');
    const before = await t.prisma.slip.count({ where: { needId: n.id } });
    // same bytes, from another donor and another file name
    const dup = await slip(tok.donor2, n.id, 10_000, 'other.png', 409, img);
    expect(dup.body.code).toBe('DUPLICATE_SLIP');
    expect(await t.prisma.slip.count({ where: { needId: n.id } })).toBe(before);
    const b = await slip(tok.donor2, n.id, 10_000, `slip_amt-100.00_ref-${r}.png`, 201);
    expect(b.body).toMatchObject({ status: 'NEEDS_REVIEW', issues: ['DUPLICATE_REF'] });
    expect(await raised(n.id)).toBe(10_000);
  });

  it('over target at upload → review, nothing counted; Verifier records the real amount (money already at the temple)', async () => {
    const n = await openNeed(w, 50_000);
    const s = await slip(tok.donor, n.id, 60_000, `slip_amt-600.00_ref-${ref()}.png`, 201);
    expect(s.body).toMatchObject({ status: 'NEEDS_REVIEW', issues: ['OVER_TARGET'] });
    expect(await raised(n.id)).toBe(0);
    expect((await t.prisma.need.findUniqueOrThrow({ where: { id: n.id } })).status).toBe('OPEN');
    const r = await t
      .http()
      .post(`/v1/admin/slips/${s.body.id}/resolve`)
      .set(bearer(tok.va))
      .send({ action: 'RECORD_SLIP_AMOUNT', note: 'โอนเกินเป้า ยอดเข้าวัดแล้ว' })
      .expect(200);
    expect(r.body).toEqual({ status: 'CONFIRMED', amountSatang: 60_000 });
    expect((await t.prisma.need.findUniqueOrThrow({ where: { id: n.id } })).status).toBe('FUNDED');
    expect((await t.http().get(`/v1/needs/${n.id}`).expect(200)).body.raisedSatang).toBe(60_000);
    // Donations stop at target: no QR, and a late slip goes to review instead of counting.
    await t.http().post(`/v1/needs/${n.id}/give`).send({ amountSatang: 100 }).expect(409);
    const late = await slip(tok.donor2, n.id, 5_000, `slip_amt-50.00_ref-${ref()}.png`, 201);
    expect(late.body).toMatchObject({ status: 'NEEDS_REVIEW', issues: ['OVER_TARGET'] });
  });

  it('give intent refuses an amount above what is left', async () => {
    const n = await openNeed(w, 50_000);
    const r = await t
      .http()
      .post(`/v1/needs/${n.id}/give`)
      .send({ amountSatang: 50_001 })
      .expect(422);
    expect(r.body.code).toBe('OVER_TARGET');
    await t.http().post(`/v1/needs/${n.id}/give`).send({ amountSatang: 50_000 }).expect(200);
  });

  it('two slips at the same moment cannot both fill the last part of the target', async () => {
    const n = await openNeed(w, 50_000);
    const [a, b] = await Promise.all([
      slip(tok.donor, n.id, 30_000, `slip_amt-300.00_ref-${ref()}.png`),
      slip(tok.donor2, n.id, 30_000, `slip_amt-300.00_ref-${ref()}.png`),
    ]);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect([a.body.status, b.body.status].sort()).toEqual(['CONFIRMED', 'NEEDS_REVIEW']);
    expect([...a.body.issues, ...b.body.issues]).toEqual(['OVER_TARGET']);
    expect(await raised(n.id)).toBe(30_000);
  });

  it('wrong receiver → review; can only be rejected, never counted (C2/C5); donor is told on LINE', async () => {
    const n = await openNeed(w);
    const s = await slip(tok.donor, n.id, 20_000, 'slip_amt-200.00_acc-5555555555.png', 201);
    expect(s.body).toMatchObject({ status: 'NEEDS_REVIEW', issues: ['WRONG_RECEIVER'] });
    for (const action of ['RECORD_SLIP_AMOUNT', 'RECORD_CLAIMED_AMOUNT']) {
      const r = await t
        .http()
        .post(`/v1/admin/slips/${s.body.id}/resolve`)
        .set(bearer(tok.va))
        .send({ action, note: 'ลองบันทึก' })
        .expect(409);
      expect(r.body.message).toContain('นับยอดไม่ได้');
    }
    await t
      .http()
      .post(`/v1/admin/slips/${s.body.id}/resolve`)
      .set(bearer(tok.va))
      .send({ action: 'REJECT', note: 'บัญชีปลายทางไม่ใช่ของวัด' })
      .expect(200);
    expect((await t.prisma.slip.findUniqueOrThrow({ where: { id: s.body.id } })).status).toBe(
      'REJECTED',
    );
    expect(await raised(n.id)).toBe(0);
    expect(
      await t.prisma.notificationOutbox.count({
        where: { idempotencyKey: `slip-rejected:${s.body.id}` },
      }),
    ).toBe(1);
    // decided once only
    await t
      .http()
      .post(`/v1/admin/slips/${s.body.id}/resolve`)
      .set(bearer(tok.va))
      .send({ action: 'REJECT', note: 'x' })
      .expect(409);
  });

  it('review queue: tabs and counts; Verifier-only; image via short-lived signed URL with an audit row', async () => {
    const n = await openNeed(w, 500_000);
    const unreadable = await slip(tok.donor, n.id, 10_000, 'blurry.png', 201);
    const mismatch = await slip(tok.donor, n.id, 10_000, `slip_amt-90.00_ref-${ref()}.png`, 201);
    const auto = await slip(tok.donor, n.id, 10_000, `slip_amt-100.00_ref-${ref()}.png`, 201);
    expect(unreadable.body.issues).toEqual(['UNREADABLE']);
    expect(mismatch.body.issues).toEqual(['AMOUNT_MISMATCH']);
    expect(auto.body.status).toBe('CONFIRMED');
    const ids = async (tab: string) =>
      (
        await t.http().get('/v1/admin/slips').query({ tab }).set(bearer(tok.va)).expect(200)
      ).body.map((s: { id: string }) => s.id);
    expect(await ids('unreadable')).toContain(unreadable.body.id);
    expect(await ids('mismatch')).toContain(mismatch.body.id);
    expect(await ids('mismatch')).not.toContain(unreadable.body.id);
    expect(await ids('auto')).toContain(auto.body.id);
    const counts = await t.http().get('/v1/admin/slips/counts').set(bearer(tok.va)).expect(200);
    expect(counts.body.unreadable).toBeGreaterThanOrEqual(1);
    await t.http().get('/v1/admin/slips').set(bearer(tok.donor)).expect(401);
    const img = await t
      .http()
      .get(`/v1/admin/slips/${mismatch.body.id}/image`)
      .set(bearer(tok.va))
      .expect(200);
    expect(img.body.expiresIn).toBeLessThanOrEqual(900);
    const slipDoc = (await t.prisma.slip.findUniqueOrThrow({ where: { id: mismatch.body.id } }))
      .documentId;
    expect(
      await t.prisma.auditLog.count({ where: { action: 'document.view', entityId: slipDoc } }),
    ).toBe(1);
    // unreadable: recorded at the donor's claimed amount after the Verifier reads the image
    await t
      .http()
      .post(`/v1/admin/slips/${unreadable.body.id}/resolve`)
      .set(bearer(tok.va))
      .send({ action: 'RECORD_CLAIMED_AMOUNT', note: 'อ่านจากรูปแล้ว ยอดตรง' })
      .expect(200);
    // note is mandatory
    await t
      .http()
      .post(`/v1/admin/slips/${mismatch.body.id}/resolve`)
      .set(bearer(tok.va))
      .send({ action: 'RECORD_SLIP_AMOUNT' })
      .expect(400);
    expect(await raised(n.id)).toBe(20_000);
  });

  it('slips are refused once a Need is closed; still accepted for review after it expires', async () => {
    const expired = await openNeed(w, 50_000, { status: 'EXPIRED', expiredAt: t.clock.now() });
    const e = await slip(tok.donor, expired.id, 10_000, `slip_amt-100.00_ref-${ref()}.png`, 201);
    expect(e.body).toMatchObject({ status: 'NEEDS_REVIEW', issues: ['OVER_TARGET'] });
    const closed = await openNeed(w, 50_000, { status: 'CLOSED', closedAt: t.clock.now() });
    const c = await slip(tok.donor, closed.id, 10_000, `slip_amt-100.00_ref-${ref()}.png`, 409);
    expect(c.body.code).toBe('DONATIONS_CLOSED');
  });
});

describe('receiver, C5 and C7 on the give path', () => {
  it('non-enrolled temple account: no tax label anywhere; QR is the temple account', async () => {
    const w = await makeWorld(t.prisma, { eDonation: false });
    const n = await openNeed(w);
    const d = await t.http().get(`/v1/needs/${n.id}`).expect(200);
    expect(d.body.taxDeductible).toBe(false);
    expect(d.body.receiver.taxDeductible).toBe(false);
    const g = await t
      .http()
      .post(`/v1/needs/${n.id}/give`)
      .send({ amountSatang: 1_000 })
      .expect(200);
    expect(g.body).toMatchObject({
      taxDeductible: false,
      receiver: { type: 'TEMPLE', accountName: 'วัดทดสอบ' },
    });
    const list = await t
      .http()
      .get('/v1/needs')
      .query({ taxDeductible: 'true', pageSize: 50, q: n.title })
      .expect(200);
    expect(list.body.items.map((i: { id: string }) => i.id)).not.toContain(n.id);
  });

  it('enrolled partner foundation: tax label from the receiver; slip to the foundation account is confirmed', async () => {
    const w = await makeWorld(t.prisma, { viaFoundation: true });
    const n = await openNeed(w);
    const g = await t
      .http()
      .post(`/v1/needs/${n.id}/give`)
      .send({ amountSatang: 10_000 })
      .expect(200);
    expect(g.body).toMatchObject({
      taxDeductible: true,
      receiver: { type: 'FOUNDATION', accountName: 'มูลนิธิทดสอบ' },
    });
    const list = await t
      .http()
      .get('/v1/needs')
      .query({ taxDeductible: 'true', pageSize: 50, q: n.title })
      .expect(200);
    expect(list.body.items.map((i: { id: string }) => i.id)).toContain(n.id);
    const donor = await t.login(w.donor);
    const s = await slip(donor, n.id, 10_000, `slip_amt-100.00_ref-${ref()}.png`, 201);
    expect(s.body.status).toBe('CONFIRMED');
    const d = await t.prisma.donation.findFirstOrThrow({ where: { slipId: s.body.id } });
    expect(d.receiverId).toBe(w.receiverId);
  });

  it('the platform never holds money (C5): transparency stat is always zero', async () => {
    const s = await t.http().get('/v1/stats/transparency').expect(200);
    expect(s.body.platformHeldSatang).toBe(0);
  });
});
