import { PrismaClient } from '@prisma/client';
import { makeDocument, makeWorld, uid } from './factory';

const prisma = new PrismaClient();
afterAll(() => prisma.$disconnect());

async function world() {
  const w = await makeWorld(prisma);
  const needId = uid('need');
  await prisma.need.create({
    data: {
      id: needId,
      templeId: w.templeId,
      createdById: w.steward,
      type: 'FINANCIAL',
      category: 'UTILITIES',
      title: 't',
      reason: 'r',
      targetSatang: 100000,
      deadline: new Date(Date.now() + 86400000),
      status: 'OPEN',
      receiverId: w.receiverId,
    },
  });
  const slipDoc = await makeDocument(prisma, w.donor, 'SLIP');
  const slip = await prisma.slip.create({
    data: {
      needId,
      donorId: w.donor,
      receiverId: w.receiverId,
      documentId: slipDoc.id,
      claimedSatang: 30000,
      sha256: slipDoc.sha256,
      status: 'CONFIRMED',
    },
  });
  const donation = await prisma.donation.create({
    data: {
      needId,
      donorId: w.donor,
      receiverId: w.receiverId,
      slipId: slip.id,
      amountSatang: 30000,
      confirmedBy: 'SYSTEM',
    },
  });
  return { w, needId, donation, slip };
}

