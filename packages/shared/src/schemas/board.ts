import { z } from 'zod';
import {
  BOARD_DECISION_KINDS,
  BOARD_REPORT_REASONS,
  BOARD_ROOMS,
  type BoardMediaKind,
  type BoardNoticeKind,
  type BoardPostKind,
  type BoardPostStatus,
  type BoardReportReason,
  type BoardRoom,
} from '../enums';
import { Id, type Page } from './common';

/**
 * ลานสนทนา (docs/PRD.md §15): what the browser may send and what the api answers.
 * No answer ever carries a number of anumodana, a rank or a score (owner decision 8), and none carries a member's id.
 */

/** Technical limits of the text fields. File limits (count, size, length) are the owner's: BOARD_* env vars. */
export const BOARD_TEXT_LIMITS = {
  title: 150,
  body: 10_000,
  caption: 300,
  name: 100,
  transcript: 10_000,
  detail: 1_000,
  note: 1_000,
  tags: 20,
} as const;
const L = BOARD_TEXT_LIMITS;

/** Path of a text in the reading room (/knowledge/tipitaka/<path>). */
export const BoardSuttaPath = z
  .string()
  .max(200)
  .regex(/^(vinaya|sutta|abhidhamma)(\/[A-Za-z0-9._-]{1,80}){1,4}$/, 'แท็กพระสูตรไม่ถูกต้อง');
const EditionId = z.string().regex(/^[A-Za-z0-9._-]{1,60}$/, 'แท็กพระสูตรไม่ถูกต้อง');

/**
 * One @ tag. `label` is the exact text after the @ in the body ("ชื่อพระสูตร เล่ม/ข้อ"). A tag lives only while its
 * label stands in the body. The web server resolves every tag through the corpus connector before the api sees it, so
 * names and references are the corpus's own, never the browser's.
 */
export const BoardTagInput = z
  .object({
    label: z.string().min(1).max(260),
    path: BoardSuttaPath,
    edition: EditionId,
    n: z.number().int().min(1).max(99_999).nullable(),
    title: z.string().min(1).max(200),
    ref: z.string().min(1).max(40),
    pitaka: z.string().min(1).max(60),
    editionName: z.string().min(1).max(200),
  })
  .strict();
export type BoardTagInput = z.infer<typeof BoardTagInput>;

const Caption = z.string().trim().max(L.caption).default('');
export const BoardMediaInput = z.discriminatedUnion('kind', [
  /** An uploaded image; the caption is typed by the poster (also the alt text). */
  z.object({ kind: z.literal('IMAGE'), id: Id, caption: Caption }).strict(),
  /** An uploaded or recorded sound; the transcript is typed by the poster. */
  z
    .object({
      kind: z.literal('AUDIO'),
      id: Id,
      name: z.string().trim().max(L.name).default(''),
      transcript: z.string().trim().max(L.transcript).default(''),
    })
    .strict(),
  z
    .object({
      kind: z.literal('VIDEO_LINK'),
      url: z.string().trim().min(1, 'วางลิงก์วิดีโอ').max(500),
      caption: Caption,
    })
    .strict(),
]);
export type BoardMediaInput = z.infer<typeof BoardMediaInput>;

/** The three boxes of MC-Board-New. The two about media count only when something is attached. */
export const BoardConsentInput = z
  .object({ ownMedia: z.boolean(), noOthers: z.boolean(), rules: z.boolean() })
  .strict();
export type BoardConsentInput = z.infer<typeof BoardConsentInput>;

const Media = z
  .array(BoardMediaInput)
  .max(40)
  .default([])
  .refine((m) => m.filter((x) => x.kind === 'AUDIO').length <= 1, 'แนบเสียงได้หนึ่งไฟล์')
  .refine((m) => m.filter((x) => x.kind === 'VIDEO_LINK').length <= 1, 'แนบลิงก์วิดีโอได้หนึ่งลิงก์')
  .refine((m) => {
    const ids = m.flatMap((x) => (x.kind === 'VIDEO_LINK' ? [] : [x.id]));
    return new Set(ids).size === ids.length;
  }, 'ไฟล์ซ้ำ');
const Tags = z
  .array(BoardTagInput)
  .max(L.tags, 'แท็กพระสูตรได้ไม่เกิน 20 แห่ง')
  .default([])
  .refine((t) => new Set(t.map((x) => x.label)).size === t.length, 'แท็กพระสูตรซ้ำ');
const Body = z.string().trim().max(L.body, 'ข้อความยาวเกินไป');

const mediaConsentMissing = (v: { media: unknown[]; consent?: Partial<BoardConsentInput> }) =>
  v.media.length > 0 && !(v.consent?.ownMedia && v.consent.noOthers);

