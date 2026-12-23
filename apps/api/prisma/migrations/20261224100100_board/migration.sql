-- ลานสนทนา (owner 2026-12-24, docs/PRD.md §15). Adds tables and one column with a default; changes nothing that exists.
-- Everything here is unused while BOARD_ENABLED is off.

-- CreateEnum
CREATE TYPE "BoardRoom" AS ENUM ('PRACTICE', 'EXPERIENCE', 'TEXT', 'MEDIA');

-- CreateEnum
CREATE TYPE "BoardPostKind" AS ENUM ('THREAD', 'REPLY');

-- CreateEnum
CREATE TYPE "BoardPostStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'CHANGES_REQUESTED', 'HIDDEN', 'DELETED');

-- CreateEnum
CREATE TYPE "BoardMediaKind" AS ENUM ('IMAGE', 'AUDIO', 'VIDEO_LINK');

-- CreateEnum
CREATE TYPE "BoardReportReason" AS ENUM ('ATTAINMENT_CLAIM', 'HEALTH_ADVICE', 'MEDIA_RIGHTS', 'TEACHER_OR_SECT', 'OTHER');

-- CreateEnum
CREATE TYPE "BoardDecisionKind" AS ENUM ('APPROVE', 'REQUEST_CHANGES', 'HIDE');

-- CreateEnum
CREATE TYPE "BoardNoticeKind" AS ENUM ('APPROVED', 'CHANGES_REQUESTED', 'HIDDEN', 'REPLY', 'ANUMODANA');

