/**
 * What is still missing before Matchima.org can open, read from the code (PO 2026-12-25, order ก9). `renderGoLive` gives
 * the text of docs/GO_LIVE.md; scripts/go-live-check.mjs writes it, and apps/web/src/lib/go-live.test.ts fails when the
 * file or one of the tables below no longer fits the code.
 *
 * The blanks, the hidden parts and the stand-ins are found by reading the source. Who has to deliver each of them cannot
 * be read there, so the tables say it. A new blank without a row, or a row whose blank is gone, stops the script.
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

export const WHO = ['เจ้าของ', 'ทนาย', 'มูลนิธิ', 'ผู้จัดทำเนื้อหา'];
const [OWNER, LAWYER, FOUNDATION, AUTHOR] = WHO;

const WEB = 'apps/web/src/';
const SHARED = 'packages/shared/src/';

/** [file, key (a last * stands for the rest), who, where a reader meets it] */
export const BLANKS = [
  [`${WEB}i18n/th-site.ts`, 'PLACEHOLDER.date', OWNER, '/changelog'],
  [`${WEB}i18n/th-site.ts`, 'site.changelog.*', OWNER, '/changelog'],
  [`${WEB}i18n/th-site.ts`, 'site.legal.updated', OWNER, '/privacy /terms'],
  [`${WEB}i18n/th-account.ts`, 'account.notify.*', OWNER, '/welcome /me/account'],
  [`${WEB}i18n/th.ts`, 'th.about.fee', OWNER, '/giving/transparency'],
  [`${WEB}i18n/th-board.ts`, 'board.admin.lead', OWNER, '/admin/board'],

  [`${WEB}i18n/th-site.ts`, 'PLACEHOLDER.lawyer', LAWYER, 'ค่ากลาง ยังไม่มีหน้าใดใช้'],
  [`${WEB}i18n/th-site.ts`, 'site.legal.privacySections.*', LAWYER, '/privacy'],
  [`${WEB}i18n/th-site.ts`, 'site.legal.termsSections.*', LAWYER, '/terms'],
  [`${WEB}i18n/th-account.ts`, 'account.signup.consents.*', LAWYER, '/signup'],
  [`${WEB}i18n/th-account.ts`, 'account.acc.*', LAWYER, '/me/account'],
  [`${WEB}i18n/th-admin-learn.ts`, 'adminLearn.members.due', LAWYER, '/admin/members'],
  [`${WEB}i18n/th.ts`, 'th.give.eDonationNote', LAWYER, '/giving/needs/[id]/give'],
  [`${WEB}i18n/th.ts`, 'th.mine.footnote', LAWYER, '/me/giving'],
  [`${WEB}i18n/th-support.ts`, 'supportCopy.receiptTerms', LAWYER, '/support'],
  [`${WEB}i18n/th-board.ts`, 'board.admin.checklist', LAWYER, '/admin/board'],
  [`${SHARED}board.ts`, 'BOARD_TEXTS.*', LAWYER, 'ลานสนทนา'],
  [`${SHARED}live.ts`, 'LIVE_TEXTS.*', LAWYER, 'ห้องสนทนาสด'],

  [`${WEB}i18n/th-site.ts`, 'PLACEHOLDER.foundation', FOUNDATION, 'ท้ายเว็บทุกหน้า'],
  [`${WEB}i18n/th-site.ts`, 'PLACEHOLDER.email', FOUNDATION, 'ท้ายเว็บทุกหน้า /about /contact'],
  [`${WEB}i18n/th-site.ts`, 'site.legal.contact', FOUNDATION, '/privacy /terms'],
  [`${WEB}i18n/th-support.ts`, 'supportCopy.lead', FOUNDATION, '/support'],
  [`${WEB}i18n/th-support.ts`, 'supportCopy.qr', FOUNDATION, '/support'],
  [`${WEB}i18n/th-support.ts`, 'supportCopy.done.body', FOUNDATION, '/support'],
  [`${WEB}lib/support-account.ts`, 'FOUNDATION_ACCOUNT.*', FOUNDATION, '/support'],
  [`${WEB}i18n/th-live.ts`, 'live.how.body', FOUNDATION, '/pativedha/live'],
  [`${WEB}i18n/th-live.ts`, 'live.admin.form.note', FOUNDATION, '/admin/live'],
  [`${WEB}i18n/th-live.ts`, 'live.admin.hosts.note', FOUNDATION, '/admin/live'],

  [`${WEB}i18n/th-site.ts`, 'site.about.reviewBlank', AUTHOR, '/about'],
  [`${WEB}i18n/th-learn.ts`, 'learn.blank', AUTHOR, 'หน้าปริยัติ ปฏิบัติ ปฏิเวธ'],
  [`${WEB}i18n/th-learn.ts`, 'learn.cite', AUTHOR, 'หน้าปริยัติ ปฏิบัติ'],
  [`${WEB}i18n/th-learn.ts`, 'learn.patipatti.*', AUTHOR, 'หน้าปฏิบัติ'],
  [`${WEB}i18n/th-learn.ts`, 'learn.safety.*', AUTHOR, '/patipatti/safety (ผู้เชี่ยวชาญตรวจ)'],
  [`${WEB}i18n/th-learn.ts`, 'learn.pativedha.*', AUTHOR, '/pativedha'],
  [`${WEB}lib/learning.ts`, '*', AUTHOR, 'หน้าปริยัติ ปฏิบัติ'],
  [`${WEB}components/learn/learn-page.tsx`, '*', AUTHOR, 'หน้าปฏิบัติ'],
  [`${WEB}app/patipatti/course/[id]/page.tsx`, '*', AUTHOR, '/patipatti/course/[id]'],
  [`${WEB}i18n/th-knowledge.ts`, 'knowledge.dict.*', AUTHOR, '/knowledge/dict'],
  [`${WEB}i18n/th-knowledge.ts`, 'knowledge.sources.*', AUTHOR, '/knowledge/sources'],
];

