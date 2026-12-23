-- ลานสนทนา (owner 2026-12-24): new values only, no existing value or column is touched. They are in their own
-- migration because PostgreSQL cannot use a new enum value in the transaction that adds it.

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'BOARD_MODERATOR';

-- AlterEnum
ALTER TYPE "ActorKind" ADD VALUE 'MODERATOR';

-- AlterEnum
ALTER TYPE "DocumentPurpose" ADD VALUE 'BOARD_IMAGE';
ALTER TYPE "DocumentPurpose" ADD VALUE 'BOARD_AUDIO';
