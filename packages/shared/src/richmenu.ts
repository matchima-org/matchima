/**
 * LINE rich menus (UI-RM-Lay, UI-RM-Sangha): 2500×1686, 3 columns × 2 rows.
 * One definition drives both the image (`pnpm richmenu:build`) and the tap areas (`pnpm richmenu:deploy`).
 * `path` is relative to the LIFF app (…/liff) or the public site when it starts with "/" and `site` is true.
 */
export const RICHMENU_SIZE = { width: 2500, height: 1686 } as const;

export interface RichMenuTile {
  title: string;
  sub: string;
  icon: 'heart' | 'clock' | 'search' | 'list' | 'shield' | 'settings' | 'plus' | 'check' | 'temple';
  path: string;
  col: number;
  row: number;
  span?: number;
  primary?: boolean;
}

export interface RichMenuDef {
  key: 'lay' | 'sangha';
  name: string;
  chatBarText: string;
  tiles: RichMenuTile[];
}

export const RICH_MENUS: RichMenuDef[] = [
  {
    key: 'lay',
    name: 'matchima-lay',
    chatBarText: 'เมนูญาติโยม',
    tiles: [
      { title: 'ทำบุญ', sub: 'เลือกหมวด', icon: 'heart', path: '/liff/merit', col: 0, row: 0 },
      {
        title: 'เร่งด่วน',
        sub: 'ใกล้ครบกำหนด',
        icon: 'clock',
        path: '/giving/needs?closingSoon=true',
        col: 1,
        row: 0,
      },
      {
        title: 'ค้นหาวัด',
        sub: 'จังหวัด · ชื่อวัด',
        icon: 'search',
        path: '/giving/temples',
        col: 2,
        row: 0,
      },
      { title: 'บุญของฉัน', sub: 'ประวัติ · รายงาน', icon: 'list', path: '/me/giving', col: 0, row: 1 },
      {
        title: 'ความโปร่งใส',
        sub: 'ตรวจสอบอย่างไร',
        icon: 'shield',
        path: '/giving/transparency',
        col: 1,
        row: 1,
      },
      { title: 'ตั้งค่า', sub: 'เปลี่ยนบทบาท', icon: 'settings', path: '/liff/role', col: 2, row: 1 },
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
        icon: 'plus',
        path: '/liff/request',
        col: 0,
        row: 0,
        span: 2,
        primary: true,
      },
      {
        title: 'คำขอของฉัน',
        sub: 'ติดตามสถานะ',
        icon: 'list',
        path: '/liff/requests',
        col: 2,
        row: 0,
      },
      { title: 'งานของวัด', sub: 'ไวยาวัจกร', icon: 'temple', path: '/liff/temple', col: 0, row: 1 },
      {
        title: 'รับรองรายการ',
        sub: 'เจ้าอาวาส',
        icon: 'check',
        path: '/liff/temple/endorse',
        col: 1,
        row: 1,
      },
      {
        title: 'ตั้งค่าวัด',
        sub: 'สมาชิก',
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
