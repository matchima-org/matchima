/**
 * Words that must never reach a page users see (work order §3 + §7 acceptance):
 * ARNON branding, arnon.site accounts, "coming soon" wording (hide instead), real teacher names, // banned-words: allow (this gate's own list)
 * and institution names (University / สถาบัน / วิทยาลัย / Academy).
 * `arnon.online` is allowed: the corpus source must be named on every item (work order §3).
 * Checked statically over the source (forbidden-words.test.ts) and on rendered pages (e2e/site-shell.spec.ts).
 * The teacher list is a starting set; the PO can extend it (DECISIONS MO-1-5).
 */
export const FORBIDDEN_PATTERNS: { label: string; re: RegExp }[] = [
  { label: 'ARNON', re: /ARNON/ },
  { label: 'arnon.site', re: /arnon\.site/i },
  { label: 'arnon.world', re: /arnon\.world/i },
  { label: 'เร็ว ๆ นี้', re: /เร็ว\s*ๆ\s*นี้/ }, // banned-words: allow (this gate's own list)
  { label: 'coming soon', re: /coming\s*soon/i }, // banned-words: allow (this gate's own list)
  { label: 'University', re: /\bUniversity\b/i },
  { label: 'Academy', re: /\bAcademy\b/i },
  { label: 'วิทยาลัย', re: /วิทยาลัย/ },
  { label: 'สถาบัน', re: /สถาบัน/ },
  {
    label: 'teacher name',
    re: /พุทธทาส|ปยุตฺ?โต|หลวงพ่อชา|หลวงปู่มั่น|หลวงพ่อพุธ|ชยสาโร|ปราโมทย์ ปาโมชฺ?โช|หลวงพ่อเทียน|ไพศาล วิสาโล|ญาณสังวร|Ajahn Chah|Buddhadasa|Payutto|Jayasaro/i,
  },
];

export function findForbidden(text: string): string[] {
  return FORBIDDEN_PATTERNS.filter((p) => p.re.test(text)).map((p) => p.label);
}
