import { PrismaClient, type MemberPosition } from '@prisma/client';
import { randomUUID, createHash } from 'node:crypto';

export const uid = (p: string) => `${p}-${randomUUID().slice(0, 12)}`;

/** Builds an isolated world (temple, receiver, sangha, donors, verifiers) with unique ids per test. */
export async function makeWorld(
  prisma: PrismaClient,
  opts: { eDonation?: boolean; viaFoundation?: boolean } = {},
) {
  const w = {
    templeId: uid('t'),
    receiverId: uid('r'),
    foundationId: uid('f'),
    abbot: uid('abbot'),
    monk: uid('monk'),
    steward: uid('steward'),
    donor: uid('donor'),
    donor2: uid('donor2'),
    verifierA: uid('va'),
    verifierB: uid('vb'),
    outsider: uid('out'),
  };
  await prisma.user.createMany({
    data: [w.abbot, w.monk, w.steward, w.donor, w.donor2, w.verifierA, w.verifierB, w.outsider].map(
      (id) => ({ id, displayName: id, lineUserId: `U${id}` }),
    ),
  });
  await prisma.temple.create({
    data: {
      id: w.templeId,
      kind: 'WAT',
      name: `วัดทดสอบ ${w.templeId}`,
      province: 'น่าน',
      district: 'ปัว',
      status: 'VERIFIED',
      verifiedAt: new Date(),
    },
  });
  if (opts.viaFoundation) {
    await prisma.foundation.create({
      data: { id: w.foundationId, name: 'มูลนิธิทดสอบ', eDonationEnrolled: true },
    });
    await prisma.receiver.create({
      data: {
        id: w.receiverId,
        type: 'FOUNDATION',
        foundationId: w.foundationId,
        accountName: 'มูลนิธิทดสอบ',
        bankCode: 'KTB',
        accountNumber: '1234567890',
        eDonationEnrolled: true,
        verifiedAt: new Date(),
      },
    });
  } else {
    await prisma.receiver.create({
      data: {
        id: w.receiverId,
        type: 'TEMPLE',
        templeId: w.templeId,
        accountName: 'วัดทดสอบ',
        bankCode: 'KTB',
        accountNumber: '1234567890',
        promptPayTaxId: '0994000123456',
        eDonationEnrolled: opts.eDonation ?? false,
        verifiedAt: new Date(),
      },
    });
  }
  await prisma.temple.update({ where: { id: w.templeId }, data: { receiverId: w.receiverId } });
  const sangha: [string, MemberPosition, 'ABBOT' | 'MONK' | 'STEWARD'][] = [
    [w.abbot, 'ABBOT', 'ABBOT'],
    [w.monk, 'MONK', 'MONK'],
    [w.steward, 'STEWARD', 'STEWARD'],
  ];
  for (const [userId, position, role] of sangha) {
    await prisma.templeMember.create({
      data: { templeId: w.templeId, userId, position, status: 'APPROVED', approvedAt: new Date() },
    });
    await prisma.roleAssignment.create({ data: { userId, role, templeId: w.templeId } });
    await prisma.identityVerification.create({
      data: {
        userId,
        templeId: w.templeId,
        position,
        formerName: 'x',
        selfieDocumentId: 'none',
        consentAt: new Date(),
        status: 'APPROVED',
        approvedAt: new Date(),
      },
    });
  }
  await prisma.roleAssignment.createMany({
    data: [
      ...[w.abbot, w.monk, w.steward, w.donor, w.donor2, w.outsider].map((userId) => ({
        userId,
        role: 'DONOR' as const,
      })),
      { userId: w.verifierA, role: 'VERIFIER' as const },
      { userId: w.verifierB, role: 'VERIFIER' as const },
    ],
  });
  return w;
}

export async function makeDocument(
  prisma: PrismaClient,
  ownerId: string,
  purpose:
    'SLIP' | 'PROOF_RECEIPT' | 'PROOF_PHOTO' | 'NEED_PHOTO' | 'MEDICAL_DOC' = 'PROOF_RECEIPT',
) {
  const id = uid('doc');
  const sensitivity =
    purpose === 'SLIP' ? 'FINANCIAL' : purpose === 'MEDICAL_DOC' ? 'HEALTH' : 'NORMAL';
  return prisma.document.create({
    data: {
      id,
      purpose,
      sensitivity,
      bucket: sensitivity === 'NORMAL' ? 'PUBLIC' : 'PRIVATE',
      key: `test/${id}`,
      mimeType: 'image/png',
      sizeBytes: 1,
      sha256: createHash('sha256').update(id).digest('hex'),
      ownerId,
    },
  });
}
