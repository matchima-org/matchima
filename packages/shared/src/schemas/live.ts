import { z } from 'zod';
import {
  BOARD_ROOMS,
  LIVE_REPORT_REASONS,
  type BoardRoom,
  type LiveEndReason,
  type LiveReportReason,
  type LiveRoomStatus,
  type LiveSeat,
} from '../enums';
import type { LiveAdminStatus } from '../labels';
import { LIVE_CONSENT_VERSION } from '../live';
import { BoardTagInput, type BoardTagView } from './board';
import { Id, type Page } from './common';

/**
 * ห้องสนทนาสด (docs/PRD.md §16): what the browser may send and what the api answers. No answer carries a member's
 * account id outside /admin, and none says who reported whom (owner decision 8).
 */
export const LIVE_TEXT_LIMITS = {
  title: 150,
  hosts: 10,
  speakers: 20,
  tags: 20,
  searchMin: 2,
  search: 60,
} as const;
const L = LIVE_TEXT_LIMITS;
/** Listeners listed by name in a room. The count is always the whole number. */
export const LIVE_PEOPLE_SHOWN = 200;
/**
 * The largest whole number the record of a room can hold. Not a limit of anyone's choosing: how many may listen comes
 * from LIVE_ROOM_MAX_LISTENERS alone (PO 2026-12-25, MO-13-19).
 */
export const LIVE_COUNT_MAX = 2_147_483_647;

const unique = (ids: readonly string[]) => new Set(ids).size === ids.length;

/** "กำหนดห้องใหม่" (MC-Admin-Live), and the same form for a room that has not opened yet. */
export const LiveRoomInput = z
  .object({
    title: z.string().trim().min(1, 'ใส่หัวข้อห้อง').max(L.title, 'หัวข้อยาวเกินไป'),
    /** หมวด: the four rooms of ลานสนทนา. */
    room: z.enum(BOARD_ROOMS, 'เลือกหมวด'),
    startsAt: z.iso.datetime({ offset: true, error: 'เลือกวันและเวลา' }),
    hostIds: z
      .array(Id)
      .min(1, 'เลือกผู้ดูแลห้องอย่างน้อย 1 คน')
      .max(L.hosts, 'ผู้ดูแลห้องได้ไม่เกิน 10 คน')
      .refine(unique, 'เลือกผู้ดูแลห้องซ้ำ'),
    speakerIds: z
      .array(Id)
      .max(L.speakers, 'ผู้พูดที่เชิญได้ไม่เกิน 20 คน')
      .default([])
      .refine(unique, 'เลือกผู้พูดซ้ำ'),
    tags: z
      .array(BoardTagInput)
      .max(L.tags, 'แท็กพระสูตรได้ไม่เกิน 20 แห่ง')
      .default([])
      .refine((t) => unique(t.map((x) => x.label)), 'แท็กพระสูตรซ้ำ'),
    /**
     * จำนวนผู้เข้าห้องสูงสุด: how many may come in to listen at once. Left out = the number the owner set for every room.
     * The api refuses more than that number. The room's hosts and the speakers invited to it are not counted.
     */
    maxListeners: z
      .number('ใส่จำนวนผู้เข้าห้องสูงสุดเป็นตัวเลข')
      .int('ใส่จำนวนผู้เข้าห้องสูงสุดเป็นจำนวนเต็ม')
      .min(1, 'จำนวนผู้เข้าห้องสูงสุดต้องมีอย่างน้อย 1 คน')
      .max(LIVE_COUNT_MAX, 'จำนวนผู้เข้าห้องสูงสุดมากเกินไป')
      .optional(),
  })
  .strict()
  .refine((v) => !v.speakerIds.some((id) => v.hostIds.includes(id)), {
    path: ['speakerIds'],
    message: 'ผู้ดูแลห้องพูดได้อยู่แล้ว ไม่ต้องเชิญเป็นผู้พูด',
  });
export type LiveRoomInput = z.infer<typeof LiveRoomInput>;

/**
 * ยกมือขอพูด. `confirm` = the three lines of MC-Live-Join: needed once per member in each room, before the first time
 * they speak there (owner decision 6). The api refuses a hand without it. A host raises no hand: they send
 * `{ up: false, confirm }` before turning their microphone on for the first time.
 */
export const LiveHandInput = z
  .object({
    up: z.boolean(),
    confirm: z
      .object({
        noClaims: z.literal(true),
        noHealthAdvice: z.literal(true),
        othersMayRecord: z.literal(true),
        version: z.literal(LIVE_CONSENT_VERSION),
      })
      .strict()
      .optional(),
  })
  .strict();
