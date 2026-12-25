/** Single source of truth for domain enums. Prisma enums mirror these names exactly (checked by a test in apps/api). */
const e = <const T extends readonly string[]>(...values: T) => values;

/**
 * BOARD_MODERATOR (owner 2026-12-24): checks ลานสนทนา only. Separate from VERIFIER (giving): neither role implies the
 * other, one person may hold both.
 * LIVE_HOST (owner 2026-12-24): ผู้ดูแลห้อง of ห้องสนทนาสด. A member's role, given and taken back in /admin; it opens
 * nothing in /admin and nothing in giving.
 */
export const ROLES = e(
  'DONOR',
  'MONK',
  'STEWARD',
  'ABBOT',
  'VERIFIER',
  'BOARD_MODERATOR',
  'LIVE_HOST',
);
export type Role = (typeof ROLES)[number];
export const SANGHA_ROLES: readonly Role[] = ['MONK', 'STEWARD', 'ABBOT'];

export const NEED_STATUSES = e(
  'DRAFT',
  'ENDORSED',
  'OPEN',
  'FUNDED',
  'FULFILLED',
  'CLOSED',
  'REJECTED',
  'CHANGES_REQUESTED',
  'EXPIRED',
);
export type NeedStatus = (typeof NEED_STATUSES)[number];

export const NEED_TYPES = e('FINANCIAL', 'MATERIAL', 'SERVICE');
export type NeedType = (typeof NEED_TYPES)[number];

/** Public category shown to donors. MEDICAL never carries a diagnosis (C6). */
export const NEED_CATEGORIES = e('MEDICAL', 'UTILITIES', 'SUPPLIES', 'OTHER');
export type NeedCategory = (typeof NEED_CATEGORIES)[number];

export const TEMPLE_KINDS = e('WAT', 'SAMNAK_SONG', 'THI_PHAK_SONG');
export type TempleKind = (typeof TEMPLE_KINDS)[number];

export const TEMPLE_STATUSES = e('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED');
export type TempleStatus = (typeof TEMPLE_STATUSES)[number];

export const MEMBER_POSITIONS = e('ABBOT', 'MONK', 'NOVICE', 'STEWARD');
export type MemberPosition = (typeof MEMBER_POSITIONS)[number];

export const MEMBER_STATUSES = e('PENDING', 'APPROVED', 'REJECTED', 'REMOVED');
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export const RECEIVER_TYPES = e('TEMPLE', 'FOUNDATION');
export type ReceiverType = (typeof RECEIVER_TYPES)[number];

export const IDENTITY_STATUSES = e(
  'SUBMITTED',
  'ENDORSED',
  'CHANGES_REQUESTED',
  'APPROVED',
  'REJECTED',
);
export type IdentityStatus = (typeof IDENTITY_STATUSES)[number];

export const SLIP_STATUSES = e('PENDING', 'CONFIRMED', 'NEEDS_REVIEW', 'REJECTED');
export type SlipStatus = (typeof SLIP_STATUSES)[number];

export const SLIP_ISSUES = e(
  'AMOUNT_MISMATCH',
  'WRONG_RECEIVER',
  'DUPLICATE_REF',
  'UNREADABLE',
  'OVER_TARGET',
  'DATE_OUT_OF_RANGE',
);
export type SlipIssue = (typeof SLIP_ISSUES)[number];

export const DONATION_KINDS = e('CONTRIBUTION', 'ADJUSTMENT');
export type DonationKind = (typeof DONATION_KINDS)[number];

export const PROOF_KINDS = e('RECEIPT', 'DELIVERY_PHOTO', 'REPORT', 'CORRECTION');
export type ProofKind = (typeof PROOF_KINDS)[number];

export const DOCUMENT_BUCKETS = e('PUBLIC', 'PRIVATE');
export type DocumentBucket = (typeof DOCUMENT_BUCKETS)[number];

/** IDENTITY and HEALTH are always stored in the PRIVATE bucket (C6). */
export const DOCUMENT_SENSITIVITIES = e('NORMAL', 'IDENTITY', 'HEALTH', 'FINANCIAL');
export type DocumentSensitivity = (typeof DOCUMENT_SENSITIVITIES)[number];

export const DOCUMENT_PURPOSES = e(
  'NEED_PHOTO',
  'NEED_EVIDENCE',
  'MEDICAL_DOC',
  'ORDINATION_CERT',
  'SELFIE_WITH_CERT',
  'APPOINTMENT_LETTER',
  'PASSBOOK',
  'TEMPLE_PHOTO',
  'SLIP',
  'PROOF_RECEIPT',
  'PROOF_PHOTO',
  'BOARD_IMAGE',
  'BOARD_AUDIO',
);
export type DocumentPurpose = (typeof DOCUMENT_PURPOSES)[number];