/** Brackets that are not waiting for anyone: what a field shows while it is empty, and names of a text not found. */
export const NOT_BLANKS = [
  [`${WEB}i18n/th-board.ts`, 'board.suttaUnknown'],
  [`${WEB}i18n/th-board.ts`, 'board.form.headingHint'],
  [`${WEB}i18n/th-board.ts`, 'board.form.textHint'],
  [`${WEB}i18n/th-board.ts`, 'board.report.detail'],
  [`${WEB}i18n/th-live.ts`, 'live.admin.form.titleHint'],
  [`${WEB}i18n/th-live.ts`, 'live.admin.form.tagHint'],
  [`${WEB}i18n/th-live.ts`, 'live.admin.find.hint'],
];

/** The sample texts of the stand-ins: they leave the site with the stand-in itself (table STAND_INS). */
const SAMPLES = [`${WEB}lib/corpus/fake.ts`, `${WEB}lib/ask/fake.ts`];

/** SECTIONS of lib/visibility.ts: what the part is, who opens it, and what it waits for. */
export const HIDDEN = {
  'knowledge.mahayana': ['หอไตร · มหายาน', AUTHOR, 'ฉบับที่ตรวจสิทธิ์แล้ว'],
  'knowledge.vajrayana': ['หอไตร · วัชรยาน', AUTHOR, 'ฉบับที่ตรวจสิทธิ์แล้ว'],
  'lang.en': ['หน้าแรกภาษาอังกฤษ', AUTHOR, 'คำแปลที่ตรวจแล้ว'],
  'lang.zh': ['หน้าแรกภาษาจีน', AUTHOR, 'คำแปลที่ตรวจแล้ว'],
  'home.scriptureQuote': ['ข้อความจากพระไตรปิฎกในหน้าแรก', AUTHOR, 'ข้อความที่เลือกและตรวจสิทธิ์แล้ว'],
  'learn.member': ['ความก้าวหน้า แบบฝึก และวาทะปริยัติ', OWNER, 'ระบบเก็บข้อมูลยังไม่สร้าง และเนื้อหาบทเรียน'],
  'practice.log': ['บันทึกการภาวนา', OWNER, 'ระบบเก็บข้อมูลยังไม่สร้าง'],
  'ask.history': ['ประวัติถาม AI', OWNER, 'ระบบเก็บข้อมูลยังไม่สร้าง'],
};