export type LiveHandInput = z.infer<typeof LiveHandInput>;

/** แจ้งผู้ดูแลห้อง: one reason about one person in the room. No free text: there is nowhere it would be read. */
export const LiveReportInput = z
  .object({ person: Id, reason: z.enum(LIVE_REPORT_REASONS, 'เลือกเหตุผลหนึ่งข้อ') })
  .strict();
export type LiveReportInput = z.infer<typeof LiveReportInput>;

/** เตือนฉันเมื่อเปิดห้อง. On the web always; on LINE only when the member turns that on too (owner decision 10). */
export const LiveRemindInput = z
  .object({ on: z.boolean(), line: z.boolean().default(false) })
  .strict();
export type LiveRemindInput = z.infer<typeof LiveRemindInput>;

/** What a ผู้ดูแลห้อง does to one person in the room (owner decision 3). */
export const LIVE_PERSON_ACTIONS = [
  'ALLOW', // ให้ขึ้นพูด
  'DECLINE', // ยังไม่ให้
  'MUTE', // ปิดไมค์
  'DOWN', // เชิญลงจากเวที
  'REMOVE', // เชิญออกจากห้อง
  'HANDOVER', // ส่งต่อให้ผู้ดูแลอีกคน
] as const;
export type LivePersonAction = (typeof LIVE_PERSON_ACTIONS)[number];
export const LIVE_ROOM_ACTIONS = ['MUTE_ALL', 'CLOSE'] as const;
export type LiveRoomAction = (typeof LIVE_ROOM_ACTIONS)[number];

export const LiveHostActionInput = z.discriminatedUnion('action', [
  z.object({ action: z.enum(LIVE_PERSON_ACTIONS), person: Id }).strict(),
  z.object({ action: z.enum(LIVE_ROOM_ACTIONS) }).strict(),
]);
export type LiveHostActionInput = z.infer<typeof LiveHostActionInput>;

// ---- /admin/live --------------------------------------------------------------------------------------------------

export const LIVE_ADMIN_TABS = ['rooms', 'hosts', 'reports', 'log'] as const;
export type LiveAdminTab = (typeof LIVE_ADMIN_TABS)[number];
const PageNo = z.coerce.number().int().min(1).max(1000).default(1);
export const LiveAdminQuery = z.object({
  tab: z.enum(LIVE_ADMIN_TABS).default('rooms'),
  page: PageNo,
});
export type LiveAdminQuery = z.infer<typeof LiveAdminQuery>;
export const LivePageQuery = z.object({ page: PageNo });
export type LivePageQuery = z.infer<typeof LivePageQuery>;

export const LiveHostInput = z.object({ userId: Id }).strict();
export type LiveHostInput = z.infer<typeof LiveHostInput>;

/** Looking up a member by ชื่อที่แสดง, to appoint a host or to invite a speaker. */
export const LiveMemberQuery = z.object({
  q: z.string().trim().min(L.searchMin, 'พิมพ์อย่างน้อย 2 ตัวอักษร').max(L.search),
});
export type LiveMemberQuery = z.infer<typeof LiveMemberQuery>;

// ---- answers -----------------------------------------------------------------------------------------------------

/** One room as the list, the schedule and the head of its own page show it. Open to visitors. */
export interface LiveRoomCard {
  id: string;
  title: string;
  room: BoardRoom;
  status: LiveRoomStatus;
  startsAt: string;
  openedAt: string | null;
  endedAt: string | null;
  tags: BoardTagView[];
  /** Display names of the room's hosts who still hold the role. */
  hosts: string[];
  /** First letters for the circles, at most three: the stage, or who is invited to it. No other names go out. */
  faces: string[];
  /** People there right now; 0 unless the room is live. */
  speakers: number;
  listeners: number;
  /**
   * ห้องเต็ม: the room is live and every place for a listener is taken. `listening` is the number the door goes by:
   * everyone in the room who is not one of its hosts or a speaker the team invited, also while a host lets them speak.
   * null = there is a place, or the room is not live.
   */
  full: { listening: number; max: number } | null;
  /**
   * Full, and whoever asks would not be let in: they are not a host of the room, not a speaker invited to it, and not
   * inside already. There is no waiting list; they try again later.
   */
  shut: boolean;
  /** ผู้พูดที่เชิญ */
  invited: number;
  /** The signed-in member asked to be told; null = did not. */
  reminder: { line: boolean } | null;
  /** The signed-in member is a host of this room and may open it. */
  canOpen: boolean;
}

