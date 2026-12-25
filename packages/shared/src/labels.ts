import type {
  BoardNoticeKind,
  BoardPostKind,
  BoardReportReason,
  BoardRoom,
  LiveReportReason,
  NeedCategory,
  NeedStatus,
  NeedType,
  TempleKind,
  MemberPosition,
  SlipStatus,
  SlipIssue,
} from './enums';

/** Thai UI labels shared by web and LINE messages. Wording rules: docs/design/README.md. */
export const NEED_CATEGORY_LABEL: Record<NeedCategory, string> = {
  MEDICAL: 'ค่ารักษาพระอาพาธ',
  UTILITIES: 'ค่าน้ำค่าไฟ',
  SUPPLIES: 'สิ่งของจำเป็น',
  OTHER: 'ค่าใช้จ่ายวัดอื่น ๆ',
};
export const NEED_CATEGORY_SHORT: Record<NeedCategory, string> = {
  MEDICAL: 'ค่ารักษา',
  UTILITIES: 'ค่าน้ำค่าไฟ',
  SUPPLIES: 'สิ่งของ',
  OTHER: 'อื่น ๆ',
};
export const NEED_TYPE_LABEL: Record<NeedType, string> = {
  FINANCIAL: 'ค่าใช้จ่าย',
  MATERIAL: 'สิ่งของ',
  SERVICE: 'บริการ',
};
export const TEMPLE_KIND_LABEL: Record<TempleKind, string> = {
  WAT: 'วัด',
  SAMNAK_SONG: 'สำนักสงฆ์',
  THI_PHAK_SONG: 'ที่พักสงฆ์',
};
export const POSITION_LABEL: Record<MemberPosition, string> = {
  ABBOT: 'เจ้าอาวาส',
  MONK: 'พระลูกวัด',
  NOVICE: 'สามเณร',
  STEWARD: 'ไวยาวัจกร',
};

export type BadgeTone = 'neutral' | 'open' | 'verified' | 'overdue';

/** Badge mapping from components/Badge/README.md. Donor-facing. */
export function needStatusBadge(
  status: NeedStatus,
  opts: { proofOverdue?: boolean } = {},
): { label: string; tone: BadgeTone } {
  if (opts.proofOverdue && (status === 'FUNDED' || status === 'EXPIRED'))
    return { label: 'วัดยังไม่ส่งหลักฐาน', tone: 'overdue' };
  switch (status) {
    case 'DRAFT':
      return { label: 'รอเจ้าอาวาสรับรอง', tone: 'neutral' };
    case 'ENDORSED':
      return { label: 'กำลังตรวจ', tone: 'neutral' };
    case 'CHANGES_REQUESTED':
      return { label: 'ทีมขอข้อมูลเพิ่ม', tone: 'neutral' };
    case 'REJECTED':
      return { label: 'ไม่ผ่านการตรวจ', tone: 'neutral' };
    case 'OPEN':
      return { label: 'เปิดรับ', tone: 'open' };
    case 'FUNDED':
      return { label: 'ครบยอด · รอหลักฐาน', tone: 'neutral' };
    case 'FULFILLED':
      return { label: 'ส่งหลักฐานแล้ว · รอตรวจ', tone: 'neutral' };
    case 'CLOSED':
      return { label: 'ปิดแล้ว · มีหลักฐาน', tone: 'verified' };
    case 'EXPIRED':
      return { label: 'หมดเวลา · รอหลักฐาน', tone: 'neutral' };
  }
}

export const SLIP_STATUS_LABEL: Record<SlipStatus, string> = {
  PENDING: 'กำลังตรวจสลิป',
  CONFIRMED: 'บันทึกยอดแล้ว',
  NEEDS_REVIEW: 'กำลังตรวจสลิป',
  REJECTED: 'ไม่นับยอด',
};
export const SLIP_ISSUE_LABEL: Record<SlipIssue, string> = {
  AMOUNT_MISMATCH: 'ยอดไม่ตรง',
  WRONG_RECEIVER: 'ผู้รับไม่ใช่บัญชีของรายการ',
  DUPLICATE_REF: 'เลขอ้างอิงซ้ำ',
  UNREADABLE: 'อ่านสลิปไม่ได้',
  OVER_TARGET: 'เกินยอดที่ขาด',
  DATE_OUT_OF_RANGE: 'วันเวลาไม่อยู่ในช่วงรายการ',
};

