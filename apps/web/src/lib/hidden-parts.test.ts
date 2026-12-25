import { describe, expect, it } from 'vitest';
import { askCopy } from '@/i18n/th-ask';
import { learn } from '@/i18n/th-learn';
import { hiddenSections, hiddenTraces, PART_TRACES } from './hidden-parts';
import { SECTIONS, type SectionKey } from './visibility';

/** PO 2026-12-25 (ก3): no page promises a part that is switched off. The pages themselves: e2e/site-shell.spec.ts. */
describe('traces of hidden parts', () => {
  it('knows every section lib/visibility.ts can hide', () => {
    for (const k of Object.keys(SECTIONS)) expect(PART_TRACES[k as SectionKey], k).toBeDefined();
    expect(hiddenSections({ ...SECTIONS, 'lang.en': true })).not.toContain('lang.en');
  });

  it('finds the sentences the live site showed on 2026-12-25', () => {
    expect(hiddenTraces(['learn.member'], 'อ่านได้ทุกคน\nบันทึกความก้าวหน้าต้องเข้าสู่ระบบ')).toEqual([
      'learn.member: "ความก้าวหน้า"',
    ]);
    expect(hiddenTraces(['learn.member'], 'ทำแบบฝึกท้ายบท\nตรวจคำตอบพร้อมข้อที่ใช้อ้าง')).toEqual([
      'learn.member: "แบบฝึก"',
    ]);
    expect(hiddenTraces(['practice.log'], 'บันทึกการภาวนาต้องเข้าสู่ระบบ')).toHaveLength(1);
    expect(hiddenTraces(['practice.log'], 'ตัวจับเวลา คอร์ส และบันทึก')).toHaveLength(1);
    expect(hiddenTraces(['ask.history'], 'หอไตร\nประวัติ\nผู้เยี่ยมชมไม่มีประวัติ คำถามไม่ถูกบันทึก')).toEqual([
      'ask.history: "ไม่มีประวัติ"',
      'ask.history: "ประวัติ"',
    ]);
  });

  it('every text kept for a hidden part is caught, so none can come back unnoticed', () => {
    const p = learn.pariyatti;
    const member = [
      p.progressNeedsLogin,
      p.howExercise.join('\n'),
      p.howMember.join('\n'),
      p.loginBand,
      p.loginBandHome,
      p.debateTag,
      p.debateLogin,
    ];
    for (const text of member) expect(hiddenTraces(['learn.member'], text), text).not.toEqual([]);
    const t = learn.patipatti;
    for (const text of [t.logNeedsLogin, t.logTitle, t.toolsTitle, t.startCourse])
      expect(hiddenTraces(['practice.log'], text), text).not.toEqual([]);
    for (const text of [askCopy.history, askCopy.visitorNoHistory])
      expect(hiddenTraces(['ask.history'], text), text).not.toEqual([]);
  });

  it('what stays on the pages is clean', () => {
    const all = hiddenSections();
    const p = learn.pariyatti;
    const t = learn.patipatti;
    const kept = [
      p.readAll,
      ...p.how.flat(),
      t.readAll,
      t.toolsTitleNoLog,
      t.timerSub,
      askCopy.visitorNote,
      askCopy.memberNote,
      askCopy.quota.visitorCallout,
      askCopy.quota.visitorNote,
      // real parts of the site that share a word with a hidden one
      'ประวัติร่วมบุญ',
      'ประวัติการตัดสินใจ',
      'บันทึก',
    ];
    for (const text of kept) expect(hiddenTraces(all, text), text).toEqual([]);
  });

  it('reads addresses: the page itself, and the page a sign-in link leads back to', () => {
    expect(hiddenTraces(['board'], '', ['/pativedha/board', '/pativedha', '/giving'])).toEqual([
      'board: /pativedha/board',
    ]);
    expect(hiddenTraces(['board'], '', ['/login?next=%2Fpativedha%2Fboard%2Fnew'])).toHaveLength(1);
    expect(hiddenTraces(['live'], '', ['/pativedha/live/x?tab=1', '/admin/live'])).toHaveLength(2);
    expect(hiddenTraces(['support'], '', ['/support', '/supporters'])).toEqual([
      'support: /support',
    ]);
    expect(hiddenTraces(['knowledge.mahayana'], '', ['/knowledge/mahayana'])).toHaveLength(1);
    expect(hiddenTraces(['lang.en', 'lang.zh'], 'English', ['/en', '/zh/about', '/entry'])).toEqual(
      ['lang.en: /en', 'lang.zh: /zh/about'],
    );
    // other sites and look-alike paths are not ours
    expect(
      hiddenTraces(['board', 'live'], '', [
        'https://example.org/pativedha/board',
        '//example.org/pativedha/live',
        '/dashboard',
        '/me/boards',
      ]),
    ).toEqual([]);
  });
});
