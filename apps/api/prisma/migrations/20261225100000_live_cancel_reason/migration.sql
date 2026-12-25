-- ห้องสนทนาสด (PO 2026-12-25, DECISIONS MO-13-7): the team may cancel a room that has not opened yet. One new value of
-- an existing enum; nothing that exists is touched. In a migration of its own because PostgreSQL cannot use a new enum
-- value in the transaction that adds it.

-- AlterEnum
ALTER TYPE "LiveEndReason" ADD VALUE 'CANCELLED';