describe('append-only tables (AO)', () => {
  it('UPDATE on Donation fails at the database', async () => {
    const { donation } = await world();
    await expect(
      prisma.donation.update({ where: { id: donation.id }, data: { amountSatang: 1 } }),
    ).rejects.toThrow(/append-only/);
    await expect(
      prisma.$executeRawUnsafe(
        `UPDATE "Donation" SET "amountSatang" = 1 WHERE id = $1`,
        donation.id,
      ),
    ).rejects.toThrow(/append-only/);
    const again = await prisma.donation.findUniqueOrThrow({ where: { id: donation.id } });
    expect(again.amountSatang).toBe(30000);
  });
  it('DELETE and TRUNCATE on Donation fail', async () => {
    const { donation } = await world();
    await expect(prisma.donation.delete({ where: { id: donation.id } })).rejects.toThrow(
      /append-only/,
    );
    await expect(prisma.$executeRawUnsafe('TRUNCATE "Donation" CASCADE')).rejects.toThrow(
      /append-only/,
    );
  });
  it('corrections are new ADJUSTMENT rows referencing the original', async () => {
    const { w, needId, donation } = await world();
    await prisma.donation.create({
      data: {
        needId,
        donorId: w.donor,
        receiverId: w.receiverId,
        kind: 'ADJUSTMENT',
        adjustsId: donation.id,
        amountSatang: -27000,
        confirmedBy: 'VERIFIER',
        confirmedById: w.verifierA,
        note: '300 → 30',
      },
    });
    const sum = await prisma.donation.aggregate({
      where: { needId },
      _sum: { amountSatang: true },
    });
    expect(sum._sum.amountSatang).toBe(3000);
    await expect(
      prisma.donation.create({
        data: {
          needId,
          donorId: w.donor,
          receiverId: w.receiverId,
          kind: 'ADJUSTMENT',
          amountSatang: -1,
          confirmedBy: 'SYSTEM',
        },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.donation.create({
        data: {
          needId,
          donorId: w.donor,
          receiverId: w.receiverId,
          amountSatang: -5,
          confirmedBy: 'SYSTEM',
        },
      }),
    ).rejects.toThrow();
  });
  it('one contribution per slip', async () => {
    const { w, needId, slip } = await world();
    await expect(
      prisma.donation.create({
        data: {
          needId,
          donorId: w.donor,
          receiverId: w.receiverId,
          slipId: slip.id,
          amountSatang: 30000,
          confirmedBy: 'SYSTEM',
        },
      }),
    ).rejects.toThrow();
  });
  it('Proof, AuditLog and VerificationDecision refuse UPDATE/DELETE', async () => {
    const { w, needId } = await world();
    const proof = await prisma.proof.create({
      data: { needId, uploadedById: w.steward, kind: 'REPORT', text: 'x' },
    });
    const log = await prisma.auditLog.create({
      data: { actorKind: 'SYSTEM', action: 'test', entityType: 'Need', entityId: needId },
    });
    const dec = await prisma.verificationDecision.create({
      data: { targetType: 'NEED', targetId: needId, verifierId: w.verifierA, decision: 'APPROVE' },
    });
    await expect(
      prisma.proof.update({ where: { id: proof.id }, data: { text: 'y' } }),
    ).rejects.toThrow(/append-only/);
    await expect(prisma.proof.delete({ where: { id: proof.id } })).rejects.toThrow(/append-only/);
    await expect(
      prisma.auditLog.update({ where: { id: log.id }, data: { action: 'x' } }),
    ).rejects.toThrow(/append-only/);
    await expect(prisma.auditLog.deleteMany({ where: { id: log.id } })).rejects.toThrow(
      /append-only/,
    );
    await expect(
      prisma.verificationDecision.update({ where: { id: dec.id }, data: { decision: 'REJECT' } }),
    ).rejects.toThrow(/append-only/);
    await expect(prisma.$executeRawUnsafe('TRUNCATE "AuditLog"')).rejects.toThrow(/append-only/);
  });
  it('BoardDecision refuses UPDATE/DELETE/TRUNCATE', async () => {
    const w = await makeWorld(prisma);
    const post = await prisma.boardPost.create({
      data: { kind: 'THREAD', authorId: w.donor, body: 'x' },
    });
    const d = await prisma.boardDecision.create({
      data: {
        postId: post.id,
        moderatorId: w.verifierA,
        decision: 'HIDE',
        version: 1,
        fromStatus: 'PUBLISHED',
        toStatus: 'HIDDEN',
      },
    });
    await expect(
      prisma.boardDecision.update({ where: { id: d.id }, data: { note: 'y' } }),
    ).rejects.toThrow(/append-only/);
    await expect(prisma.boardDecision.delete({ where: { id: d.id } })).rejects.toThrow(
      /append-only/,
    );
    await expect(prisma.$executeRawUnsafe('TRUNCATE "BoardDecision" CASCADE')).rejects.toThrow(
      /append-only/,
    );
  });
});

describe('database CHECK constraints', () => {
  it('C2: receiver belongs to exactly one temple or foundation, juristic PromptPay only', async () => {
    const w = await makeWorld(prisma);
    await expect(
      prisma.receiver.create({
        data: { type: 'TEMPLE', accountName: 'x', bankCode: 'KTB', accountNumber: '1' },
      }),
    ).rejects.toThrow(/receiver_owner_is_institution/);
    await expect(
      prisma.receiver.create({
        data: {
          type: 'FOUNDATION',
          templeId: w.templeId,
          accountName: 'x',
          bankCode: 'KTB',
          accountNumber: '1',
        },
      }),
    ).rejects.toThrow(/receiver_owner_is_institution/);
    await expect(
      prisma.receiver.create({
        data: {
          type: 'TEMPLE',
          templeId: w.templeId,
          accountName: 'x',
          bankCode: 'KTB',
          accountNumber: '1',
          promptPayTaxId: '0812345678',
        },
      }),
    ).rejects.toThrow(/receiver_promptpay_juristic/);
  });
  it('ลานสนทนา: files stay private, a video is only a link, a sent thread has room and title', async () => {
    const w = await makeWorld(prisma);
    const base = { kind: 'THREAD' as const, authorId: w.donor, body: 'x' };
    await expect(
      prisma.document.create({
        data: {
          purpose: 'BOARD_IMAGE',
          sensitivity: 'NORMAL',
          bucket: 'PUBLIC',
          key: uid('k'),
          mimeType: 'image/png',
          sizeBytes: 1,
          sha256: 'x',
          ownerId: w.donor,
        },
      }),
    ).rejects.toThrow(/document_board_is_private/);
    for (const url of [null, 'http://video.example.com/1'])
      await expect(
        prisma.boardMedia.create({
          data: { kind: 'VIDEO_LINK', ownerId: w.donor, url, host: 'video.example.com' },
        }),
      ).rejects.toThrow(/board_media_shape/);
    await expect(
      prisma.boardPost.create({ data: { ...base, status: 'PENDING_REVIEW' } }),
    ).rejects.toThrow(/board_thread_complete/);
    await expect(
      prisma.boardPost.create({ data: { ...base, status: 'PUBLISHED', room: 'TEXT', title: 'x' } }),
    ).rejects.toThrow(/board_published_has_time/);
    await expect(prisma.boardPost.create({ data: { ...base, kind: 'REPLY' } })).rejects.toThrow(
      /board_post_shape/,
    );
  });
  it('C6: health and identity documents cannot be stored in the public bucket', async () => {
    const w = await makeWorld(prisma);
    const base = { mimeType: 'image/png', sizeBytes: 1, sha256: 'x', ownerId: w.monk };
    await expect(
      prisma.document.create({
        data: {
          ...base,
          key: uid('k'),
          purpose: 'MEDICAL_DOC',
          sensitivity: 'HEALTH',
          bucket: 'PUBLIC',
        },
      }),
    ).rejects.toThrow(/document_sensitive_is_private/);
    await expect(
      prisma.document.create({
        data: {
          ...base,
          key: uid('k'),
          purpose: 'MEDICAL_DOC',
          sensitivity: 'NORMAL',
          bucket: 'PUBLIC',
        },
      }),
    ).rejects.toThrow(/document_purpose_sensitivity/);
    await expect(
      prisma.document.create({
        data: {
          ...base,
          key: uid('k'),
          purpose: 'ORDINATION_CERT',
          sensitivity: 'IDENTITY',
          bucket: 'PUBLIC',
        },
      }),
    ).rejects.toThrow();
  });
  it('SERVICE needs carry no money target', async () => {
    const w = await makeWorld(prisma);
    await expect(
      prisma.need.create({
        data: {
          templeId: w.templeId,
          createdById: w.steward,
          type: 'SERVICE',
          category: 'MEDICAL',
          title: 't',
          reason: 'r',
          targetSatang: 100,
          deadline: new Date(),
        },
      }),
    ).rejects.toThrow(/need_service_takes_no_money/);
  });
});
