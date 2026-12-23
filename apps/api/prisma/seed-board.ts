/**
 * Sample ลานสนทนา for local work, added only when BOARD_ENABLED=true (also to a database that is already seeded).
 * Placeholders on purpose: titles, texts and names are the boards' own [ช่องว่าง]; nothing here teaches anything and
 * nobody real is named. Tags point at the sample corpus of the web app (CORPUS_PROVIDER empty).
 * Posts with pictures or sound are added only with STORAGE_DRIVER=s3: the seed cannot reach the api's memory storage.
 */
import type { BoardDecisionKind, BoardRoom, Prisma, PrismaClient } from '@prisma/client';
import { BOARD_CONSENT_VERSION } from '@matchima/shared';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { loadEnv } from '../src/config/env';
import { S3StorageDriver } from '../src/modules/documents/storage.service';

const HOUR = 3600_000;
const TITLE = '[หัวข้อกระทู้]';
const TEXT = '[ข้อความ]';
const NAME = '[ชื่อที่แสดง]';

type Tag = Omit<Prisma.BoardSuttaTagUncheckedCreateWithoutPostInput, 'position'>;
const thai = (n: number) => String(n).replace(/\d/g, (d) => '๐๑๒๓๔๕๖๗๘๙'[Number(d)]!);
/** A text of the sample corpus: group and leaf of the Suttanta Pitaka, item n. */
const tag = (group: number, leaf: number, n: number): Tag => {
  const title = `[เรื่องตัวอย่าง ${thai(group)}.${thai(leaf)}]`;
  const ref = `${thai(9)}/${thai(n)}`;
  return {
    label: `${title} ${ref}`,
    path: `sutta/s${group}/s${group}-${leaf}`,
    edition: 'main',
    n,
    title,
    ref,
    pitaka: 'พระสุตตันตปิฎก',
    editionName: '[ฉบับหลัก]',
  };
};

interface Sample {
  id: string;
  by: string;
  room?: BoardRoom;
  replyTo?: string;
  status?: Prisma.BoardPostUncheckedCreateInput['status'];
  /** Hours ago. */
  at: number;
  tags?: Tag[];
  images?: number;
  sound?: number;
  video?: boolean;
  approved?: boolean;
  note?: string;
  decided?: BoardDecisionKind;
  temporary?: boolean;
  reports?: Prisma.BoardReportUncheckedCreateWithoutPostInput[];
}

