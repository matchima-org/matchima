/**
 * Sample ห้องสนทนาสด for local work, added only when LIVE_ENABLED=true (also to a database that is already seeded).
 * Placeholders on purpose, as in seed-board.ts: no topic of Dhamma and nobody real is named. There is no live room here:
 * a room is live only while a host sits in it at the sound provider, so sign in as a host and open one.
 * Sign in as seed-live-1 to read the notice of the cancelled room; it is shown for two days from the seeding.
 */
import type { BoardRoom, Prisma, PrismaClient } from '@prisma/client';

const HOUR = 3600_000;
const TITLE = '[หัวข้อห้อง]';
const NAME = '[ชื่อที่แสดง]';
const HOST = '[ชื่อผู้ดูแลห้อง]';

/** The first text of the sample corpus of the web app, at item n. */
const tag = (n: number) => {
  const ref = `๙/${'๐๑๒๓๔๕๖๗๘๙'[n]!}`;
  const title = '[เรื่องตัวอย่าง ๑.๒]';
  return {
    label: `${title} ${ref}`,
    path: 'sutta/s1/s1-2',
    edition: 'main',
    n,
    title,
    ref,
    pitaka: 'พระสุตตันตปิฎก',
    editionName: '[ฉบับหลัก]',
  };
};

export async function seedLive(
  prisma: PrismaClient,
  admin: { passwordHash: string; totpSecret: string },
) {
  if (await prisma.user.findUnique({ where: { id: 'seed-live-team' } })) {
    console.info('seed: ห้องสนทนาสด already seeded');
    return;
  }
  const team = 'seed-live-team';
  const hosts = ['seed-live-host-1', 'seed-live-host-2', 'seed-live-host-3'];
  const members = ['seed-live-1', 'seed-live-2', 'seed-live-3'];
  await prisma.user.createMany({
    data: [
      { id: team, displayName: '[ชื่อผู้ตรวจ]', email: 'live@example.test', ...admin },
      ...hosts.map((id) => ({ id, displayName: HOST, lineUserId: `Udev-${id.slice(5)}` })),
      ...members.map((id) => ({ id, displayName: NAME, lineUserId: `Udev-${id.slice(5)}` })),
    ],
  });
  await prisma.roleAssignment.createMany({
    data: [
      { userId: team, role: 'BOARD_MODERATOR' },
      ...[...hosts, ...members].map((userId) => ({ userId, role: 'DONOR' as const })),
      // the third one was a host once: the room that waits for them cannot open (MC-Admin-Live)
      ...hosts.map((userId, i) => ({
        userId,
        role: 'LIVE_HOST' as const,
        grantedById: team,
        ...(i === 2 && { revokedAt: new Date() }),
      })),
    ],
  });
  const at = new Date();
  await prisma.userSettings.createMany({
    data: [...hosts, ...members].map((userId) => ({ userId, onboardedAt: at })),
  });

  // ๑๙:๐๐ in Bangkok, so many days from today
  const evening = (days: number) => {
    const d = new Date(Date.now() + 7 * HOUR + days * 24 * HOUR);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12));
  };
  const room = (
    id: string,
    v: { room: BoardRoom; days: number; host: string; speakers?: string[]; tags?: number[] },
    more: Partial<Prisma.LiveRoomUncheckedCreateInput> = {},
  ) =>
    prisma.liveRoom.create({
      data: {
        id: `seed-live-${id}`,
        title: TITLE,
        room: v.room,
        startsAt: evening(v.days),
        createdById: team,
        invites: {
          create: [
            { userId: v.host, seat: 'HOST', position: 0 },
            ...(v.speakers ?? []).map((userId, i) => ({
              userId,
              seat: 'SPEAKER' as const,
              position: i + 1,
            })),
          ],
        },
        tags: { create: (v.tags ?? []).map((n, position) => ({ ...tag(n), position })) },
        ...more,
      },
    });
  await room('next', {
    room: 'TEXT',
    days: 1,
    host: hosts[0]!,
    speakers: [members[0]!],
    tags: [1],
  });
  await room('second', { room: 'PRACTICE', days: 3, host: hosts[1]!, tags: [2] });
  await room('third', {
    room: 'EXPERIENCE',
    days: 7,
    host: hosts[0]!,
    speakers: members.slice(1),
    tags: [1, 3],
  });
  await room('blocked', { room: 'PRACTICE', days: 5, host: hosts[2]! });
  // one the team took off the schedule: the first member asked to be told, and reads so until its time (MC-Admin-Live)
  const cancelled = new Date(Date.now() - HOUR);
  await room(
    'cancelled',
    { room: 'TEXT', days: 2, host: hosts[1]! },
    {
      status: 'ENDED',
      endReason: 'CANCELLED',
      endedAt: cancelled,
      reminders: { create: [{ userId: members[0]!, sentAt: cancelled }] },
    },
  );
  await prisma.auditLog.create({
    data: {
      actorKind: 'MODERATOR',
      actorId: team,
      actorRole: 'BOARD_MODERATOR',
      action: 'live.cancel',
      entityType: 'LiveRoom',
      entityId: 'seed-live-cancelled',
      createdAt: cancelled,
      before: { status: 'SCHEDULED' },
      after: { status: 'ENDED' },
      meta: { reason: 'CANCELLED' },
    },
  });

  // one room that has been held: what a host did there, and what listeners told them
  const opened = evening(-1);
  const minute = (m: number) => new Date(opened.getTime() + m * 60_000);
  const held = 'seed-live-ended';
  await room(
    'ended',
    { room: 'TEXT', days: -1, host: hosts[0]!, speakers: [members[0]!], tags: [1] },
    {
      status: 'ENDED',
      endReason: 'HOST_CLOSED',
      openedAt: opened,
      endedAt: minute(55),
      listeners: 2,
      reports: {
        create: [
          {
            reporterId: members[2]!,
            targetId: members[1]!,
            reason: 'HEALTH_ADVICE',
            createdAt: minute(20),
          },
          {
            reporterId: members[1]!,
            targetId: members[0]!,
            reason: 'ATTAINMENT_CLAIM',
            createdAt: minute(12),
            ackAt: minute(13),
            ackById: hosts[0]!,
          },
        ],
      },
    },
  );
  const did = (action: string, m: number, meta?: Prisma.InputJsonObject) => ({
    actorKind: 'USER' as const,
    actorId: hosts[0]!,
    actorRole: 'LIVE_HOST',
    action: `live.${action}`,
    entityType: 'LiveRoom',
    entityId: held,
    createdAt: minute(m),
    ...(meta && { meta }),
  });
  await prisma.auditLog.createMany({
    data: [
      { ...did('open', 0), before: { status: 'SCHEDULED' }, after: { status: 'LIVE' } },
      did('allow', 5, { target: members[0]! }),
      did('allow', 15, { target: members[1]! }),
      did('mute', 21, { target: members[1]! }),
      did('remove', 24, { target: members[1]! }),
      { ...did('close', 55), before: { status: 'LIVE' }, after: { status: 'ENDED' } },
    ],
  });
  console.info(
    'seed: ห้องสนทนาสด done (4 rooms on the schedule, 1 ended, 1 cancelled); team login live@example.test, hosts Udev-live-host-1 and -2',
  );
}
