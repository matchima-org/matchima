-- ห้องสนทนาสด (owner 2026-12-24, docs/PRD.md §16). Adds tables only; changes nothing that exists.
-- Everything here is unused while LIVE_ENABLED is off. No table can hold sound or what was said.

-- CreateEnum
CREATE TYPE "LiveRoomStatus" AS ENUM ('SCHEDULED', 'LIVE', 'ENDED');

-- CreateEnum
CREATE TYPE "LiveEndReason" AS ENUM ('HOST_CLOSED', 'HOST_ABSENT', 'NOT_OPENED');

-- CreateEnum
CREATE TYPE "LiveSeat" AS ENUM ('HOST', 'SPEAKER', 'LISTENER');

-- CreateEnum
CREATE TYPE "LiveReportReason" AS ENUM ('ATTAINMENT_CLAIM', 'HEALTH_ADVICE', 'RECORDING', 'TEACHER_OR_SECT', 'OTHER');

-- CreateTable
CREATE TABLE "LiveRoom" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "room" "BoardRoom" NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "status" "LiveRoomStatus" NOT NULL DEFAULT 'SCHEDULED',
    "openedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "endReason" "LiveEndReason",
    "hostGoneAt" TIMESTAMP(3),
    "listeners" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveInvite" (
    "roomId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "seat" "LiveSeat" NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LiveInvite_pkey" PRIMARY KEY ("roomId","userId")
);

-- CreateTable
CREATE TABLE "LiveSuttaTag" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "label" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "edition" TEXT NOT NULL,
    "n" INTEGER,
    "title" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "pitaka" TEXT NOT NULL,
    "editionName" TEXT NOT NULL,

    CONSTRAINT "LiveSuttaTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LivePerson" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "seat" "LiveSeat" NOT NULL DEFAULT 'LISTENER',
    "present" BOOLEAN NOT NULL DEFAULT false,
    "seenAt" TIMESTAMP(3),
    "micOn" BOOLEAN NOT NULL DEFAULT false,
    "handAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "consentVersion" TEXT,
    "removedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LivePerson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveReport" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "reason" "LiveReportReason" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ackAt" TIMESTAMP(3),
    "ackById" TEXT,

    CONSTRAINT "LiveReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveReminder" (
    "roomId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "line" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "LiveReminder_pkey" PRIMARY KEY ("roomId","userId")
);

-- CreateIndex
CREATE INDEX "LiveRoom_status_startsAt_idx" ON "LiveRoom"("status", "startsAt");

-- CreateIndex
CREATE INDEX "LiveInvite_userId_idx" ON "LiveInvite"("userId");

-- CreateIndex
CREATE INDEX "LiveSuttaTag_path_idx" ON "LiveSuttaTag"("path");

-- CreateIndex
CREATE UNIQUE INDEX "LiveSuttaTag_roomId_label_key" ON "LiveSuttaTag"("roomId", "label");

-- CreateIndex
CREATE INDEX "LivePerson_roomId_present_idx" ON "LivePerson"("roomId", "present");

-- CreateIndex
CREATE INDEX "LivePerson_userId_idx" ON "LivePerson"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "LivePerson_roomId_userId_key" ON "LivePerson"("roomId", "userId");

-- CreateIndex
CREATE INDEX "LiveReport_roomId_ackAt_idx" ON "LiveReport"("roomId", "ackAt");

-- CreateIndex
CREATE INDEX "LiveReport_ackAt_createdAt_idx" ON "LiveReport"("ackAt", "createdAt");

-- CreateIndex
CREATE INDEX "LiveReport_reporterId_idx" ON "LiveReport"("reporterId");

-- CreateIndex
CREATE INDEX "LiveReminder_userId_idx" ON "LiveReminder"("userId");

-- AddForeignKey
ALTER TABLE "LiveRoom" ADD CONSTRAINT "LiveRoom_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveInvite" ADD CONSTRAINT "LiveInvite_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "LiveRoom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveInvite" ADD CONSTRAINT "LiveInvite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveSuttaTag" ADD CONSTRAINT "LiveSuttaTag_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "LiveRoom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LivePerson" ADD CONSTRAINT "LivePerson_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "LiveRoom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LivePerson" ADD CONSTRAINT "LivePerson_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveReport" ADD CONSTRAINT "LiveReport_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "LiveRoom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveReport" ADD CONSTRAINT "LiveReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveReport" ADD CONSTRAINT "LiveReport_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveReport" ADD CONSTRAINT "LiveReport_ackById_fkey" FOREIGN KEY ("ackById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveReminder" ADD CONSTRAINT "LiveReminder_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "LiveRoom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveReminder" ADD CONSTRAINT "LiveReminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
