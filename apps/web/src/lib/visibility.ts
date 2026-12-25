import { notFound } from 'next/navigation';

/**
 * Work order §3: "ห้ามเขียน 'เร็ว ๆ นี้' บน prod ส่วนที่ยังไม่มีเนื้อหาจริงให้ซ่อน". (banned-words: allow, quotes the rule)
 * Every section that is designed but has no real content yet is listed here and starts hidden.
 * A hidden section is removed from menus and its route answers 404, so nothing half-built is visible.
 * Turning one on is a one-line change, made only when the owner confirms the content is ready.
 */
export const SECTIONS = {
  /** หอไตร › มหายาน / วัชรยาน: open only when a rights-checked edition exists (MC-Decisions). */
  'knowledge.mahayana': false,
  'knowledge.vajrayana': false,
  /** English / Chinese home pages: hidden until translated content is reviewed. */
  'lang.en': false,
  'lang.zh': false,
  /** Home "ข้อความจากพระไตรปิฎก": needs a rights-checked edition; no scripture is imported yet. */
  'home.scriptureQuote': false,
  /** Lesson progress, exercises and วาทะปริยัติ (Pariyatti* sign-in bands, lesson stage 3): nothing stores them yet. */
  'learn.member': false,
  /** บันทึกการภาวนา (PatipattiHome card, PatipattiCourse button): nothing stores it yet. */
  'practice.log': false,
  /** ประวัติถาม AI (the "ประวัติ" part of the /ai rail, AskDeskHistory): questions are stored for nobody (MO-6-4). */
  'ask.history': false,
} as const;

export type SectionKey = keyof typeof SECTIONS;

export function isVisible(
  key: SectionKey,
  sections: Record<SectionKey, boolean> = SECTIONS,
): boolean {
  return sections[key] === true;
}

/** Use at the top of a page that belongs to a hidden section. */
export function requireVisible(key: SectionKey): void {
  if (!isVisible(key)) notFound();
}