export const BoardThreadInput = z
  .object({
    room: z.enum(BOARD_ROOMS).nullable(),
    title: z.string().trim().max(L.title, 'หัวข้อยาวเกินไป'),
    body: Body,
    tags: Tags,
    media: Media,
    /** false = save as a draft (บันทึกร่าง), true = send (ส่งกระทู้). */
    submit: z.boolean(),
    consent: BoardConsentInput.optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    if (!v.submit) {
      if (!v.title && !v.body && !v.media.length) issue('title', 'ยังไม่มีข้อความให้บันทึกร่าง');
      return;
    }
    if (!v.room) issue('room', 'เลือกห้องก่อนส่งกระทู้');
    if (!v.title) issue('title', 'ใส่หัวข้อก่อนส่งกระทู้');
    if (!v.body) issue('body', 'ใส่ข้อความก่อนส่งกระทู้');
    if (!v.consent?.rules) issue('consent', 'ยืนยันว่าอ่านกติกาลานสนทนาแล้วก่อนส่งกระทู้');
    if (mediaConsentMissing(v)) issue('consent', 'ยืนยันเรื่องสื่อที่แนบให้ครบก่อนส่ง');
  });
export type BoardThreadInput = z.infer<typeof BoardThreadInput>;

export const BoardReplyInput = z
  .object({
    body: Body.min(1, 'ใส่ข้อความก่อนส่งคำตอบ'),
    tags: Tags,
    media: Media,
    consent: BoardConsentInput.partial().optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (mediaConsentMissing(v))
      ctx.addIssue({
        code: 'custom',
        path: ['consent'],
        message: 'ยืนยันเรื่องสื่อที่แนบให้ครบก่อนส่ง',
      });
  });
export type BoardReplyInput = z.infer<typeof BoardReplyInput>;

export const BoardReportInput = z
  .object({
    reason: z.enum(BOARD_REPORT_REASONS, 'เลือกเหตุผลหนึ่งข้อ'),
    detail: z.string().trim().max(L.detail).optional(),
  })
  .strict();
export type BoardReportInput = z.infer<typeof BoardReportInput>;

export const BoardSettingsInput = z.object({ line: z.boolean() }).strict();
export type BoardSettingsInput = z.infer<typeof BoardSettingsInput>;

/**
 * `version` = the version the moderator was looking at; a decision on anything else is refused. `seen` = the word the
 * api gave with the item (BoardQueueDetail.seen), which the page of /admin always sends back: it changes with the
 * status, an approval and the open reports, so a decision is also refused when a colleague decided or a report came in
 * after the page was drawn.
 */
export const BoardDecisionInput = z
  .object({
    decision: z.enum(BOARD_DECISION_KINDS),
    note: z.string().trim().max(L.note).optional(),
    version: z.number().int().min(1),
    seen: z.string().min(1).max(100).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.decision !== 'APPROVE' && !v.note)
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'ใส่เหตุผลให้ผู้โพสต์ทราบ' });
  });
export type BoardDecisionInput = z.infer<typeof BoardDecisionInput>;

export const BOARD_FILTERS = ['all', 'image', 'audio', 'video', 'sutta'] as const;
export type BoardFilter = (typeof BOARD_FILTERS)[number];
/** By time only (owner decision 8): latest reply, or latest thread. */
export const BOARD_SORTS = ['reply', 'new'] as const;
export type BoardSort = (typeof BOARD_SORTS)[number];

const PageNo = z.coerce.number().int().min(1).max(1000).default(1);
export const BoardListQuery = z.object({
  room: z.enum(BOARD_ROOMS).optional(),
  filter: z.enum(BOARD_FILTERS).default('all'),
  sutta: BoardSuttaPath.optional(),
  sort: z.enum(BOARD_SORTS).default('reply'),
  page: PageNo,
});
export type BoardListQuery = z.infer<typeof BoardListQuery>;
export const BoardPageQuery = z.object({ page: PageNo });
export type BoardPageQuery = z.infer<typeof BoardPageQuery>;
export const BoardReaderQuery = z.object({ path: BoardSuttaPath });
export type BoardReaderQuery = z.infer<typeof BoardReaderQuery>;

export const BOARD_MINE_TABS = ['threads', 'replies', 'saved', 'notices'] as const;
export type BoardMineTab = (typeof BOARD_MINE_TABS)[number];
export const BoardMineQuery = z.object({
  tab: z.enum(BOARD_MINE_TABS).default('threads'),
  page: PageNo,
});
export type BoardMineQuery = z.infer<typeof BoardMineQuery>;

/** Tabs of MC-Admin-Board: waiting media · reported · waiting for the reading room · hidden · approved. */
export const BOARD_QUEUE_TABS = ['review', 'reported', 'reader', 'hidden', 'approved'] as const;
export type BoardQueueTab = (typeof BOARD_QUEUE_TABS)[number];
export const BoardQueueQuery = z.object({
  tab: z.enum(BOARD_QUEUE_TABS).default('review'),
  page: PageNo,
});
export type BoardQueueQuery = z.infer<typeof BoardQueueQuery>;

// ---- answers -----------------------------------------------------------------------------------------------------

