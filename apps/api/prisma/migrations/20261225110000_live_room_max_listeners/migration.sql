-- ห้องสนทนาสด (PO 2026-12-25, DECISIONS MO-13-19): a room takes so many listeners and no more. Two new columns, both
-- empty for every row that exists; nothing that exists is changed or removed.

-- จำนวนผู้เข้าห้องสูงสุด of one room. NULL = the number the owner set for every room (LIVE_ROOM_MAX_LISTENERS).
-- AlterTable
ALTER TABLE "LiveRoom" ADD COLUMN "maxListeners" INTEGER;

-- When the api last gave this person a pass into the room: their place is held from then until the pass runs out.
-- AlterTable
ALTER TABLE "LivePerson" ADD COLUMN "passAt" TIMESTAMP(3);
