import { $Enums } from '@prisma/client';
import * as S from '@matchima/shared';

/** packages/shared is the single source of truth for enums; the Prisma schema must mirror it exactly. */
describe('shared enums mirror Prisma enums', () => {
  const pairs: [string, readonly string[], Record<string, string>][] = [
    ['Role', S.ROLES, $Enums.Role],
    ['NeedStatus', S.NEED_STATUSES, $Enums.NeedStatus],
    ['NeedType', S.NEED_TYPES, $Enums.NeedType],
    ['NeedCategory', S.NEED_CATEGORIES, $Enums.NeedCategory],
    ['TempleKind', S.TEMPLE_KINDS, $Enums.TempleKind],
    ['TempleStatus', S.TEMPLE_STATUSES, $Enums.TempleStatus],
    ['MemberPosition', S.MEMBER_POSITIONS, $Enums.MemberPosition],
    ['MemberStatus', S.MEMBER_STATUSES, $Enums.MemberStatus],
    ['ReceiverType', S.RECEIVER_TYPES, $Enums.ReceiverType],
    ['IdentityStatus', S.IDENTITY_STATUSES, $Enums.IdentityStatus],
    ['SlipStatus', S.SLIP_STATUSES, $Enums.SlipStatus],
    ['DonationKind', S.DONATION_KINDS, $Enums.DonationKind],
    ['ProofKind', S.PROOF_KINDS, $Enums.ProofKind],
    ['DocumentBucket', S.DOCUMENT_BUCKETS, $Enums.DocumentBucket],
    ['DocumentSensitivity', S.DOCUMENT_SENSITIVITIES, $Enums.DocumentSensitivity],
    ['DocumentPurpose', S.DOCUMENT_PURPOSES, $Enums.DocumentPurpose],
    ['DecisionTarget', S.DECISION_TARGETS, $Enums.DecisionTarget],
    ['Decision', S.DECISIONS, $Enums.Decision],
    ['EndorsementDecision', S.ENDORSEMENT_DECISIONS, $Enums.EndorsementDecision],
    ['RequestStatus', S.REQUEST_STATUSES, $Enums.RequestStatus],
    ['ReportTarget', S.REPORT_TARGETS, $Enums.ReportTarget],
    ['BoardRoom', S.BOARD_ROOMS, $Enums.BoardRoom],
    ['BoardPostKind', S.BOARD_POST_KINDS, $Enums.BoardPostKind],
    ['BoardPostStatus', S.BOARD_POST_STATUSES, $Enums.BoardPostStatus],
    ['BoardMediaKind', S.BOARD_MEDIA_KINDS, $Enums.BoardMediaKind],
    ['BoardReportReason', S.BOARD_REPORT_REASONS, $Enums.BoardReportReason],
    ['BoardDecisionKind', S.BOARD_DECISION_KINDS, $Enums.BoardDecisionKind],
    ['BoardNoticeKind', S.BOARD_NOTICE_KINDS, $Enums.BoardNoticeKind],
    ['LiveRoomStatus', S.LIVE_ROOM_STATUSES, $Enums.LiveRoomStatus],
    ['LiveEndReason', S.LIVE_END_REASONS, $Enums.LiveEndReason],
    ['LiveSeat', S.LIVE_SEATS, $Enums.LiveSeat],
    ['LiveReportReason', S.LIVE_REPORT_REASONS, $Enums.LiveReportReason],
  ];
  it.each(pairs)('%s', (_name, shared, prisma) => {
    expect([...shared].sort()).toEqual(Object.values(prisma).sort());
  });
});