/** What can be attached right now. `null` = the part is hidden (no storage, or the owner has not set its limit). */
export interface BoardConfigView {
  image: { maxCount: number; maxMb: number } | null;
  audio: { maxMinutes: number; maxMb: number } | null;
  /** Empty = the video link part is hidden. */
  videoHosts: string[];
  /** Hours before an unreported thread shows in the reading room; null = only threads a moderator approved. */
  readerDelayHours: number | null;
}

export type BoardTagView = BoardTagInput;

export interface BoardMediaView {
  id: string;
  kind: BoardMediaKind;
  caption: string | null;
  /** Sound only. */
  name: string | null;
  transcript: string | null;
  durationSec: number | null;
  /** Video link only: where it opens and the name of the site. */
  url: string | null;
  host: string | null;
}

export interface BoardMediaSummary {
  images: number;
  audio: boolean;
  audioSec: number | null;
  video: boolean;
}

export interface BoardThreadCard {
  id: string;
  room: BoardRoom;
  title: string;
  excerpt: string;
  author: string;
  /** Latest reply, or the thread itself when nobody has replied. */
  at: string;
  replies: number;
  media: BoardMediaSummary;
  tags: BoardTagView[];
  /** The reader's own thread, still waiting for the media check. Nobody else gets it. */
  pending: boolean;
}

export interface BoardList extends Page<BoardThreadCard> {
  /** Threads per room (public ones). */
  rooms: Record<BoardRoom, number>;
}

export interface BoardPostView {
  id: string;
  status: BoardPostStatus;
  author: string;
  mine: boolean;
  at: string;
  body: string;
  media: BoardMediaView[];
  tags: BoardTagView[];
  /** The signed-in member's own mark. The number of marks is never sent. */
  anumodana: boolean;
  /** The signed-in member already has an open report on it. */
  reported: boolean;
}
/** A reply a moderator hid while checking a report: name and time only. */
export interface BoardHiddenReply {
  id: string;
  author: string;
  at: string;
  hidden: true;
}
export type BoardReplyView = (BoardPostView & { hidden: false }) | BoardHiddenReply;

export interface BoardThreadView extends BoardPostView {
  /** null (and an empty title) only in the author's own draft. */
  room: BoardRoom | null;
  title: string;
  saved: boolean;
  replies: Page<BoardReplyView>;
  sameRoom: { id: string; title: string }[];
}

/** Own draft, or own post sent back by a moderator, as the form needs it. */
export interface BoardEditView {
  id: string;
  kind: BoardPostKind;
  status: BoardPostStatus;
  threadId: string | null;
  room: BoardRoom | null;
  title: string;
  body: string;
  tags: BoardTagView[];
  media: BoardMediaView[];
  reviewNote: string | null;
}

export interface BoardWriteResult {
  id: string;
  threadId: string;
  status: BoardPostStatus;
}

export interface BoardMineItem {
  id: string;
  kind: BoardPostKind;
  threadId: string;
  status: BoardPostStatus;
  room: BoardRoom | null;
  /** The thread's title (also for a reply). Empty for a reply in a thread that is not shown to this member. */
  title: string;
  excerpt: string;
  at: string;
  hasMedia: boolean;
  /** The moderator's words for the last decision that sent it back or hid it. */
  reviewNote: string | null;
  /** False when the thread it stands in is hidden from this member. */
  open: boolean;
}
export interface BoardNoticeView {
  id: string;
  kind: BoardNoticeKind;
  postKind: BoardPostKind;
  threadId: string | null;
  /** Empty when it is about a reply in a thread that is not shown to this member. */
  title: string;
  /** The moderator's reason, or the name of the member who replied. */
  detail: string | null;
  /** HIDDEN only: hidden while the team checks a report, not for good. */
  temporary: boolean;
  at: string;
  read: boolean;
}
export interface BoardMineView {
  counts: Record<BoardMineTab, number>;
  line: { on: boolean; linked: boolean };
  items: Page<BoardMineItem> | null;
  notices: Page<BoardNoticeView> | null;
}

export interface BoardReaderView {
  total: number;
  items: BoardThreadCard[];
  readerDelayHours: number | null;
}

/** What a moderator sees. Who reported is not in here. */
export interface BoardQueueRow {
  id: string;
  kind: BoardPostKind;
  title: string;
  media: BoardMediaSummary;
  /** Why it is in the queue. */
  cause: 'MEDIA' | 'RESENT' | 'REPORTED' | 'READER' | 'NONE';
  reasons: BoardReportReason[];
  author: string;
  at: string;
  state: 'WAITING' | 'TEMP_HIDDEN' | 'HIDDEN' | 'PUBLISHED' | 'APPROVED';
}
export interface BoardQueueView extends Page<BoardQueueRow> {
  counts: Record<BoardQueueTab, number>;
}
export interface BoardQueueDetail extends BoardQueueRow {
  threadId: string;
  version: number;
  /** Goes back with the decision (BoardDecisionInput.seen). */
  seen: string;
  room: BoardRoom | null;
  body: string;
  tags: BoardTagView[];
  files: BoardMediaView[];
  details: { reason: BoardReportReason; detail: string | null; at: string }[];
  /** False for the moderator's own post: someone else decides. */
  canDecide: boolean;
}