export const DECISION_TARGETS = e('NEED', 'IDENTITY', 'TEMPLE', 'SLIP', 'PROOF', 'RECEIVER_CHANGE');
export type DecisionTarget = (typeof DECISION_TARGETS)[number];

export const DECISIONS = e('APPROVE', 'REQUEST_CHANGES', 'REJECT');
export type Decision = (typeof DECISIONS)[number];

export const ENDORSEMENT_DECISIONS = e('ENDORSE', 'RETURN', 'DECLINE');
export type EndorsementDecision = (typeof ENDORSEMENT_DECISIONS)[number];

export const REPORT_TARGETS = e('NEED', 'TEMPLE');
export type ReportTarget = (typeof REPORT_TARGETS)[number];

export const REQUEST_STATUSES = e('PENDING', 'APPROVED', 'REJECTED');
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/** D4 (open): what happens to money when a Need expires underfunded. */
export const EXPIRED_POLICIES = e('USE_FOR_SAME_PURPOSE', 'HOLD_FOR_REVIEW');
export type ExpiredPolicy = (typeof EXPIRED_POLICIES)[number];

// ---- ลานสนทนา (owner 2026-12-24, docs/PRD.md §15) ----------------------------------------------------------------

/** The four rooms are fixed by the owner. */
export const BOARD_ROOMS = e('PRACTICE', 'EXPERIENCE', 'TEXT', 'MEDIA');
export type BoardRoom = (typeof BOARD_ROOMS)[number];

export const BOARD_POST_KINDS = e('THREAD', 'REPLY');
export type BoardPostKind = (typeof BOARD_POST_KINDS)[number];

/** Changed only by the board state machine in the api. HIDDEN with an open report = hidden while the team checks. */
export const BOARD_POST_STATUSES = e(
  'DRAFT',
  'PENDING_REVIEW',
  'PUBLISHED',
  'CHANGES_REQUESTED',
  'HIDDEN',
  'DELETED',
);
export type BoardPostStatus = (typeof BOARD_POST_STATUSES)[number];

/** Video is a link only: no video file is ever uploaded. */
export const BOARD_MEDIA_KINDS = e('IMAGE', 'AUDIO', 'VIDEO_LINK');
export type BoardMediaKind = (typeof BOARD_MEDIA_KINDS)[number];

export const BOARD_REPORT_REASONS = e(
  'ATTAINMENT_CLAIM',
  'HEALTH_ADVICE',
  'MEDIA_RIGHTS',
  'TEACHER_OR_SECT',
  'OTHER',
);
export type BoardReportReason = (typeof BOARD_REPORT_REASONS)[number];

export const BOARD_DECISION_KINDS = e('APPROVE', 'REQUEST_CHANGES', 'HIDE');
export type BoardDecisionKind = (typeof BOARD_DECISION_KINDS)[number];

export const BOARD_NOTICE_KINDS = e(
  'APPROVED',
  'CHANGES_REQUESTED',
  'HIDDEN',
  'REPLY',
  'ANUMODANA',
);
export type BoardNoticeKind = (typeof BOARD_NOTICE_KINDS)[number];

// ---- ห้องสนทนาสด (owner 2026-12-24, docs/PRD.md §16) --------------------------------------------------------------

/** Changed only by the live room state machine in the api. */
export const LIVE_ROOM_STATUSES = e('SCHEDULED', 'LIVE', 'ENDED');
export type LiveRoomStatus = (typeof LIVE_ROOM_STATUSES)[number];

/**
 * HOST_CLOSED = a ผู้ดูแลห้อง closed it. HOST_ABSENT = none was in the room for longer than LIVE_HOST_GRACE_SECONDS.
 * NOT_OPENED = nobody opened it long after its time: it leaves the schedule without ever having been live.
 * CANCELLED = the team took it off the schedule before it opened (PO 2026-12-25, DECISIONS MO-13-7).
 */
export const LIVE_END_REASONS = e('HOST_CLOSED', 'HOST_ABSENT', 'NOT_OPENED', 'CANCELLED');
export type LiveEndReason = (typeof LIVE_END_REASONS)[number];

/** Where someone is in a room. Only HOST and SPEAKER may send sound, and only while the provider says so too. */
export const LIVE_SEATS = e('HOST', 'SPEAKER', 'LISTENER');
export type LiveSeat = (typeof LIVE_SEATS)[number];

/** What a listener may tell the ผู้ดูแลห้อง: the short rules of the room, one reason each. */
export const LIVE_REPORT_REASONS = e(
  'ATTAINMENT_CLAIM',
  'HEALTH_ADVICE',
  'RECORDING',
  'TEACHER_OR_SECT',
  'OTHER',
);
export type LiveReportReason = (typeof LIVE_REPORT_REASONS)[number];

/** `fake` is for tests and local pages without sound; it refuses to run in production. */
export const LIVE_AUDIO_PROVIDERS = e('livekit', 'fake');
export type LiveAudioProviderName = (typeof LIVE_AUDIO_PROVIDERS)[number];
