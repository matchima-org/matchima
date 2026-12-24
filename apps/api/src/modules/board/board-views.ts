import type { Prisma } from '@prisma/client';
import type {
  BoardMediaSummary,
  BoardMediaView,
  BoardTagView,
  BoardThreadCard,
} from '@matchima/shared';

/** What leaves the api. Members are shown by display name only: no id, no role, no monk badge (owner decision 7). */
export const LIVE_MEDIA = {
  where: { deletedAt: null },
  orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
} satisfies Prisma.BoardPost$mediaArgs;
export const IN_ORDER = { orderBy: { position: 'asc' } } satisfies Prisma.BoardPost$tagsArgs;

export const CARD = {
  author: { select: { displayName: true } },
  media: LIVE_MEDIA,
  tags: IN_ORDER,
  _count: { select: { replies: { where: { status: 'PUBLISHED' } } } },
} satisfies Prisma.BoardPostInclude;
type CardRow = Prisma.BoardPostGetPayload<{ include: typeof CARD }>;

export const mediaView = (
  m: Pick<
    Prisma.BoardMediaGetPayload<object>,
    'id' | 'kind' | 'caption' | 'name' | 'transcript' | 'durationSec' | 'url' | 'host'
  >,
): BoardMediaView => ({
  id: m.id,
  kind: m.kind,
  caption: m.caption || null,
  name: m.name || null,
  transcript: m.transcript || null,
  durationSec: m.durationSec,
  url: m.url,
  host: m.host,
});

/** Tags of a post and tags of a live room hold the same facts. */
type TagRow = Omit<Prisma.BoardSuttaTagGetPayload<object>, 'id' | 'postId' | 'position'>;
export const tagView = (t: TagRow): BoardTagView => ({
  label: t.label,
  path: t.path,
  edition: t.edition,
  n: t.n,
  title: t.title,
  ref: t.ref,
  pitaka: t.pitaka,
  editionName: t.editionName,
});

export const mediaSummary = (
  media: { kind: 'IMAGE' | 'AUDIO' | 'VIDEO_LINK'; durationSec: number | null }[],
): BoardMediaSummary => {
  const audio = media.find((m) => m.kind === 'AUDIO');
  return {
    images: media.filter((m) => m.kind === 'IMAGE').length,
    audio: !!audio,
    audioSec: audio?.durationSec ?? null,
    video: media.some((m) => m.kind === 'VIDEO_LINK'),
  };
};

export const excerpt = (body: string) => {
  const s = body.replace(/\s+/g, ' ').trim();
  return s.length > 240 ? `${s.slice(0, 240)}…` : s;
};

export const threadCard = (t: CardRow): BoardThreadCard => ({
  id: t.id,
  room: t.room!,
  title: t.title ?? '',
  excerpt: excerpt(t.body),
  author: t.author.displayName,
  at: (t.lastActivityAt ?? t.createdAt).toISOString(),
  replies: t._count.replies,
  media: mediaSummary(t.media),
  tags: t.tags.map(tagView),
  pending: t.status === 'PENDING_REVIEW',
});

/** When a post counts from: the day it became public, or was sent, or first saved. */
export const postTime = (p: {
  publishedAt: Date | null;
  submittedAt: Date | null;
  createdAt: Date;
}) => (p.publishedAt ?? p.submittedAt ?? p.createdAt).toISOString();
