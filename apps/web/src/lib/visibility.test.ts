import { describe, expect, it } from 'vitest';
import { isVisible, SECTIONS, type SectionKey } from './visibility';

describe('hidden sections (work order §3: hide what has no real content)', () => {
  it('starts with every designed-but-empty section hidden', () => {
    for (const k of Object.keys(SECTIONS) as SectionKey[]) expect(isVisible(k)).toBe(false);
  });
  it('includes Mahayana, Vajrayana, English and Chinese (work order §5)', () => {
    expect(Object.keys(SECTIONS)).toEqual(
      expect.arrayContaining(['knowledge.mahayana', 'knowledge.vajrayana', 'lang.en', 'lang.zh']),
    );
  });
  it('shows a section once it is switched on', () => {
    expect(isVisible('lang.en', { ...SECTIONS, 'lang.en': true })).toBe(true);
  });
});
