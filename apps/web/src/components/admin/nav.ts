import { boardEnabled } from '@matchima/shared';

/**
 * Unified /admin sidebar (boards UI-A1…A5, MC-Admin-*): one menu for learning, giving and system.
 * Each group lists only pages that exist (work order: hide what is not built).
 */
export type AdminKey =
  | 'texts'
  | 'courses'
  | 'ai'
  | 'board'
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

/**
 * What this person's roles open. ลานสนทนา has its own moderators (owner decision 3): a Verifier does not get it with
 * their role, a moderator gets nothing else, and with BOARD_ENABLED off nobody gets it.
 */
export const adminNav = (roles: readonly string[]): NavGroup[] =>
  ADMIN_NAV.map((g) => ({
    ...g,
    items: g.items.filter(([, , key]) =>
      key === 'board'
        ? boardEnabled() && roles.includes('BOARD_MODERATOR')
        : roles.includes('VERIFIER'),
    ),
  })).filter((g) => g.items.length > 0);

/** First page of a person's roles: where they go when a page is not for them. */
export const adminHome = (roles: readonly string[]) =>
  adminNav(roles).length === 0
    ? '/admin/login'
    : roles.includes('VERIFIER')
      ? '/admin/giving'
      : '/admin/board';
