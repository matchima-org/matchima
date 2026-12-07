import type { Prisma } from '@prisma/client';
import {
  THAI_BANKS,
  type NeedCardView,
  type PolicyConfig,
  type BankCode,
} from '@sahadhammika/shared';
import { donorCount, netRaised } from '../../domain/funding';
import { proofState } from '../../domain/proof-deadline';

/** Fields needed to render a public NeedCard. Never selects reason/private notes/medical docs. */
export const cardInclude = {
  temple: {
    select: {
      id: true,
      name: true,
      province: true,
      district: true,
      status: true,
      verifiedAt: true,
      receiver: { select: { type: true, eDonationEnrolled: true } },
    },
  },
  receiver: { select: { type: true, eDonationEnrolled: true, accountName: true, bankCode: true } },
  documents: {
    where: { purpose: 'NEED_PHOTO' as const, bucket: 'PUBLIC' as const },
    select: { key: true, bucket: true },
    take: 1,
    orderBy: { createdAt: 'asc' as const },
  },
  donations: { select: { donorId: true, amountSatang: true } },
} satisfies Prisma.NeedInclude;

export type CardNeed = Prisma.NeedGetPayload<{ include: typeof cardInclude }>;

export const bankName = (code: string) => THAI_BANKS[code as BankCode] ?? code;

export function toCard(
  n: CardNeed,
  now: Date,
  policy: PolicyConfig,
  publicUrl: (key: string) => string,
): NeedCardView {
  const raised = netRaised(n.donations);
  const receiver = n.receiver ?? n.temple.receiver;
  const photo = n.documents[0];
  return {
    id: n.id,
    title: n.title,
    type: n.type,
    category: n.category,
    status: n.status,
    province: n.temple.province,
    templeId: n.temple.id,
    templeName: n.temple.name,
    templeVerified: n.temple.status === 'VERIFIED' && !!n.temple.verifiedAt,
    targetSatang: n.targetSatang,
    raisedSatang: raised,
    donorCount: donorCount(n.donations),
    deadline: n.deadline.toISOString(),
    urgent: n.urgent,
    // C7: tax label derived from the receiver's e-Donation enrolment, never from user input.
    taxDeductible: receiver?.eDonationEnrolled ?? false,
    receiverType: receiver?.type ?? 'TEMPLE',
    photoUrl: photo ? publicUrl(photo.key) : null,
    proofOverdue: proofState(
      { status: n.status, fundedAt: n.fundedAt, expiredAt: n.expiredAt, raisedSatang: raised },
      now,
      policy,
    ).overdue,
    paused: !!n.pausedAt,
  };
}
