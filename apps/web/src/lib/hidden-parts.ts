import { SECTIONS, type SectionKey } from './visibility';

/**
 * What no page may carry while a part of the site is hidden: the words the site calls that part by, and the addresses
 * that lead to it (PO 2026-12-25, work order of that day, ก3: a page must not promise what is switched off).
 * A part is hidden by lib/visibility.ts (SECTIONS) or by its switch (BOARD_ENABLED, LIVE_ENABLED, SUPPORT_ENABLED).
 * Checked on every rendered page in e2e/site-shell.spec.ts; a new SECTIONS key must be listed here (hidden-parts.test.ts).
 */
export type SwitchKey = 'board' | 'live' | 'support';
export type PartKey = SectionKey | SwitchKey;

export const PART_TRACES: Record<PartKey, { words: RegExp[]; links: RegExp[] }> = {
  'knowledge.mahayana': { words: [/มหายาน/], links: [/^\/knowledge\/mahayana(\/|$)/] },
  'knowledge.vajrayana': { words: [/วัชรยาน/], links: [/^\/knowledge\/vajrayana(\/|$)/] },
  // the corpus has editions in other languages: a language name on a page says nothing about the site's own language
  'lang.en': { words: [], links: [/^\/en(\/|$)/] },
  'lang.zh': { words: [], links: [/^\/zh(\/|$)/] },
  'home.scriptureQuote': { words: [/ข้อความจากพระไตรปิฎก/], links: [] },
  // saved progress, exercises, วาทะปริยัติ
  'learn.member': {
    words: [/ความก้าวหน้า/, /แบบฝึก/, /วาทะ/, /ผู้ถามแย้งคือ AI/, /เรียนถึงบทไหน/, /เรียนบทไหนแล้ว/],
    links: [],
  },
  'practice.log': {
    words: [/บันทึกการภาวนา/, /คอร์ส และบันทึก/, /เข้าสู่ระบบเพื่อบันทึก/],
    links: [],
  },
  // "ไม่บันทึกประวัติ" and "ไม่เก็บประวัติ" (nothing is recorded) are facts about today, not a part of the site
  'ask.history': { words: [/ไม่มีประวัติ/, /เพื่อเก็บประวัติ/, /^\s*ประวัติ\s*$/m], links: [] },
  board: {
    words: [/ลานสนทนา/],
    links: [/^\/pativedha\/board(\/|$)/, /^\/me\/board(\/|$)/, /^\/admin\/board(\/|$)/],
  },
  live: {
    words: [/ห้องสนทนาสด/],
    links: [/^\/pativedha\/live(\/|$)/, /^\/admin\/live(\/|$)/],
  },
  support: { words: [/สนับสนุน Matchima\.org/], links: [/^\/support(\/|$)/] },
};

/** The parts lib/visibility.ts hides today. Switch-hidden parts are added by whoever knows the switches. */
export const hiddenSections = (sections: Record<SectionKey, boolean> = SECTIONS): SectionKey[] =>
  (Object.keys(sections) as SectionKey[]).filter((k) => !sections[k]);

/**
 * Every trace of a hidden part in what a page shows: `text` as a reader gets it (innerText), `links` as the site's
 * own addresses on that page, each beginning with "/" (other sites are not ours to judge). Empty when the page is clean.
 */
export function hiddenTraces(hidden: PartKey[], text: string, links: string[] = []): string[] {
  const found: string[] = [];
  for (const key of hidden) {
    const part = PART_TRACES[key];
    for (const re of part.words) {
      const m = re.exec(text);
      if (m) found.push(`${key}: "${m[0].trim()}"`);
    }
    for (const href of links) {
      if (!href.startsWith('/') || href.startsWith('//')) continue;
      const path = href.replace(/[?#].*$/, '');
      // a sign-in link names the page it leads back to
      const next = /[?&]next=([^&#]+)/.exec(href)?.[1];
      const targets = [path, ...(next ? [decodeURIComponent(next).replace(/[?#].*$/, '')] : [])];
      if (part.links.some((re) => targets.some((t) => re.test(t)))) found.push(`${key}: ${href}`);
    }
  }
  return found;
}