/** A room the signed-in member asked to be told about, which the team then cancelled. */
export interface LiveCancelledNotice {
  id: string;
  title: string;
  /** The time it was planned for. The notice is shown until then. */
  startsAt: string;
}

export interface LiveListView {
  live: LiveRoomCard[];
  scheduled: LiveRoomCard[];
  /** Only for the member who asks, and only until the time the room was planned for; [] for a visitor. */
  cancelled: LiveCancelledNotice[];
}

/** What a browser needs to be in the room. The token lives for about a minute and carries no right to speak. */
export interface LiveJoinView {
  /** null = the stand-in without sound (tests only, never production). */
  url: string | null;
  token: string;
  /** Who the member is in this room: made for this room only, never the account id. */
  me: string;
}

export interface LivePersonView {
  id: string;
  name: string;
  seat: LiveSeat;
  /** Microphone on. Always false for a listener. */
  mic: boolean;
  /** Asked to speak and waits for an answer. */
  hand: boolean;
}

export interface LiveHandView {
  id: string;
  name: string;
  at: string;
  /** ผู้พูดที่เชิญ of this room. */
  invited: boolean;
}
export interface LiveOpenReport {
  id: string;
  reason: LiveReportReason;
  name: string;
  at: string;
}
/** Only for a ผู้ดูแลห้อง who sits in the room as one. */
export interface LiveHostView {
  graceSeconds: number;
  hands: LiveHandView[];
  reports: LiveOpenReport[];
  /** People in the room who hold the role and could take over. */
  others: { id: string; name: string }[];
}

/** Read every few seconds by everyone in the room. */
export interface LiveStateView {
  status: LiveRoomStatus;
  /** เปิดมาแล้ว [เวลา], in seconds. Counted here, so a clock that is wrong on a member's machine does not matter. */
  openFor: number;
  /** The whole stage, then listeners in the order they came, at most LIVE_PEOPLE_SHOWN of them. */
  people: LivePersonView[];
  /** ผู้ฟัง [n]: all of them, also those not in the list. */
  listeners: number;
  /** null once the room has ended: nobody is in it any more. */
  me: {
    id: string;
    seat: LiveSeat;
    hand: boolean;
    /** Has confirmed the three lines in this room. */
    confirmed: boolean;
  } | null;
  host: LiveHostView | null;
}

/** A member as the team sees them when choosing one. Names are not unique, so the day they joined comes along. */
export interface LiveMemberRef {
  id: string;
  name: string;
  since: string;
}
export interface LiveHostRow extends LiveMemberRef {
  grantedAt: string;
  grantedBy: string | null;
}

export interface LiveAdminRow {
  id: string;
  title: string;
  startsAt: string;
  hosts: string[];
  /** Live: listening now. Ended: how many came in to listen. */
  listeners: number;
  status: LiveAdminStatus;
}
export interface LiveAdminRoom extends LiveAdminRow {
  room: BoardRoom;
  openedAt: string | null;
  endedAt: string | null;
  endReason: LiveEndReason | null;
  /** Includes hosts who lost the role: the form shows whom to replace. */
  hostRefs: (LiveMemberRef & { active: boolean })[];
  speakerRefs: LiveMemberRef[];
  tags: BoardTagView[];
  /** จำนวนผู้เข้าห้องสูงสุด of this room, as the door applies it now. */
  maxListeners: number;
}
export interface LiveAdminCounts {
  hosts: number;
  reports: number;
}

/** Who reported is in no answer, not even here. */
export interface LiveReportRow {
  id: string;
  reason: LiveReportReason;
  /** The person it is about. */
  name: string;
  room: { id: string; title: string };
  at: string;
  ackAt: string | null;
  ackBy: string | null;
}

/** One action of a ผู้ดูแลห้อง, read from the Audit Log. */
export interface LiveLogRow {
  id: string;
  at: string;
  action: string;
  by: string | null;
  who: string | null;
  room: { id: string; title: string };
}
/** `listenerLimit`: the most a room may be given, and what the form starts with (LIVE_ROOM_MAX_LISTENERS). */
export type LiveAdminRooms = Page<LiveAdminRow> & { listenerLimit: number };
export type LiveReports = Page<LiveReportRow>;
export type LiveLog = Page<LiveLogRow>;
