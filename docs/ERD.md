# ERD — Matchima

Generated from `apps/api/prisma/schema.prisma` by `pnpm erd`. Do not edit by hand.

Append-only (UPDATE/DELETE/TRUNCATE blocked by triggers): `Donation`, `Proof`, `AuditLog`, `VerificationDecision`, `BoardDecision`.
Money columns are integer satang. A `Receiver` belongs to exactly one `Temple` or `Foundation` (CHECK constraint, C2). There is no wallet, balance or payout table (C5).

```mermaid
erDiagram
  User {
    String id PK
    String lineUserId UK
    String displayName
    String email UK
    String passwordHash
    String totpSecret
    UserStatus status
    String roleIntent
    DateTime createdAt
    DateTime updatedAt
  }
  RoleAssignment {
    String id PK
    String userId
    Role role
    String templeId
    String grantedById
    DateTime grantedAt
    DateTime revokedAt
  }
  Session {
    String id PK
    String userId
    String refreshTokenHash UK
    String audience
    DateTime expiresAt
    DateTime revokedAt
    String replacedById
    DateTime createdAt
  }
  Foundation {
    String id PK
    String name
    String registrationNo
    Boolean eDonationEnrolled
    DateTime verifiedAt
    DateTime createdAt
  }
  Temple {
    String id PK
    TempleKind kind
    String name
    String province
    String district
    String registryNo
    Float lat
    Float lng
    String description
    TempleStatus status
    DateTime verifiedAt
    DateTime suspendedAt
    String suspendReason
    String receiverId
    String photoDocumentId
    String registeredById
    DateTime createdAt
    DateTime updatedAt
  }
  TempleMember {
    String id PK
    String templeId
    String userId
    MemberPosition position
    MemberStatus status
    String inviteCodeId
    String appointmentDocumentId
    String approvedById
    DateTime approvedAt
    DateTime createdAt
  }
  InviteCode {
    String id PK
    String code UK
    String templeId
    MemberPosition position
    String createdById
    DateTime expiresAt
    Int maxUses
    Int usedCount
    DateTime revokedAt
    DateTime createdAt
  }
  Receiver {
    String id PK
    ReceiverType type
    String templeId
    String foundationId
    String accountName
    String bankCode
    String accountNumber
    String promptPayTaxId
    Boolean eDonationEnrolled
    String eDonationUnitNo
    String passbookDocumentId
    String bankQrPayload
    DateTime verifiedAt
    DateTime createdAt
  }
  ReceiverChangeRequest {
    String id PK
    String templeId
    String proposedReceiverId
    String requestedById
    String reason
    RequestStatus status
    String firstApproverId
    DateTime firstApprovedAt
    String secondApproverId
    DateTime secondApprovedAt
    String rejectedById
    DateTime rejectedAt
    DateTime createdAt
  }
  IdentityVerification {
    String id PK
    String userId
    String templeId
    MemberPosition position
    String chaya
    String formerName
    Int pansa
    String ordinationDocumentId
    String selfieDocumentId
    String appointmentDocumentId
    DateTime consentAt
    IdentityStatus status
    String endorsedById
    DateTime endorsedAt
    Int requiredApprovals
    DateTime approvedAt
    DateTime createdAt
    DateTime updatedAt
  }
  Need {
    String id PK
    String templeId
    String createdById
    NeedType type
    NeedCategory category
    String title
    String reason
    Int targetSatang
    DateTime deadline
    Boolean urgent
    NeedStatus status
    String receiverId
    DateTime submittedAt
    DateTime endorsedAt
    DateTime verifiedAt
    DateTime fundedAt
    DateTime expiredAt
    DateTime fulfilledAt
    DateTime closedAt
    DateTime rejectedAt
    DateTime proofOverdueAt
    DateTime escalatedAt
    DateTime pausedAt
    String pausedReason
    String lastVerifierNote
    Int version
    DateTime createdAt
    DateTime updatedAt
  }
  NeedEndorsement {
    String id PK
    String needId
    String abbotId
    EndorsementDecision decision
    String note
    String statementVersion
    DateTime createdAt
  }
  VerificationDecision {
    String id PK
    DecisionTarget targetType
    String targetId
    String verifierId
    Decision decision
    Json checklist
    String note
    DateTime createdAt
  }
  Slip {
    String id PK
    String needId
    String donorId
    String receiverId
    String documentId UK
    Int claimedSatang
    Int slipSatang
    String sha256 UK
    String transRef UK
    String receiverOnSlip
    DateTime transferredAt
    Boolean anonymous
    SlipStatus status
    String issues
    Json verifierRaw
    String reviewedById
    DateTime reviewedAt
    DateTime createdAt
  }
  Donation {
    String id PK
    String needId
    String donorId
    String receiverId
    String slipId
    DonationKind kind
    Int amountSatang
    String adjustsId
    Boolean anonymous
    ActorKind confirmedBy
    String confirmedById
    String note
    DateTime createdAt
  }
  Proof {
    String id PK
    String needId
    String uploadedById
    ProofKind kind
    String documentId
    String text
    Int spentSatang
    String surplusNote
    String messageToDonors
    String correctsId
    DateTime createdAt
  }
  Document {
    String id PK
    DocumentBucket bucket
    String key UK
    DocumentPurpose purpose
    DocumentSensitivity sensitivity
    String mimeType
    Int sizeBytes
    String sha256
    String ownerId
    String needId
    String templeId
    DateTime createdAt
  }
  AuditLog {
    String id PK
    ActorKind actorKind
    String actorId
    String actorRole
    String action
    String entityType
    String entityId
    Json before
    Json after
    Json meta
    DateTime createdAt
  }
  NotificationOutbox {
    String id PK
    String userId
    String template
    Json payload
    String idempotencyKey UK
    OutboxStatus status
    Int attempts
    DateTime nextAttemptAt
    String lastError
    DateTime sentAt
    DateTime createdAt
  }
  Report {
    String id PK
    String reporterId
    ReportTarget targetType
    String targetId
    String reason
    String detail
    ReportStatus status
    String resolvedById
    DateTime resolvedAt
    String resolution
    DateTime createdAt
  }
  TempleFollow {
    String userId
    String templeId
    DateTime createdAt
  }
  NeedFollowUp {
    String id PK
    String needId
    String verifierId
    String channel
    String note
    DateTime createdAt
  }
  PdpaRequest {
    String id PK
    String userId
    PdpaKind kind
    String note
    RequestStatus status
    DateTime completedAt
    DateTime createdAt
  }
  UserSettings {
    String userId PK
    Boolean notifyLessons
    Boolean notifyGivingReports
    Boolean notifyNews
    Boolean notifyBoard
    String locale
    DateTime onboardedAt
    DateTime updatedAt
  }
  Consent {
    String id PK
    String userId
    ConsentKind kind
    String version
    DateTime acceptedAt
  }
  BoardPost {
    String id PK
    BoardPostKind kind
    BoardPostStatus status
    String authorId
    BoardRoom room
    String title
    String body
    String threadId
    Int version
    String consentVersion
    DateTime rulesAcceptedAt
    DateTime mediaConsentAt
    DateTime submittedAt
    DateTime publishedAt
    DateTime lastActivityAt
    DateTime approvedAt
    DateTime reportedAt
    DateTime deletedAt
    DateTime createdAt
    DateTime updatedAt
  }
  BoardMedia {
    String id PK
    BoardMediaKind kind
    String ownerId
    String postId
    Int position
    String documentId UK
    String url
    String host
    String caption
    String name
    String transcript
    Int durationSec
    DateTime createdAt
    DateTime deletedAt
  }
  BoardSuttaTag {
    String id PK
    String postId
    Int position
    String label
    String path
    String edition
    Int n
    String title
    String ref
    String pitaka
    String editionName
  }
  BoardAnumodana {
    String postId
    String userId
    DateTime createdAt
  }
  BoardSave {
    String postId
    String userId
    DateTime createdAt
  }
  BoardReport {
    String id PK
    String postId
    String reporterId
    BoardReportReason reason
    String detail
    DateTime createdAt
    DateTime closedAt
  }
  BoardDecision {
    String id PK
    String postId
    String moderatorId
    BoardDecisionKind decision
    String note
    Boolean temporary
    Int version
    BoardPostStatus fromStatus
    BoardPostStatus toStatus
    DateTime createdAt
  }
  BoardNotice {
    String id PK
    String userId
    BoardNoticeKind kind
    String postId
    String replyId
    String decisionId
    DateTime createdAt
    DateTime readAt
  }
  LiveRoom {
    String id PK
    String title
    BoardRoom room
    DateTime startsAt
    LiveRoomStatus status
    DateTime openedAt
    DateTime endedAt
    LiveEndReason endReason
    DateTime hostGoneAt
    Int listeners
    String createdById
    DateTime createdAt
    DateTime updatedAt
  }
  LiveInvite {
    String roomId
    String userId
    LiveSeat seat
    Int position
  }
  LiveSuttaTag {
    String id PK
    String roomId
    Int position
    String label
    String path
    String edition
    Int n
    String title
    String ref
    String pitaka
    String editionName
  }
  LivePerson {
    String id PK
    String roomId
    String userId
    LiveSeat seat
    Boolean present
    DateTime seenAt
    Boolean micOn
    DateTime handAt
    DateTime confirmedAt
    String consentVersion
    DateTime removedAt
    DateTime createdAt
  }
  LiveReport {
    String id PK
    String roomId
    String reporterId
    String targetId
    LiveReportReason reason
    DateTime createdAt
    DateTime ackAt
    String ackById
  }
  LiveReminder {
    String roomId
    String userId
    Boolean line
    DateTime createdAt
    DateTime sentAt
  }
  User ||--o{ RoleAssignment : "user"
  Temple ||--o{ RoleAssignment : "temple"
  User ||--o{ RoleAssignment : "grantedBy"
  User ||--o{ Session : "user"
  Receiver ||--o{ Temple : "receiver"
  Temple ||--o{ TempleMember : "temple"
  User ||--o{ TempleMember : "user"
  InviteCode ||--o{ TempleMember : "inviteCode"
  Temple ||--o{ InviteCode : "temple"
  User ||--o{ InviteCode : "createdBy"
  Temple ||--o{ Receiver : "temple"
  Foundation ||--o{ Receiver : "foundation"
  Temple ||--o{ ReceiverChangeRequest : "temple"
  Receiver ||--o{ ReceiverChangeRequest : "proposedReceiver"
  User ||--o{ ReceiverChangeRequest : "requestedBy"
  User ||--o{ ReceiverChangeRequest : "firstApprover"
  User ||--o{ ReceiverChangeRequest : "secondApprover"
  User ||--o{ IdentityVerification : "user"
  Temple ||--o{ IdentityVerification : "temple"
  Temple ||--o{ Need : "temple"
  User ||--o{ Need : "createdBy"
  Receiver ||--o{ Need : "receiver"
  Need ||--o{ NeedEndorsement : "need"
  User ||--o{ NeedEndorsement : "abbot"
  User ||--o{ VerificationDecision : "verifier"
  Need ||--o{ Slip : "need"
  User ||--o{ Slip : "donor"
  Receiver ||--o{ Slip : "receiver"
  Document ||--o{ Slip : "document"
  Need ||--o{ Donation : "need"
  User ||--o{ Donation : "donor"
  Receiver ||--o{ Donation : "receiver"
  Slip ||--o{ Donation : "slip"
  Donation ||--o{ Donation : "adjusts"
  Need ||--o{ Proof : "need"
  User ||--o{ Proof : "uploadedBy"
  Document ||--o{ Proof : "document"
  Proof ||--o{ Proof : "corrects"
  User ||--o{ Document : "owner"
  Need ||--o{ Document : "need"
  Temple ||--o{ Document : "temple"
  User ||--o{ NotificationOutbox : "user"
  User ||--o{ Report : "reporter"
  User ||--o{ TempleFollow : "user"
  Temple ||--o{ TempleFollow : "temple"
  Need ||--o{ NeedFollowUp : "need"
  User ||--o{ PdpaRequest : "user"
  User ||--o{ UserSettings : "user"
  User ||--o{ Consent : "user"
  User ||--o{ BoardPost : "author"
  BoardPost ||--o{ BoardPost : "thread"
  User ||--o{ BoardMedia : "owner"
  BoardPost ||--o{ BoardMedia : "post"
  Document ||--o{ BoardMedia : "document"
  BoardPost ||--o{ BoardSuttaTag : "post"
  BoardPost ||--o{ BoardAnumodana : "post"
  User ||--o{ BoardAnumodana : "user"
  BoardPost ||--o{ BoardSave : "post"
  User ||--o{ BoardSave : "user"
  BoardPost ||--o{ BoardReport : "post"
  User ||--o{ BoardReport : "reporter"
  BoardPost ||--o{ BoardDecision : "post"
  User ||--o{ BoardDecision : "moderator"
  User ||--o{ BoardNotice : "user"
  BoardPost ||--o{ BoardNotice : "post"
  BoardPost ||--o{ BoardNotice : "reply"
  BoardDecision ||--o{ BoardNotice : "decision"
  User ||--o{ LiveRoom : "createdBy"
  LiveRoom ||--o{ LiveInvite : "room"
  User ||--o{ LiveInvite : "user"
  LiveRoom ||--o{ LiveSuttaTag : "room"
  LiveRoom ||--o{ LivePerson : "room"
  User ||--o{ LivePerson : "user"
  LiveRoom ||--o{ LiveReport : "room"
  User ||--o{ LiveReport : "reporter"
  User ||--o{ LiveReport : "target"
  User ||--o{ LiveReport : "ackBy"
  LiveRoom ||--o{ LiveReminder : "room"
  User ||--o{ LiveReminder : "user"
```
