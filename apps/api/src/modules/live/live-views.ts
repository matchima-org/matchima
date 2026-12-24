import type { Prisma } from '@prisma/client';
import { initial, type LiveAdminStatus, type LiveRoomCard } from '@matchima/shared';
import { IN_ORDER, tagView } from '../board/board-views';

/** What leaves the api about a room. Members are shown by display name only; ids go to /admin alone. */
const NAME = { select: { id: true, displayName: true, createdAt: true } } as const;
export const ROOM = {
  invites: { orderBy: { position: 'asc' }, include: { user: NAME } },
  tags: IN_ORDER,
  /** The stage. A host keeps the seat while they are away for a moment; a speaker does not. */
  people: {
    where: { removedAt: null, seat: { in: ['HOST', 'SPEAKER'] } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: { user: NAME },
  },
  _count: { select: { people: { where: { present: true, seat: 'LISTENER' } } } },
} satisfies Prisma.LiveRoomInclude;
export type RoomRow = Prisma.LiveRoomGetPayload<{ include: typeof ROOM }>;

/** Everyone who is, or is meant to be, a host of one of these rooms. */
export const hostIds = (rooms: RoomRow[]) =>
  rooms.flatMap((r) => [...r.invites, ...r.people].filter(isHost).map((x) => x.userId));
const isHost = (x: { seat: string }) => x.seat === 'HOST';

/**
 * The hosts of a room who hold the role now. While it is live they are those who sit there as hosts, because a room can
 * be handed over; before and after, those the team chose.
 */
export const hostsOf = (r: RoomRow, holders: Set<string>) =>
  (r.status === 'LIVE' ? r.people : r.invites)
    .filter((x) => isHost(x) && holders.has(x.userId))
    .map((x) => x.user);

export function roomCard(
  r: RoomRow,
  holders: Set<string>,
  viewer: { userId: string; reminder: { line: boolean } | null } | null,
): LiveRoomCard {
  const hosts = hostsOf(r, holders);
  const speakers = (r.status === 'LIVE' ? r.people : r.invites).filter((x) => x.seat === 'SPEAKER');
  return {
    id: r.id,
    title: r.title,
    room: r.room,
    status: r.status,
    startsAt: r.startsAt.toISOString(),
    openedAt: r.openedAt?.toISOString() ?? null,
    endedAt: r.endedAt?.toISOString() ?? null,
    tags: r.tags.map(tagView),
    hosts: hosts.map((u) => u.displayName),
    faces: [...hosts, ...speakers.map((s) => s.user)]
      .slice(0, 3)
      .map((u) => initial(u.displayName)),
    speakers: r.status === 'LIVE' ? speakers.length : 0,
    listeners: r.status === 'LIVE' ? r._count.people : 0,
    invited: r.invites.filter((x) => x.seat === 'SPEAKER').length,
    reminder: viewer?.reminder ?? null,
    canOpen: r.status === 'SCHEDULED' && !!viewer && hosts.some((u) => u.id === viewer.userId),
  };
}

export const adminStatus = (r: RoomRow, holders: Set<string>): LiveAdminStatus =>
  r.status === 'SCHEDULED' && !hostsOf(r, holders).length ? 'BLOCKED' : r.status;