const AT_START = 'ไม่ยอมเริ่มระบบ';
const WHEN_ASKED = 'ระบบเริ่มได้ แต่ปฏิเสธเมื่อถูกเรียกใช้';
/** Every stand-in: its class, what it stands for, what has to come instead, who decides, and how production refuses it. */
export const STAND_INS = {
  FakeAuthProvider: [
    'เข้าสู่ระบบ',
    'LINE Login (`AUTH_PROVIDER=line` มีโค้ดแล้ว) ต้องมี channel และ LIFF',
    OWNER,
    AT_START,
  ],
  FakeNotifier: [
    'ส่งข้อความ LINE',
    'LINE Messaging API (`NOTIFIER=line` มีโค้ดแล้ว) ต้องมี channel ของ OA',
    OWNER,
    `${AT_START} (ยกเว้น SITE_MODE=preview)`,
  ],
  MemoryStorageDriver: [
    'ที่เก็บไฟล์',
    'ที่เก็บแบบ S3 (`STORAGE_DRIVER=s3` มีโค้ดแล้ว) ต้องเลือกผู้ให้บริการ (MO-9-3)',
    OWNER,
    AT_START,
  ],
  FakeSlipVerifier: ['อ่านสลิป', 'ยังไม่มีโค้ดของจริง ต้องเลือกผู้ให้บริการก่อน (P11-4)', OWNER, WHEN_ASKED],
  FakeAudioProvider: [
    'ระบบเสียงของห้องสนทนาสด',
    'LiveKit (`LIVE_AUDIO_PROVIDER=livekit` มีโค้ดแล้ว) ต้องมีเครื่องแม่ข่าย (docs/DEPLOY.md §8)',
    OWNER,
    `${AT_START}เมื่อเปิดสวิตช์`,
  ],
  FakeCorpusConnector: [
    'คลังพระไตรปิฎก',
    'arnon.online (`CORPUS_PROVIDER=arnon` มีโค้ดแล้ว)',
    OWNER,
    `${WHEN_ASKED} (ยกเว้น SITE_MODE=preview)`,
  ],
  FakeSearchProvider: [
    'ค้นหา',
    'ตามคลังพระไตรปิฎก ไม่มีค่าตั้งแยก',
    OWNER,
    `${WHEN_ASKED} (ยกเว้น SITE_MODE=preview)`,
  ],
  FakeAskProvider: [
    'ถาม AI',
    'ยังไม่มีโค้ดของจริง ต้องเลือกผู้ให้บริการและงบก่อน (MO-6-1)',
    OWNER,
    `${WHEN_ASKED} (ยกเว้น SITE_MODE=preview)`,
  ],
  FakeSupportReceiver: [
    'รับสลิปของ /support',
    'ยังไม่มีโค้ดของจริง ต้องมีบัญชีและผู้ตรวจของมูลนิธิ (MO-8-3)',
    FOUNDATION,
    WHEN_ASKED,
  ],
};
/** A stand-in for tests alone: no page and no start of the app can reach it. */
const TEST_ONLY = ['FakeClock'];

