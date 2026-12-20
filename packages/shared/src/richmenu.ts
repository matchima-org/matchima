/**
 * LINE rich menus (boards MC-RM-Visitor, MC-RM-Member, UI-RM-Sangha): 2500×1686, 3 columns × 2 rows.
 * One definition drives both the image (`pnpm richmenu:build`) and the tap areas (`pnpm richmenu:deploy`).
 * `path` is appended to RICHMENU_BASE_URL (the public site).
 *
 * - visitor: LINE default for everyone (no sign-in needed)
 * - member: linked per user once they finish sign-up (consent recorded), unless they hold a temple role
 * - sangha: linked per user when a temple role is granted (identity approved); always wins over member
 *
 * Nothing here talks to LINE. Deploying is a manual owner step (`pnpm richmenu:deploy`, real token needed).
 */
export const RICHMENU_SIZE = { width: 2500, height: 1686 } as const;

export interface RichMenuTile {
  title: string;
  sub: string;
  icon:
    | 'heart'
    | 'clock'
    | 'search'
    | 'list'
    | 'shield'
    | 'settings'
    | 'document'
    | 'check-circle'
    | 'home'
    | 'book'
    | 'lotus'
    | 'scroll'
    | 'chat'
    | 'user';
  path: string;
  col: number;
  row: number;
  span?: number;
  primary?: boolean;
}

export type RichMenuKey = 'visitor' | 'member' | 'sangha';

export interface RichMenuDef {
  key: RichMenuKey;
  name: string;
  chatBarText: string;
  tiles: RichMenuTile[];
}

export const RICH_MENUS: RichMenuDef[] = [
  {
    key: 'visitor',
    name: 'matchima-visitor',
    chatBarText: 'เมนู',
    tiles: [
      { title: 'ปริยัติ', sub: 'เรียนธรรม', icon: 'book', path: '/pariyatti', col: 0, row: 0 },
      { title: 'ปฏิบัติ', sub: 'เริ่มฝึก', icon: 'lotus', path: '/patipatti', col: 1, row: 0 },
      { title: 'หอไตร', sub: 'อ่านพระไตรปิฎก', icon: 'scroll', path: '/knowledge', col: 2, row: 0 },
      { title: 'ถาม AI', sub: 'ตอบพร้อมเล่มและข้อ', icon: 'chat', path: '/ai', col: 0, row: 1 },
      { title: 'ร่วมบุญ', sub: 'รายการที่วัดแจ้ง', icon: 'heart', path: '/giving', col: 1, row: 1 },
      {
        // Board: "สมัคร / เข้าสู่ระบบ · เก็บที่คั่น". Same colour as the other tiles. The sub differs: bookmarks are
        // not built, so "เก็บที่คั่น" would promise a feature that does not exist (MO-8-2).
        title: 'สมัคร / เข้าสู่ระบบ',
        sub: 'สมัครด้วยบัญชี LINE',
        icon: 'user',
        path: '/login',
        col: 2,
        row: 1,
      },
    ],
  },
  {
    key: 'member',
    name: 'matchima-member',
    chatBarText: 'เมนู',
    tiles: [
      // Board: "อ่านต่อ · จากที่คั่นล่าสุด" and "เรียนต่อ · บทเรียนที่ค้างไว้". Bookmarks and progress are not
      // stored yet (MO-8-2), so these open the sections themselves.
      { title: 'หอไตร', sub: 'อ่านพระไตรปิฎก', icon: 'scroll', path: '/knowledge', col: 0, row: 0 },
      { title: 'ปริยัติ', sub: 'เรียนธรรม', icon: 'book', path: '/pariyatti', col: 1, row: 0 },
      { title: 'ถาม AI', sub: 'ตอบพร้อมเล่มและข้อ', icon: 'chat', path: '/ai', col: 2, row: 0 },
      { title: 'ร่วมบุญ', sub: 'รายการที่วัดแจ้ง', icon: 'heart', path: '/giving', col: 0, row: 1 },
      { title: 'บุญของฉัน', sub: 'ประวัติและหลักฐาน', icon: 'list', path: '/me/giving', col: 1, row: 1 },
      { title: 'ของฉัน', sub: 'บัญชี · การแจ้งเตือน', icon: 'user', path: '/me', col: 2, row: 1 },
    ],
  },
  {
    key: 'sangha',
    name: 'matchima-sangha',
    chatBarText: 'เมนูพระ / วัด',
    tiles: [
      {
        title: 'แจ้งความต้องการ',
        sub: 'ตรวจก่อนเผยแพร่',
        icon: 'document',
        path: '/liff/request',
        col: 0,
        row: 0,
        span: 2,
        primary: true,
      },
      {
        title: 'คำขอของฉัน',
        sub: 'ติดตามสถานะ',
        icon: 'check-circle',
        path: '/liff/requests',
        col: 2,
        row: 0,
      },
      { title: 'งานของวัด', sub: 'ไวยาวัจกร', icon: 'home', path: '/liff/temple', col: 0, row: 1 },
      {
        title: 'รับรองรายการ',
        sub: 'เจ้าอาวาส',
        icon: 'shield',
        path: '/liff/temple/endorse',
        col: 1,
        row: 1,
      },
      {
        title: 'ตั้งค่า',
        sub: 'วัด · สมาชิก',
        icon: 'settings',
        path: '/liff/temple/members',
        col: 2,
        row: 1,
      },
    ],
  },
];
/** Tap areas in LINE's coordinate space (whole pixels, tiles cover the image exactly). */
export function richMenuAreas(def: RichMenuDef, baseUrl: string) {
  const cw = RICHMENU_SIZE.width / 3;
  const rh = RICHMENU_SIZE.height / 2;
  return def.tiles.map((t) => {
    const x = Math.round(t.col * cw);
    const y = Math.round(t.row * rh);
    return {
      bounds: {
        x,
        y,
        width: Math.round((t.col + (t.span ?? 1)) * cw) - x,
        height: Math.round((t.row + 1) * rh) - y,
      },
      action: {
        type: 'uri' as const,
        label: t.title.slice(0, 20),
        uri: `${baseUrl.replace(/\/$/, '')}${t.path}`,
      },
    };
  });
}
