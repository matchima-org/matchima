import {
  boardNoticeText,
  formatBaht,
  liveCancelledText,
  type BoardNoticeKind,
  type BoardPostKind,
} from '@matchima/shared';

/**
 * LINE message copy (Thai). Wording rules (docs/design-system/README.md):
 * - donors ร่วมบุญ, thanked with อนุโมทนาบุญ; polite particles in LINE messages
 * - messages to monks/abbots never say "ขอเงิน" / "ขอบริจาค"; money always goes เข้าบัญชีวัด (or the partner foundation)
 * - no tax claims here (C7 is shown on the Need page only when the receiver is e-Donation enrolled)
 * - no health details: only the public title of a Need
 * - ลานสนทนา: fixed text only (no title, no reason, no names); the member reads the rest on the site
 * - ห้องสนทนาสด: the room's public title, which the team wrote; no names
 */
export interface Links {
  web: string;
  liff: string;
}

export type NotificationPayload =
  | { template: 'need.approved'; needId: string; title: string }
  | { template: 'need.changes_requested'; needId: string; title: string; note: string | null }
  | { template: 'need.rejected'; needId: string; title: string; note: string | null }
  | { template: 'need.endorse_request'; needId: string; title: string }
  | {
      template: 'donation.confirmed';
      needId: string;
      title: string;
      amountSatang: number;
      receiverName: string;
    }
  | { template: 'slip.rejected'; needId: string; title: string }
  | {
      template: 'need.funded.sangha';
      needId: string;
      title: string;
      proofDays: number;
      material: boolean;
    }
  | { template: 'need.funded.donor'; needId: string; title: string; proofDays: number }
  | {
      template: 'need.expired.sangha';
      needId: string;
      title: string;
      raisedSatang: number;
      targetSatang: number;
      proofDays: number;
    }
  | { template: 'proof.due'; needId: string; title: string; daysLeft: number }
  | { template: 'proof.overdue'; needId: string; title: string }
  | { template: 'proof.changes_requested'; needId: string; title: string; note: string }
  | { template: 'need.closed.donor'; needId: string; title: string }
  | { template: 'need.closed.sangha'; needId: string; title: string }
  | { template: 'identity.approved'; templeName: string }
  | {
      template: 'board.notice';
      kind: Exclude<BoardNoticeKind, 'ANUMODANA'>;
      post: BoardPostKind;
      temporary: boolean;
    }
  | { template: 'live.opened'; roomId: string; title: string }
  | { template: 'live.cancelled'; roomId: string; title: string; startsAt: string }
  | { template: 'richmenu.sangha' }
  | { template: 'richmenu.member' };

export type TemplateName = NotificationPayload['template'];

/** Templates read by monks, abbots or stewards (Vinaya-sensitive wording, checked by tests). */
export const SANGHA_TEMPLATES: readonly TemplateName[] = [
  'need.approved',
  'need.changes_requested',
  'need.rejected',
  'need.endorse_request',
  'need.funded.sangha',
  'need.expired.sangha',
  'proof.due',
  'proof.overdue',
  'proof.changes_requested',
  'need.closed.sangha',
  'identity.approved',
];

const q = (t: string) => `“${t}”`;