/** The names each switch needs, per app. Names only: the numbers and keys are the owner's (docs/DEPLOY.md). */
export const SWITCHES = [
  {
    name: 'SITE_MODE=live',
    opens: 'ทั้งเว็บ: บัญชี ร่วมบุญ หลังบ้าน',
    api: [
      'DATABASE_URL',
      'JWT_SECRET',
      'ADMIN_JWT_SECRET',
      'WEB_ORIGIN',
      'AUTH_PROVIDER',
      'LINE_LOGIN_CHANNEL_ID',
      'NOTIFIER',
      'LINE_CHANNEL_ACCESS_TOKEN',
      'LIFF_URL',
      'RICHMENU_MEMBER_ID',
      'RICHMENU_SANGHA_ID',
      'STORAGE_DRIVER',
      'S3_ENDPOINT',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
      'S3_PUBLIC_BASE_URL',
      'JOBS_ENABLED',
    ],
    web: [
      'API_URL',
      'NEXT_PUBLIC_SITE_URL',
      'NEXT_PUBLIC_AUTH_MODE',
      'NEXT_PUBLIC_LIFF_ID',
      'NEXT_PUBLIC_LINE_OA_URL',
      'CORPUS_PROVIDER',
      'KNOWLEDGE_API_URL',
    ],
    who: [OWNER, LAWYER],
  },
  {
    name: 'BOARD_ENABLED=true',
    opens: 'ลานสนทนา',
    api: [
      'BOARD_IMAGE_MAX_COUNT',
      'BOARD_IMAGE_MAX_MB',
      'BOARD_AUDIO_MAX_MINUTES',
      'BOARD_AUDIO_MAX_MB',
      'BOARD_VIDEO_HOSTS',
      'BOARD_READER_DELAY_HOURS',
    ],
    web: [],
    who: [OWNER, LAWYER, FOUNDATION],
  },
  {
    name: 'LIVE_ENABLED=true',
    opens: 'ห้องสนทนาสด',
    api: [
      'LIVE_AUDIO_PROVIDER',
      'LIVEKIT_URL',
      'LIVEKIT_API_KEY',
      'LIVEKIT_API_SECRET',
      'LIVE_HOST_GRACE_SECONDS',
      'LIVE_ROOM_MAX_LISTENERS',
      'JOBS_ENABLED',
    ],
    web: ['LIVEKIT_URL'],
    who: [OWNER, LAWYER, FOUNDATION],
  },
  {
    name: 'SUPPORT_ENABLED=true',
    opens: 'สนับสนุน Matchima.org (web เท่านั้น)',
    api: [],
    web: [],
    who: [FOUNDATION, LAWYER, OWNER],
  },
];

const ROOTS = ['apps/api/src', 'apps/web/src', 'packages/shared/src'];
const BLANK = /\[[^[\]]*[\u0E01-\u0E5B][^[\]]*\]/g;
const DRAFT = /^v0-draft/;

function sources(root) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(rel);
      else if (/\.tsx?$/.test(e.name) && !/\.(test|spec|d)\.tsx?$/.test(e.name)) out.push(rel);
    }
  };
  ROOTS.forEach(walk);
  return out.sort();
}

