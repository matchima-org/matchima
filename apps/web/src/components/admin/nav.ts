import { boardEnabled, liveEnabled } from '@matchima/shared';

/**
 * Unified /admin sidebar (boards UI-A1…A5, MC-Admin-*): one menu for learning, giving and system.
 * Each group lists only pages that exist (work order: hide what is not built).
 */
export type AdminKey =
  | 'texts'
  | 'courses'
  | 'ai'
  | 'board'
  | 'live'
  | 'queue'
  | 'identities'
  | 'slips'
  | 'overdue'
  | 'reports'
  | 'stats'
  | 'members'
  | 'audit';
export type AdminRole = 'VERIFIER' | 'BOARD_MODERATOR';
type NavItem = [href: string, label: string, key: AdminKey];
export interface NavGroup {
  group: string;
  items: NavItem[];
}

const ADMIN_NAV: NavGroup[] = [
  {
    group: 'เรียนธรรม',
    items: [
      ['/admin/texts', 'ฉบับและสิทธิ์', 'texts'],
      ['/admin/courses', 'หลักสูตรและบทเรียน', 'courses'],
      ['/admin/ai', 'ถาม AI', 'ai'],
      ['/admin/board', 'ลานสนทนา', 'board'],
      ['/admin/live', 'ห้องสนทนาสด', 'live'],
    ],
  },
  {
    group: 'ร่วมบุญ',
    items: [
      ['/admin/giving', 'คิวตรวจสอบ', 'queue'],
      ['/admin/giving/identity', 'วัดและตัวตนพระ', 'identities'],
      ['/admin/giving/slips', 'ยืนยันยอด / สลิป', 'slips'],
      ['/admin/giving/overdue', 'วัดค้างหลักฐาน', 'overdue'],
      ['/admin/giving/reports', 'รายงานปัญหา', 'reports'],
      ['/admin/giving/stats', 'ตัวชี้วัด', 'stats'],
    ],
  },
  {
    group: 'ระบบ',
    items: [
      ['/admin/members', 'สมาชิกและคำขอข้อมูล', 'members'],
      ['/admin/audit', 'Audit Log', 'audit'],
    ],
  },
];

/** Pages of the moderators of ปฏิเวธ, each behind its own switch. */
const OPEN: Partial<Record<AdminKey, () => boolean>> = { board: boardEnabled, live: liveEnabled };

/**
 * What this person's roles open. ลานสนทนา and ห้องสนทนาสด have their own moderators (owner decision 3): a Verifier does
 * not get them with their role, a moderator gets nothing else, and with the switch off nobody gets the page.
 */
export const adminNav = (roles: readonly string[]): NavGroup[] =>
  ADMIN_NAV.map((g) => ({
    ...g,
    items: g.items.filter(([, , key]) => {
      const on = OPEN[key];
      return on ? on() && roles.includes('BOARD_MODERATOR') : roles.includes('VERIFIER');
    }),
  })).filter((g) => g.items.length > 0);

/** First page of a person's roles: where they go when a page is not for them. */
export const adminHome = (roles: readonly string[]) =>
  roles.includes('VERIFIER')
    ? '/admin/giving'
    : (adminNav(roles)[0]?.items[0]?.[0] ?? '/admin/login');