/** "ลดหย่อนภาษีได้" is only ever derived from the receiver (C7). */
export const TAX_BADGE = 'ลดหย่อนภาษีได้';
export const TAX_BADGE_LONG = 'ลดหย่อนภาษีได้ (e-Donation)';
export const DISCLAIMER = 'Matchima ไม่ใช่หน่วยงานของรัฐ และไม่ใช่องค์กรของคณะสงฆ์';

/** ลานสนทนา: words of the boards (MC-Board*, MC-Admin-Board). */
export const BOARD_ROOM_LABEL: Record<BoardRoom, string> = {
  PRACTICE: 'ถามเรื่องการปฏิบัติ',
  EXPERIENCE: 'เล่าประสบการณ์การฝึก',
  TEXT: 'สนทนาตัวบท',
  MEDIA: 'สื่อธรรม',
};
export const BOARD_REPORT_REASON_LABEL: Record<BoardReportReason, string> = {
  ATTAINMENT_CLAIM: 'อ้างหรือรับรองการบรรลุธรรม',
  HEALTH_ADVICE: 'ให้คำแนะนำด้านสุขภาพหรือวินิจฉัยอาการ',
  MEDIA_RIGHTS: 'สื่อไม่มีสิทธิ์เผยแพร่ หรือมีบุคคลอื่นที่ไม่ยินยอม',
  TEACHER_OR_SECT: 'ชวนเข้าสำนัก เปรียบเทียบ หรือกล่าวหาครูและสำนัก',
  OTHER: 'อื่น ๆ',
};

/** ห้องสนทนาสด: the reasons follow the short rules of the room (MC-Live "กติกาห้องสนทนาสด"). */
export const LIVE_REPORT_REASON_LABEL: Record<LiveReportReason, string> = {
  ATTAINMENT_CLAIM: 'อ้างหรือรับรองการบรรลุธรรม',
  HEALTH_ADVICE: 'ให้คำแนะนำด้านสุขภาพหรือวินิจฉัยอาการ',
  RECORDING: 'บันทึกเสียงหรือเผยแพร่เสียงของผู้อื่นจากห้อง',
  TEACHER_OR_SECT: 'ชวนเข้าสำนัก เปรียบเทียบ หรือกล่าวหาครูและสำนัก',
  OTHER: 'อื่น ๆ',
};
/**
 * MC-Admin-Live, column สถานะ. BLOCKED = a scheduled room none of whose hosts still holds the role. CANCELLED = a room
 * the team took off the schedule before it opened: over like ENDED, and shown apart from it.
 */
export const LIVE_ADMIN_STATUS_LABEL = {
  LIVE: 'กำลังสด',
  SCHEDULED: 'กำหนดไว้',
  BLOCKED: 'เปิดไม่ได้',
  ENDED: 'จบแล้ว',
  CANCELLED: 'ยกเลิกแล้ว',
} as const;
export type LiveAdminStatus = keyof typeof LIVE_ADMIN_STATUS_LABEL;

/** One sentence per notice, the same on /me/board and on LINE (MC-Board-Notif). No title, reason or name in it. */
export function boardNoticeText(
  kind: BoardNoticeKind,
  post: BoardPostKind,
  temporary = false,
): string {
  const it = post === 'THREAD' ? 'กระทู้' : 'คำตอบ';
  switch (kind) {
    case 'APPROVED':
      return `${it}ของคุณผ่านการตรวจและเผยแพร่แล้ว`;
    case 'CHANGES_REQUESTED':
      return `ผู้ตรวจขอให้แก้${it}`;
    case 'HIDDEN':
      return `${it}ของคุณถูกซ่อน${temporary ? 'ระหว่างตรวจสอบ' : ''}`;
    case 'REPLY':
      return 'มีคำตอบใหม่ในกระทู้ของคุณ';
    case 'ANUMODANA':
      return `มีคนอนุโมทนา${it}ของคุณ`;
  }
}

/** The letter in the circle beside a name: the first letter of ชื่อที่แสดง. */
export const initial = (name: string) => Array.from(name.match(/\p{L}/u)?.[0] ?? name)[0] ?? '';