const parse = (root, file) =>
  ts.createSourceFile(
    file,
    fs.readFileSync(path.join(root, file), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

/** The words of a literal or of an element, with … for each part that is filled in later; null for any other node. */
function wordsOf(n) {
  if (ts.isStringLiteralLike(n)) return n.text;
  if (ts.isTemplateExpression(n))
    return n.head.text + n.templateSpans.map((s) => `…${s.literal.text}`).join('');
  if (ts.isJsxElement(n) || ts.isJsxFragment(n))
    return n.children.map((c) => (ts.isJsxText(c) ? c.text : '…')).join('');
  return null;
}

/** Where a node stands in its file: the names around it, as in `site.legal.updated`. */
function keyOf(n, sf) {
  const key = [];
  for (let child = n, p = n.parent; p; child = p, p = p.parent) {
    if (ts.isArrayLiteralExpression(p)) key.unshift(String(p.elements.indexOf(child)));
    else if (
      (ts.isPropertyAssignment(p) ||
        ts.isVariableDeclaration(p) ||
        ts.isFunctionDeclaration(p) ||
        ts.isMethodDeclaration(p)) &&
      p.name
    )
      key.unshift(p.name.getText(sf).replace(/['"]/g, ''));
  }
  return key.join('.');
}

const fits = (pattern, key) =>
  pattern.endsWith('*') ? key.startsWith(pattern.slice(0, -1)) : key === pattern;

/** Everything the code says: blanks, draft versions of consent texts, hidden parts and stand-ins. */
export function readCode(root) {
  const blanks = [];
  const drafts = [];
  const standIns = [];
  let sections = {};
  for (const file of sources(root)) {
    const sf = parse(root, file);
    const visit = (n) => {
      const words = wordsOf(n);
      const found = words?.match(BLANK);
      if (found && !SAMPLES.includes(file)) blanks.push({ file, key: keyOf(n, sf), text: found });
      if (words && DRAFT.test(words)) drafts.push({ file, key: keyOf(n, sf) });
      if (
        ts.isClassDeclaration(n) &&
        n.heritageClauses &&
        /^(Fake|Memory)/.test(n.name?.text ?? '')
      )
        if (n.heritageClauses.some((h) => h.token === ts.SyntaxKind.ImplementsKeyword))
          standIns.push(n.name.text);
      if (ts.isVariableDeclaration(n) && n.name.getText(sf) === 'SECTIONS') {
        const o = ts.isAsExpression(n.initializer) ? n.initializer.expression : n.initializer;
        sections = Object.fromEntries(
          o.properties.map((p) => [p.name.text, p.initializer.kind === ts.SyntaxKind.TrueKeyword]),
        );
      }
      n.forEachChild(visit);
    };
    visit(sf);
  }
  return {
    blanks,
    drafts,
    sections,
    standIns: standIns.filter((x) => !TEST_ONLY.includes(x)).sort(),
  };
}

/** What the tables above do not say about the code, or say although it is gone. Empty = they fit. */
export function mismatches(code) {
  const out = [];
  const rows = [...BLANKS, ...NOT_BLANKS];
  for (const b of code.blanks) {
    const n = rows.filter(([f, k]) => f === b.file && fits(k, b.key)).length;
    if (n !== 1) out.push(`${b.file} · ${b.key} ${b.text.join(' ')}: ${n} rows, needs one`);
  }
  for (const [f, k] of rows)
    if (!code.blanks.some((b) => b.file === f && fits(k, b.key)))
      out.push(`${f} · ${k}: no such blank any more, take the row out`);
  const same = (what, table, found) => {
    for (const x of found) if (!table.includes(x)) out.push(`${what} ${x}: not in the table`);
    for (const x of table) if (!found.includes(x)) out.push(`${what} ${x}: gone from the code`);
  };
  same('hidden part', Object.keys(HIDDEN), Object.keys(code.sections));
  same('stand-in', Object.keys(STAND_INS), code.standIns);
  return out;
}

const table = (head, rows) =>
  [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
const names = (list) => (list.length ? list.map((x) => `\`${x}\``).join(' ') : 'ไม่มี');
const unique = (list) => [...new Set(list)];

/** docs/GO_LIVE.md. No dates and no line numbers, so it changes only when what is missing changes. */
export function renderGoLive(root) {
  const code = readCode(root);
  const wrong = mismatches(code);
  if (wrong.length) throw new Error(`scripts/go-live-lib.mjs:\n${wrong.join('\n')}`);

  const blankRows = (who) =>
    BLANKS.filter((r) => r[2] === who).map(([file, key, , where]) => {
      const found = code.blanks.filter((b) => b.file === file && fits(key, b.key));
      const text = unique(found.flatMap((b) => b.text)).map((x) => `\`${x}\``);
      return [text.join(' '), where, `\`${file}\` · \`${key}\``];
    });
  const hidden = Object.entries(HIDDEN).filter(([k]) => !code.sections[k]);

  const part = (who, i) => {
    const lines = [`## ${i + 1}. ${who}`, ''];
    lines.push('### ช่องว่างในข้อความที่ขึ้นเว็บ', '');
    lines.push(table(['ช่องว่าง', 'ขึ้นที่', 'แก้ที่'], blankRows(who)), '');
    if (who === LAWYER) {
      lines.push(
        'เมื่อใส่ถ้อยคำแล้ว ให้เปลี่ยนรุ่นของถ้อยคำที่ยังเป็นร่างด้วย: ' +
          code.drafts.map((d) => `\`${d.key}\` (\`${d.file}\`)`).join(' · '),
        '',
      );
    }
    const parts = hidden.filter(([, v]) => v[1] === who);
    if (parts.length)
      lines.push(
        '### ส่วนที่ซ่อนไว้ (`apps/web/src/lib/visibility.ts`)',
        '',
        table(
          ['ส่วน', 'รออะไร', 'ชื่อในโค้ด'],
          parts.map(([k, [what, , waits]]) => [what, waits, `\`${k}\``]),
        ),
        '',
      );
    const fakes = Object.entries(STAND_INS).filter(([, v]) => v[2] === who);
    if (fakes.length)
      lines.push(
        '### ตัวจำลองที่ต้องมีของจริงแทน',
        '',
        table(
          ['แทนอะไรอยู่', 'ต้องมีอะไรแทน', 'ถ้าใช้บนเว็บจริง', 'ชื่อในโค้ด'],
          fakes.map(([k, [what, instead, , refused]]) => [what, instead, refused, `\`${k}\``]),
        ),
        '',
      );
    const switches = SWITCHES.filter((s) => s.who.includes(who));
    if (who !== OWNER && switches.length)
      lines.push(`สวิตช์ที่รอ${who}: ${names(switches.map((s) => s.name))}`, '');
    return lines.join('\n');
  };

  return `${[
    '# สิ่งที่ยังขาดก่อนเปิดจริง',
    '',
    'ไฟล์นี้เขียนโดย `node scripts/go-live-check.mjs` จากโค้ด ห้ามแก้ด้วยมือ เทสต์จะล้มเมื่อไฟล์ไม่ตรงกับโค้ด',
    '(ผู้รับผิดชอบและที่ที่ข้อความขึ้น อยู่ในตารางของ `scripts/go-live-lib.mjs`)',
    '',
    `ช่องว่างที่เหลือ ${code.blanks.length - NOT_BLANKS.length} จุด · ส่วนที่ซ่อน ${hidden.length} ส่วน · ตัวจำลอง ${code.standIns.length} ตัว`,
    '',
    'ถ้อยคำของลานสนทนาและห้องสนทนาสดขึ้นเว็บเมื่อเปิดสวิตช์เท่านั้น ช่องว่างของสองส่วนนี้จึงไม่ขวางการเปิดส่วนอื่น',
    '',
    ...WHO.map(part),
    `## ${WHO.length + 1}. ค่า env ที่แต่ละสวิตช์ต้องมี`,
    '',
    'เฉพาะชื่อ ความหมายและช่วงของแต่ละค่าอยู่ใน `docs/DEPLOY.md` สวิตช์ของลานสนทนาและห้องสนทนาสดต้องตั้งเหมือนกันทั้ง api และ web',
    '',
    table(
      ['สวิตช์', 'เปิดอะไร', 'ค่าของ api', 'ค่าของ web', 'รอใครบ้าง'],
      SWITCHES.map((s) => [
        `\`${s.name}\``,
        s.opens,
        names(s.api),
        names(s.web),
        s.who.join(' · '),
      ]),
    ),
    '',
    'ค่าของ `BOARD_ENABLED` ที่เว้นว่างไว้จะซ่อนส่วนนั้น (รูป เสียง ลิงก์วิดีโอ) ไม่ทำให้ระบบไม่เริ่ม ค่าของ `LIVE_ENABLED` ต้องครบทุกค่า',
    '',
    '## ตรวจไฟล์ env ก่อนเริ่มระบบ',
    '',
    '```',
    'node scripts/go-live-check.mjs --api <ไฟล์ env ของ api> --web <ไฟล์ env ของ web>',
    '```',
    '',
    'บอกว่าถ้าเริ่มด้วยค่าชุดนี้จะติดข้อใด ด้วยฟังก์ชันชุดเดียวกับที่แอปใช้ตอนเริ่ม แสดงเฉพาะชื่อค่า ไม่แสดงค่า ไม่ต่อเครือข่าย และไม่เริ่มแอป',
  ].join('\n')}\n`;
}