/** Text for a push message; null for non-text operations (rich menu link). */
export function render(p: NotificationPayload, l: Links): string | null {
  switch (p.template) {
    case 'need.approved':
      return `รายการ ${q(p.title)} ผ่านการตรวจสอบและเผยแพร่แล้วครับ\nติดตามรายการ: ${l.liff}/requests`;
    case 'need.changes_requested':
      return `รายการ ${q(p.title)} ต้องแก้ไขเพิ่มเติมก่อนเผยแพร่ครับ${p.note ? `\nหมายเหตุจากทีมตรวจสอบ: ${p.note}` : ''}\nแก้ไขได้ที่: ${l.liff}/requests`;
    case 'need.rejected':
      return `รายการ ${q(p.title)} ไม่ผ่านการตรวจสอบครับ${p.note ? `\nเหตุผล: ${p.note}` : ''}\nสอบถามทีมงานได้ที่: ${l.web}/contact`;
    case 'need.endorse_request':
      return `มีรายการแจ้งความต้องการรอการรับรองครับ\n${q(p.title)}\nเปิดดูและรับรอง: ${l.liff}/temple/endorse`;
    case 'donation.confirmed':
      return `อนุโมทนาบุญครับ\nยืนยันยอดร่วมบุญ ${formatBaht(p.amountSatang)} บาท สำหรับ ${q(p.title)} แล้ว\nยอดนี้เข้าบัญชี ${p.receiverName} โดยตรง\nติดตามผล: ${l.web}/me/giving`;
    case 'slip.rejected':
      return `สลิปสำหรับ ${q(p.title)} ตรวจสอบไม่ผ่าน จึงยังไม่นับยอดครับ\nหากมีข้อสงสัย ติดต่อทีมงานได้ที่: ${l.web}/contact`;
    case 'need.funded.sangha':
      return `รายการ ${q(p.title)} ได้รับยอดร่วมบุญครบแล้วครับ ยอดเข้าบัญชีวัดโดยตรง\nกรุณาส่งใบเสร็จ${p.material ? 'และรูปการส่งมอบ' : ''}ภายใน ${p.proofDays} วัน\nส่งหลักฐาน: ${l.liff}/temple/proof/${p.needId}`;
    case 'need.funded.donor':
      return `${q(p.title)} ได้รับยอดร่วมบุญครบแล้วครับ อนุโมทนาบุญ\nวัดจะส่งหลักฐานภายใน ${p.proofDays} วัน และเราจะแจ้งผลให้ทราบ\nดูรายการ: ${l.web}/giving/needs/${p.needId}`;
    case 'need.expired.sangha':
      return p.raisedSatang > 0
        ? `รายการ ${q(p.title)} ครบกำหนดแล้วครับ ได้ยอดร่วมบุญ ${formatBaht(p.raisedSatang)} จาก ${formatBaht(p.targetSatang)} บาท\nกรุณาส่งหลักฐานการใช้ยอดภายใน ${p.proofDays} วัน\nส่งหลักฐาน: ${l.liff}/temple/proof/${p.needId}`
        : `รายการ ${q(p.title)} ครบกำหนดแล้วครับ ยังไม่มียอดร่วมบุญ\nแจ้งความต้องการใหม่ได้ที่: ${l.liff}/requests`;
    case 'proof.due':
      return `อีก ${p.daysLeft} วัน ครบกำหนดส่งหลักฐานสำหรับ ${q(p.title)} ครับ\nส่งหลักฐาน: ${l.liff}/temple/proof/${p.needId}`;
    case 'proof.overdue':
      return `เลยกำหนดส่งหลักฐานสำหรับ ${q(p.title)} แล้วครับ ระหว่างนี้วัดยังแจ้งความต้องการใหม่ไม่ได้\nส่งหลักฐาน: ${l.liff}/temple/proof/${p.needId}`;
    case 'proof.changes_requested':
      return `หลักฐานของ ${q(p.title)} ต้องแก้ไขเพิ่มเติมครับ\nหมายเหตุจากทีมตรวจสอบ: ${p.note}\nส่งหลักฐานอีกครั้ง: ${l.liff}/temple/proof/${p.needId}`;
    case 'need.closed.donor':
      return `รายงานผล: ${q(p.title)}\nวัดส่งหลักฐานแล้ว และทีมตรวจสอบยืนยันเรียบร้อยครับ อนุโมทนาบุญ\nดูใบเสร็จและรูป: ${l.web}/giving/needs/${p.needId}`;
    case 'need.closed.sangha':
      return `รายการ ${q(p.title)} ปิดเรียบร้อยแล้วครับ ทีมตรวจสอบยืนยันหลักฐานแล้ว และแจ้งผู้ร่วมบุญทุกท่านแล้ว`;
    case 'identity.approved':
      return `ยืนยันตัวตนกับ ${p.templeName} เรียบร้อยแล้วครับ\nเมนูใน LINE จะเปลี่ยนเป็นเมนูของวัด\nเปิดดู: ${l.liff}`;
    case 'board.notice':
      return `ลานสนทนา: ${boardNoticeText(p.kind, p.post, p.temporary)}\nเปิดดู: ${l.web}/me/board?tab=notices`;
    case 'live.opened':
      return `ห้องสนทนาสดที่คุณขอให้เตือนเปิดแล้ว ${q(p.title)}\nเข้าฟัง: ${l.web}/pativedha/live/${p.roomId}`;
    // The PO's sentence, word for word, and nothing after it: the room has no page to go to any more.
    case 'live.cancelled':
      return liveCancelledText(p.title, p.startsAt);
    case 'richmenu.sangha':
    case 'richmenu.member':
      return null;
  }
}
