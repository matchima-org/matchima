-- ห้องสนทนาสด (owner 2026-12-24): one new value, nothing that exists is touched. It is in its own migration because
-- PostgreSQL cannot use a new enum value in the transaction that adds it.

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'LIVE_HOST';
