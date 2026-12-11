/**
 * Unified /admin sidebar (boards UI-A1…A5, MC-Admin-*): one menu for learning, giving and system.
 * Each group lists only pages that exist (work order: hide what is not built).
 */
export type AdminKey =
  | 'texts'
  | 'courses'
  | 'ai'
  | 'queue'
  | 'identities'
  | 'slips'
  | 'overdue'
  | 'reports'
  | 'stats'
  | 'members'
  | 'audit';

export const ADMIN_NAV: { group: string; items: [href: string, label: string, key: AdminKey][] }[] =
  [
    {
      group: 'เรียนธรรม',
      items: [
        ['/admin/texts', 'ฉบับและสิทธิ์', 'texts'],
        ['/admin/courses', 'หลักสูตรและบทเรียน', 'courses'],
        ['/admin/ai', 'ถาม AI', 'ai'],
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