-- AlterTable
ALTER TABLE "UserSettings" ADD COLUMN     "notifyBoard" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "BoardPost" (
    "id" TEXT NOT NULL,
    "kind" "BoardPostKind" NOT NULL,
    "status" "BoardPostStatus" NOT NULL DEFAULT 'DRAFT',
    "authorId" TEXT NOT NULL,
    "room" "BoardRoom",
    "title" TEXT,
    "body" TEXT NOT NULL,
    "threadId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "consentVersion" TEXT,
    "rulesAcceptedAt" TIMESTAMP(3),
    "mediaConsentAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "lastActivityAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "reportedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BoardPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BoardMedia" (
    "id" TEXT NOT NULL,
    "kind" "BoardMediaKind" NOT NULL,
    "ownerId" TEXT NOT NULL,
    "postId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "documentId" TEXT,
    "url" TEXT,
    "host" TEXT,
    "caption" TEXT,
    "name" TEXT,
    "transcript" TEXT,
    "durationSec" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "BoardMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BoardSuttaTag" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "label" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "edition" TEXT NOT NULL,
    "n" INTEGER,
    "title" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "pitaka" TEXT NOT NULL,
    "editionName" TEXT NOT NULL,

    CONSTRAINT "BoardSuttaTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BoardAnumodana" (
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BoardAnumodana_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateTable
CREATE TABLE "BoardSave" (
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BoardSave_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateTable
CREATE TABLE "BoardReport" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" "BoardReportReason" NOT NULL,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "BoardReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BoardDecision" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "moderatorId" TEXT NOT NULL,
    "decision" "BoardDecisionKind" NOT NULL,
    "note" TEXT,
    "temporary" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL,
    "fromStatus" "BoardPostStatus" NOT NULL,
    "toStatus" "BoardPostStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BoardDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BoardNotice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "BoardNoticeKind" NOT NULL,
    "postId" TEXT NOT NULL,
    "replyId" TEXT,
    "decisionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "BoardNotice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BoardPost_kind_status_lastActivityAt_idx" ON "BoardPost"("kind", "status", "lastActivityAt");

-- CreateIndex
CREATE INDEX "BoardPost_kind_status_room_lastActivityAt_idx" ON "BoardPost"("kind", "status", "room", "lastActivityAt");

-- CreateIndex
CREATE INDEX "BoardPost_threadId_status_publishedAt_idx" ON "BoardPost"("threadId", "status", "publishedAt");

-- CreateIndex
CREATE INDEX "BoardPost_authorId_kind_createdAt_idx" ON "BoardPost"("authorId", "kind", "createdAt");

-- CreateIndex
CREATE INDEX "BoardPost_status_submittedAt_idx" ON "BoardPost"("status", "submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "BoardMedia_documentId_key" ON "BoardMedia"("documentId");

-- CreateIndex
CREATE INDEX "BoardMedia_postId_idx" ON "BoardMedia"("postId");

-- CreateIndex
CREATE INDEX "BoardMedia_ownerId_createdAt_idx" ON "BoardMedia"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "BoardSuttaTag_path_idx" ON "BoardSuttaTag"("path");

-- CreateIndex
CREATE UNIQUE INDEX "BoardSuttaTag_postId_label_key" ON "BoardSuttaTag"("postId", "label");

-- CreateIndex
CREATE INDEX "BoardAnumodana_userId_idx" ON "BoardAnumodana"("userId");

-- CreateIndex
CREATE INDEX "BoardSave_userId_createdAt_idx" ON "BoardSave"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "BoardReport_postId_closedAt_idx" ON "BoardReport"("postId", "closedAt");

-- CreateIndex
CREATE INDEX "BoardReport_reporterId_idx" ON "BoardReport"("reporterId");

-- CreateIndex
CREATE INDEX "BoardDecision_postId_createdAt_idx" ON "BoardDecision"("postId", "createdAt");

-- CreateIndex
CREATE INDEX "BoardNotice_userId_createdAt_idx" ON "BoardNotice"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "BoardNotice_userId_readAt_idx" ON "BoardNotice"("userId", "readAt");

-- AddForeignKey
ALTER TABLE "BoardPost" ADD CONSTRAINT "BoardPost_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardPost" ADD CONSTRAINT "BoardPost_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "BoardPost"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardMedia" ADD CONSTRAINT "BoardMedia_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardMedia" ADD CONSTRAINT "BoardMedia_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BoardPost"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardMedia" ADD CONSTRAINT "BoardMedia_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardSuttaTag" ADD CONSTRAINT "BoardSuttaTag_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BoardPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardAnumodana" ADD CONSTRAINT "BoardAnumodana_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BoardPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardAnumodana" ADD CONSTRAINT "BoardAnumodana_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardSave" ADD CONSTRAINT "BoardSave_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BoardPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardSave" ADD CONSTRAINT "BoardSave_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardReport" ADD CONSTRAINT "BoardReport_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BoardPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardReport" ADD CONSTRAINT "BoardReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardDecision" ADD CONSTRAINT "BoardDecision_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BoardPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardDecision" ADD CONSTRAINT "BoardDecision_moderatorId_fkey" FOREIGN KEY ("moderatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardNotice" ADD CONSTRAINT "BoardNotice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardNotice" ADD CONSTRAINT "BoardNotice_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BoardPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardNotice" ADD CONSTRAINT "BoardNotice_replyId_fkey" FOREIGN KEY ("replyId") REFERENCES "BoardPost"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardNotice" ADD CONSTRAINT "BoardNotice_decisionId_fkey" FOREIGN KEY ("decisionId") REFERENCES "BoardDecision"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Shape of a post: a thread has no parent, a reply has one and carries neither room nor title of its own.
ALTER TABLE "BoardPost" ADD CONSTRAINT board_post_shape CHECK (
  ("kind" = 'THREAD' AND "threadId" IS NULL)
  OR ("kind" = 'REPLY' AND "threadId" IS NOT NULL AND "room" IS NULL AND "title" IS NULL)
);
-- A thread that left the draft state always has its room and title.
ALTER TABLE "BoardPost" ADD CONSTRAINT board_thread_complete CHECK (
  "kind" = 'REPLY' OR "status" IN ('DRAFT', 'DELETED') OR ("room" IS NOT NULL AND "title" IS NOT NULL AND "title" <> '')
);
ALTER TABLE "BoardPost" ADD CONSTRAINT board_published_has_time CHECK (
  "status" <> 'PUBLISHED' OR ("publishedAt" IS NOT NULL AND "lastActivityAt" IS NOT NULL)
);

-- Owner decision 5: a video is a link, never a file. Pictures and sound are files, never links.
ALTER TABLE "BoardMedia" ADD CONSTRAINT board_media_shape CHECK (
  ("kind" = 'VIDEO_LINK' AND "url" IS NOT NULL AND "url" LIKE 'https://%' AND "host" IS NOT NULL AND "documentId" IS NULL)
  OR ("kind" IN ('IMAGE', 'AUDIO') AND "documentId" IS NOT NULL AND "url" IS NULL AND "host" IS NULL)
);
-- Files of the board are never in the public bucket: the api streams them after checking the status of the post.
ALTER TABLE "Document" ADD CONSTRAINT document_board_is_private CHECK (
  "purpose" NOT IN ('BOARD_IMAGE', 'BOARD_AUDIO') OR "bucket" = 'PRIVATE'
);

-- One open report per member and post; one anumodana notice per post; one notice per reply.
CREATE UNIQUE INDEX board_one_open_report ON "BoardReport" ("postId", "reporterId") WHERE "closedAt" IS NULL;
CREATE UNIQUE INDEX board_one_anumodana_notice ON "BoardNotice" ("postId") WHERE "kind" = 'ANUMODANA';
CREATE UNIQUE INDEX board_one_reply_notice ON "BoardNotice" ("replyId") WHERE "kind" = 'REPLY';

-- AO: decisions of moderators are append-only, like VerificationDecision.
CREATE TRIGGER "BoardDecision_no_update_delete" BEFORE UPDATE OR DELETE ON "BoardDecision"
  FOR EACH ROW EXECUTE FUNCTION matchima_forbid_mutation();
CREATE TRIGGER "BoardDecision_no_truncate" BEFORE TRUNCATE ON "BoardDecision"
  FOR EACH STATEMENT EXECUTE FUNCTION matchima_forbid_mutation();
REVOKE UPDATE, DELETE, TRUNCATE ON "BoardDecision" FROM PUBLIC;
