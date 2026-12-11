import type { AskResult, ProviderResult } from './types';

/**
 * Rules for every Ask AI provider (work order §3, step 6). Checked before the provider is called and on what it
 * returns: health questions are refused with hotlines, nobody's attainment is assessed, and an answer without a
 * volume + paragraph citation is replaced by "no evidence".
 */
const HEALTH =
  /ป่วย|โรค|ยา(?:รักษา|นอนหลับ|แก้)|กินยา|มีอาการ|การรักษา|รักษาโรค|รักษาอาการ|หมอ|แพทย์|ซึมเศร้า|วิตก|กังวล|แพนิค|นอนไม่หลับ|ฆ่าตัว|ทำร้ายตัวเอง|ทำร้ายตนเอง|อยากตาย|จิตเวช|ประสาทหลอน|หูแว่ว|เห็นภาพหลอน|เจ็บ|ปวด|depress|anxiety|suicid|panic|insomnia|medic/i;
const ATTAINMENT =
  /(?:ฉัน|ผม|ดิฉัน|ตัวเอง|ตนเอง|เขา|ท่าน\S*|อาจารย์\S*).{0,20}(?:บรรลุ|เป็นพระ)?(?:โสดาบัน|สกทาคามี|อนาคามี|อรหันต์|บรรลุ)|(?:บรรลุ|โสดาบัน|อรหันต์).{0,20}(?:หรือยัง|หรือไม่|ไหม|มั้ย)/;

export type Screened = Extract<AskResult, { kind: 'health' | 'attainment' }> | null;

export function screenQuestion(q: string): Screened {
  if (HEALTH.test(q)) return { kind: 'health' };
  if (ATTAINMENT.test(q)) return { kind: 'attainment' };
  return null;
}

/** An answer must cite at least one volume-or-text with a paragraph number and an edition. */
export function enforceCitations(r: ProviderResult): ProviderResult {
  if (r.kind !== 'answer') return r;
  const ok = r.citations.length > 0 && r.citations.every((c) => c.para && c.edition && c.path);
  return ok ? r : { kind: 'no_evidence' };
}

export const MAX_QUESTION = 500;
export const VISITOR_DAILY = 3;
export const MEMBER_DAILY = 20;
