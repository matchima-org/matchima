import type {
  NeedCategory,
  NeedStatus,
  NeedType,
  ReceiverType,
  TempleKind,
  SlipStatus,
  SlipIssue,
  MemberPosition,
  ProofKind,
  TempleStatus,
  MemberStatus,
} from './enums';

/** Public DTOs. They never contain health data, identity documents or private notes (C6). */
export interface PublicReceiver {
  type: ReceiverType;
  accountName: string;
  bankName: string;
  /** Derived from the receiver's e-Donation enrolment only (C7). */
  taxDeductible: boolean;
}

export interface NeedCardView {
  id: string;
  title: string;
  type: NeedType;
  category: NeedCategory;
  status: NeedStatus;
  province: string;
  templeId: string;
  templeName: string;
  templeVerified: boolean;
  targetSatang: number;
  raisedSatang: number;
  donorCount: number;
  deadline: string;
  urgent: boolean;
  taxDeductible: boolean;
  receiverType: ReceiverType;
  photoUrl: string | null;
  proofOverdue: boolean;
  paused: boolean;
}

export interface NeedDetailView extends NeedCardView {
  reason: string;
  district: string;
  creator: { position: MemberPosition | null; displayName: string };
  endorsedBy: { displayName: string; at: string } | null;
  verifiedAt: string | null;
  fundedAt: string | null;
  closedAt: string | null;
  receiver: PublicReceiver;
  photos: string[];
  evidence: { url: string; label: string }[];
  proofs: { kind: ProofKind; url: string | null; text: string | null; createdAt: string }[];
  proofDueAt: string | null;
  templeStats: TempleStats;
  donors: { name: string; amountSatang: number; at: string }[];
}

export interface TempleStats {
  closedCount: number;
  onTimeProofPercent: number | null;
  totalRaisedSatang: number;
  memberSince: string | null;
}

/** A small public proof picture: the receipt or the delivery photo of a closed Need. */
export interface ProofThumb {
  kind: 'RECEIPT' | 'DELIVERY_PHOTO';
  url: string;
}

export interface TemplePublicView {
  id: string;
  name: string;
  kind: TempleKind;
  province: string;
  district: string;
  verifiedAt: string | null;
  abbotName: string | null;
  monkCount: number;
  photoUrl: string | null;
  stats: TempleStats;
  open: NeedCardView[];
  delivered: {
    id: string;
    title: string;
    closedAt: string;
    donorCount: number;
    proofDays: number | null;
    thumbs: ProofThumb[];
  }[];
}

export interface TransparencyStats {
  verifiedTemples: number;
  closedWithProof: number;
  onTimeProofPercent: number | null;
  platformHeldSatang: 0;
  openNeeds: number;
}

export interface MyGivingItem {
  slipId: string;
  needId: string;
  needTitle: string;
  templeName: string;
  amountSatang: number;
  slipStatus: SlipStatus;
  needStatus: NeedStatus;
  at: string;
  proofOverdue: boolean;
  /** Filled only when the Need is CLOSED (a Verifier has checked the proof). */
  thumbs: ProofThumb[];
}
export interface MyGivingView {
  yearTotalSatang: number;
  delivered: number;
  total: number;
  items: MyGivingItem[];
}

export interface SlipReviewItem {
  id: string;
  createdAt: string;
  needId: string;
  needTitle: string;
  claimedSatang: number;
  slipSatang: number | null;
  issues: SlipIssue[];
  receiverOnSlip: string | null;
  receiverMatches: boolean;
  imageUrl: string | null;
  status: SlipStatus;
}

/** LIFF: a temple's Needs as members see them (GET /v1/sangha/temples/:id/needs). */
export interface SanghaNeedRow {
  id: string;
  title: string;
  type: NeedType;
  category: NeedCategory;
  status: NeedStatus;
  submitted: boolean;
  submittedAt: string | null;
  endorsedAt: string | null;
  verifiedAt: string | null;
  createdById: string;
  createdByName: string;
  reason: string;
  urgent: boolean;
  donorCount: number;
  proofCount: number;
  targetSatang: number;
  raisedSatang: number;
  deadline: string;
  createdAt: string;
  lastVerifierNote: string | null;
  lastAbbotDecision: { decision: 'ENDORSE' | 'RETURN' | 'DECLINE'; note: string | null } | null;
  proofDueAt: string | null;
  proofOverdue: boolean;
  daysLeft: number | null;
}

/** LIFF T1/T5 header (GET /v1/temples/:id/profile). */
export interface SanghaTempleProfile {
  id: string;
  name: string;
  kind: TempleKind;
  province: string;
  district: string;
  status: TempleStatus;
  myPosition: MemberPosition;
  receiver: {
    type: 'TEMPLE' | 'FOUNDATION';
    accountName: string;
    bankName: string;
    accountNumberLast4: string;
    eDonationEnrolled: boolean;
    foundationName: string | null;
  } | null;
}

export interface TempleMemberRow {
  id: string;
  userId: string;
  displayName: string;
  position: MemberPosition;
  status: MemberStatus;
  identityStatus: string | null;
}