export async function seedBoard(
  prisma: PrismaClient,
  admin: { passwordHash: string; totpSecret: string },
) {
  if (await prisma.user.findUnique({ where: { id: 'seed-board-1' } })) {
    console.info('seed: ลานสนทนา already seeded');
    return;
  }
  const now = Date.now();
  const ago = (h: number) => new Date(now - h * HOUR);
  const members = ['seed-board-1', 'seed-board-2', 'seed-board-3'];
  const moderator = 'seed-board-moderator';
  await prisma.user.createMany({
    data: [
      ...members.map((id) => ({ id, displayName: NAME, lineUserId: `Udev-${id.slice(5)}` })),
      { id: moderator, displayName: '[ชื่อผู้ตรวจ]', email: 'moderator@example.test', ...admin },
    ],
  });
  await prisma.roleAssignment.createMany({
    data: [
      ...members.map((userId) => ({ userId, role: 'DONOR' as const })),
      { userId: moderator, role: 'BOARD_MODERATOR' },
      // one person may hold both team roles
      { userId: 'seed-verifier-b', role: 'BOARD_MODERATOR' },
    ],
  });
  await prisma.userSettings.createMany({
    data: members.map((userId) => ({ userId, onboardedAt: ago(500) })),
  });

  const env = loadEnv();
  const storage = env.STORAGE_DRIVER === 's3' ? new S3StorageDriver(env) : null;
  await storage?.ensureBuckets();
  let files = 0;
  const file = async (ownerId: string, kind: 'IMAGE' | 'AUDIO', body: Buffer, mimeType: string) => {
    const id = `seed-board-file-${++files}`;
    const key = `seed/${id}`;
    await storage!.put('PRIVATE', key, body, mimeType);
    return prisma.document.create({
      data: {
        id,
        purpose: kind === 'IMAGE' ? 'BOARD_IMAGE' : 'BOARD_AUDIO',
        sensitivity: 'NORMAL',
        bucket: 'PRIVATE',
        key,
        mimeType,
        sizeBytes: body.length,
        sha256: createHash('sha256').update(id).digest('hex'),
        ownerId,
      },
    });
  };

  const report = (reporterId: string, reason: 'ATTAINMENT_CLAIM' | 'HEALTH_ADVICE', h: number) => ({
    reporterId,
    reason,
    detail: null,
    createdAt: ago(h),
  });
  const samples: Sample[] = [
    // the full thread of MC-Board-Thread: three pictures, sound, video, a tag and three replies
    {
      id: 'full',
      by: members[1]!,
      room: 'PRACTICE',
      at: 60,
      tags: [tag(1, 2, 1)],
      images: 3,
      sound: 12,
      video: true,
      approved: true,
    },
    { id: 'full-r1', by: members[2]!, replyTo: 'full', at: 40 },
    { id: 'full-r2', by: members[0]!, replyTo: 'full', at: 30, tags: [tag(1, 2, 2)] },
    {
      id: 'full-r3',
      by: members[2]!,
      replyTo: 'full',
      at: 20,
      status: 'HIDDEN',
      note: '[เหตุผล]',
      decided: 'HIDE',
      temporary: true,
      reports: [report('seed-donor-1', 'HEALTH_ADVICE', 19)],
    },
    // the first member's own, one per state (MC-Board-Mine)
    {
      id: 'mine-review',
      by: members[0]!,
      room: 'MEDIA',
      at: 1,
      status: 'PENDING_REVIEW',
      video: true,
    },
    {
      id: 'mine-changes',
      by: members[0]!,
      room: 'EXPERIENCE',
      at: 26,
      status: 'CHANGES_REQUESTED',
      video: true,
      decided: 'REQUEST_CHANGES',
      note: '[เหตุผลและสิ่งที่ต้องแก้]',
    },
    {
      id: 'mine-hidden',
      by: members[0]!,
      room: 'TEXT',
      at: 80,
      status: 'HIDDEN',
      decided: 'HIDE',
      note: '[เหตุผล]',
    },
    { id: 'mine-draft', by: members[0]!, room: 'PRACTICE', at: 5, status: 'DRAFT' },
    {
      id: 'mine-public',
      by: members[0]!,
      room: 'TEXT',
      at: 90,
      tags: [tag(1, 2, 1)],
      approved: true,
    },
    { id: 'mine-public-r1', by: members[1]!, replyTo: 'mine-public', at: 3 },
    // waiting for the team (MC-Admin-Board)
    {
      id: 'queue-video',
      by: members[2]!,
      room: 'MEDIA',
      at: 4,
      status: 'PENDING_REVIEW',
      video: true,
    },
    {
      id: 'queue-sound',
      by: members[1]!,
      room: 'MEDIA',
      at: 6,
      status: 'PENDING_REVIEW',
      sound: 20,
    },
    {
      id: 'queue-reply',
      by: members[1]!,
      replyTo: 'mine-public',
      at: 2,
      status: 'PENDING_REVIEW',
      images: 1,
    },
    {
      id: 'reported',
      by: members[2]!,
      room: 'EXPERIENCE',
      at: 100,
      reports: [
        report('seed-donor-2', 'ATTAINMENT_CLAIM', 8),
        report('seed-donor-3', 'HEALTH_ADVICE', 7),
      ],
    },
    { id: 'reader-soon', by: members[1]!, room: 'TEXT', at: 10, tags: [tag(1, 2, 3)] },
    // enough public threads for a second page
    ...Array.from({ length: 9 }, (_, i): Sample => ({
      id: `more-${i + 1}`,
      by: members[i % 3]!,
      room: (['PRACTICE', 'EXPERIENCE', 'TEXT', 'MEDIA'] as const)[i % 4]!,
      at: 120 + i * 7,
      ...(i % 3 === 0 && { tags: [tag(1 + (i % 2), 1 + (i % 3), 1)] }),
      ...(i % 4 === 3 && { video: true, approved: true }),
    })),
  ];

  const audit: Prisma.AuditLogCreateManyInput[] = [];
  let made = 0;
  for (const s of samples) {
    if ((s.images || s.sound) && !storage) continue;
    if (s.replyTo && !(await prisma.boardPost.count({ where: { id: `seed-board-${s.replyTo}` } })))
      continue;
    const id = `seed-board-${s.id}`;
    const status = s.status ?? 'PUBLISHED';
    const at = ago(s.at);
    const sent = status !== 'DRAFT';
    const wasPublic = status === 'PUBLISHED' || (status === 'HIDDEN' && !s.video);
    const media: Prisma.BoardMediaUncheckedCreateWithoutPostInput[] = [];
    for (let i = 0; i < (s.images ?? 0); i++) {
      const png = await sharp({
        create: {
          width: 1200,
          height: 800,
          channels: 3,
          background: ['#dcd6c8', '#efd9a7', '#f3eee2'][i % 3]!,
        },
      })
        .png()
        .toBuffer();
      media.push({
        kind: 'IMAGE',
        ownerId: s.by,
        documentId: (await file(s.by, 'IMAGE', png, 'image/png')).id,
        caption: '[คำบรรยายรูป]',
      });
    }
    if (s.sound)
      media.push({
        kind: 'AUDIO',
        ownerId: s.by,
        documentId: (await file(s.by, 'AUDIO', silence(s.sound), 'audio/wav')).id,
        name: '[ชื่อไฟล์เสียง]',
        transcript: '[ข้อความถอดเสียง]',
        durationSec: s.sound,
      });
    if (s.video)
      media.push({
        kind: 'VIDEO_LINK',
        ownerId: s.by,
        url: 'https://video.example.com/watch?v=sample',
        host: 'video.example.com',
        caption: '[คำบรรยายวิดีโอ]',
      });
    await prisma.boardPost.create({
      data: {
        id,
        kind: s.replyTo ? 'REPLY' : 'THREAD',
        status,
        authorId: s.by,
        room: s.replyTo ? null : s.room!,
        title: s.replyTo ? null : TITLE,
        threadId: s.replyTo ? `seed-board-${s.replyTo}` : null,
        body: [TEXT, ...(s.tags ?? []).map((x) => `@${x.label}`), TEXT].join(' '),
        createdAt: at,
        ...(sent && {
          submittedAt: at,
          lastActivityAt: at,
          rulesAcceptedAt: at,
          mediaConsentAt: media.length ? at : null,
          consentVersion: BOARD_CONSENT_VERSION,
        }),
        ...(wasPublic && { publishedAt: at }),
        ...(s.approved && { approvedAt: at }),
        ...(s.reports && { reportedAt: s.reports[0]!.createdAt }),
        tags: { create: (s.tags ?? []).map((x, position) => ({ ...x, position })) },
        media: { create: media.map((m, position) => ({ ...m, position })) },
        reports: { create: s.reports ?? [] },
      },
    });
    if (s.replyTo && status === 'PUBLISHED')
      await prisma.boardPost.update({
        where: { id: `seed-board-${s.replyTo}` },
        data: { lastActivityAt: at },
      });
    const decision = s.decided ?? (s.approved ? 'APPROVE' : null);
    if (decision) {
      const toStatus = status;
      const fromStatus = decision === 'HIDE' ? 'PUBLISHED' : 'PENDING_REVIEW';
      const d = await prisma.boardDecision.create({
        data: {
          postId: id,
          moderatorId: moderator,
          decision,
          note: s.note ?? null,
          temporary: s.temporary ?? false,
          version: 1,
          fromStatus,
          toStatus,
          createdAt: at,
        },
      });
      await prisma.boardNotice.create({
        data: {
          userId: s.by,
          kind: (
            { APPROVE: 'APPROVED', REQUEST_CHANGES: 'CHANGES_REQUESTED', HIDE: 'HIDDEN' } as const
          )[decision],
          postId: id,
          decisionId: d.id,
          createdAt: at,
          readAt: s.at > 70 ? at : null,
        },
      });
      audit.push({
        actorKind: 'MODERATOR',
        actorId: moderator,
        actorRole: 'BOARD_MODERATOR',
        action: `board.${decision.toLowerCase()}`,
        entityType: 'BoardPost',
        entityId: id,
        before: { status: fromStatus },
        after: { status: toStatus },
        createdAt: at,
      });
    }
    made++;
  }
  await prisma.auditLog.createMany({ data: audit });
  await prisma.boardNotice.createMany({
    data: [
      {
        userId: members[0]!,
        kind: 'REPLY',
        postId: 'seed-board-mine-public',
        replyId: 'seed-board-mine-public-r1',
        createdAt: ago(3),
      },
      {
        userId: members[0]!,
        kind: 'ANUMODANA',
        postId: 'seed-board-mine-public',
        createdAt: ago(85),
        readAt: ago(84),
      },
    ],
  });
  await prisma.boardAnumodana.create({
    data: { postId: 'seed-board-mine-public', userId: members[1]! },
  });
  await prisma.boardSave.create({ data: { postId: 'seed-board-reported', userId: members[0]! } });
  console.info(
    `seed: ลานสนทนา done (${made} posts${storage ? '' : ', none with files: STORAGE_DRIVER is not s3'}); moderator login moderator@example.test`,
  );
}

/** A silent WAV: 8 kHz, 8 bit, one channel. */
function silence(seconds: number): Buffer {
  const rate = 8000;
  const head = Buffer.alloc(44);
  head.write('RIFF', 0, 'latin1');
  head.writeUInt32LE(36 + rate * seconds, 4);
  head.write('WAVEfmt ', 8, 'latin1');
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate, 28);
  head.writeUInt16LE(1, 32);
  head.writeUInt16LE(8, 34);
  head.write('data', 36, 'latin1');
  head.writeUInt32LE(rate * seconds, 40);
  return Buffer.concat([head, Buffer.alloc(rate * seconds, 128)]);
}
