import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  assertBoardReady,
  blankBoardTexts,
  BOARD_TEXTS,
  BoardDecisionInput,
  boardEnabled,
  BoardMediaInput,
  checkVideoLink,
  BoardNotReadyError,
  BoardReplyInput,
  BoardReportInput,
  BoardTagInput,
  BoardThreadInput,
  BOARD_REPORT_REASONS,
  BOARD_REPORT_REASON_LABEL,
  BOARD_ROOM_LABEL,
  BOARD_ROOMS,
  BOARD_SORTS,
  splitBoardBody,
  tagsInBody,
} from './index';

const filled = Object.fromEntries(Object.keys(BOARD_TEXTS).map((k) => [k, 'ถ้อยคำที่อนุมัติแล้ว']));

describe('BOARD_ENABLED', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('is off by default and only "true" opens it', () => {
    for (const v of [undefined, '', 'false', '1', 'TRUE', 'yes'])
      expect(boardEnabled({ BOARD_ENABLED: v })).toBe(false);
    expect(boardEnabled({ BOARD_ENABLED: 'true' })).toBe(true);
    expect(boardEnabled({ BOARD_ENABLED: 'true', SITE_MODE: 'live' })).toBe(true);
  });
  it('is always off in preview', () => {
    expect(boardEnabled({ BOARD_ENABLED: 'true', SITE_MODE: 'preview' })).toBe(false);
  });
  it('reads the process env at call time', () => {
    vi.stubEnv('SITE_MODE', '');
    vi.stubEnv('BOARD_ENABLED', 'true');
    expect(boardEnabled()).toBe(true);
    vi.stubEnv('BOARD_ENABLED', '');
    expect(boardEnabled()).toBe(false);
  });
});

describe('texts that wait for the lawyer', () => {
  it('are still blank, so production refuses to start with the board on', () => {
    expect(blankBoardTexts()).toEqual(Object.keys(BOARD_TEXTS));
    expect(() => assertBoardReady({ NODE_ENV: 'production', BOARD_ENABLED: 'true' })).toThrow(
      BoardNotReadyError,
    );
  });
  it('one blank left is enough to refuse, and the error names it', () => {
    const env = { NODE_ENV: 'production', BOARD_ENABLED: 'true' };
    expect(() => assertBoardReady(env, { ...filled, rules: BOARD_TEXTS.rules })).toThrow(/rules/);
    expect(() => assertBoardReady(env, { ...filled, mediaConsent: ' ' })).toThrow(/mediaConsent/);
    expect(() => assertBoardReady(env, filled)).not.toThrow();
  });
  it('does not stop anything else: board off, preview, or not production', () => {
    for (const env of [
      { NODE_ENV: 'production' },
      { NODE_ENV: 'production', BOARD_ENABLED: 'false' },
      { NODE_ENV: 'production', BOARD_ENABLED: 'true', SITE_MODE: 'preview' },
      { NODE_ENV: 'development', BOARD_ENABLED: 'true' },
    ])
      expect(() => assertBoardReady(env)).not.toThrow();
  });
});

describe('labels', () => {
  it('has the four rooms and the five report reasons of the boards', () => {
    expect(BOARD_ROOMS.map((r) => BOARD_ROOM_LABEL[r])).toEqual([
      'ถามเรื่องการปฏิบัติ',
      'เล่าประสบการณ์การฝึก',
      'สนทนาตัวบท',
      'สื่อธรรม',
    ]);
    expect(BOARD_REPORT_REASONS.map((r) => BOARD_REPORT_REASON_LABEL[r])).toHaveLength(5);
  });
  it('sorts by time only', () => expect(BOARD_SORTS).toEqual(['reply', 'new']));
});

describe('checkVideoLink', () => {
  const hosts = ['video.example.com', 'example.org'];
  it('accepts https links on a listed domain or its subdomains and names the site', () => {
    expect(checkVideoLink(' https://video.example.com/w?v=1#t=3 ', hosts)).toEqual({
      url: 'https://video.example.com/w?v=1#t=3',
      host: 'video.example.com',
    });
    expect(checkVideoLink('https://www.example.org/a', hosts)?.host).toBe('example.org');
    expect(checkVideoLink('https://VIDEO.example.com/', hosts)).not.toBeNull();
  });
  it('refuses everything else, and every link while the list is empty', () => {
    for (const bad of [
      'http://video.example.com/1',
      'https://evil-example.org/1',
      'https://example.org.evil.test/1',
      'https://user:pw@example.org/1',
      'https://example.org:8443/1',
      'javascript:alert(1)',
      'video.example.com/1',
      '',
    ])
      expect(checkVideoLink(bad, hosts)).toBeNull();
    expect(checkVideoLink('https://video.example.com/1', [])).toBeNull();
  });
});

const consent = { ownMedia: true, noOthers: true, rules: true };
const thread = {
  room: 'TEXT',
  title: '[หัวข้อกระทู้]',
  body: '[ข้อความ]',
  submit: true,
  consent,
};
const image = { kind: 'IMAGE', id: 'm1' };

describe('BoardThreadInput', () => {
  const bad = (v: unknown) => BoardThreadInput.safeParse(v).error?.issues.map((i) => i.path[0]);
  it('accepts a text thread and trims it', () => {
    const r = BoardThreadInput.parse({ ...thread, title: '  [หัวข้อกระทู้] ' });
    expect(r).toMatchObject({ title: '[หัวข้อกระทู้]', tags: [], media: [] });
  });
  it('needs room, title, text and the rules box to be sent', () => {
    expect(bad({ ...thread, room: null })).toEqual(['room']);
    expect(bad({ ...thread, title: ' ' })).toEqual(['title']);
    expect(bad({ ...thread, body: '' })).toEqual(['body']);
    expect(bad({ ...thread, consent: { ...consent, rules: false } })).toEqual(['consent']);
    expect(bad({ ...thread, consent: undefined })).toEqual(['consent']);
  });
  it('needs the two media boxes only when something is attached', () => {
    const rulesOnly = { ownMedia: false, noOthers: false, rules: true };
    expect(bad({ ...thread, consent: rulesOnly })).toBeUndefined();
    expect(bad({ ...thread, consent: rulesOnly, media: [image] })).toEqual(['consent']);
    expect(bad({ ...thread, media: [image] })).toBeUndefined();
  });
  it('saves a draft with only part of the form, but not an empty one', () => {
    const draft = { room: null, title: '', body: '[ข้อความ]', submit: false };
    expect(bad(draft)).toBeUndefined();
    expect(bad({ ...draft, body: '' })).toEqual(['title']);
  });
  it('takes one sound and one video link, and never a video file', () => {
    const audio = (id: string) => ({ kind: 'AUDIO', id });
    const video = { kind: 'VIDEO_LINK', url: 'https://video.example.com/1' };
    expect(bad({ ...thread, media: [image, audio('a'), video] })).toBeUndefined();
    expect(bad({ ...thread, media: [audio('a'), audio('b')] })).toEqual(['media']);
    expect(bad({ ...thread, media: [video, video] })).toEqual(['media']);
    expect(bad({ ...thread, media: [image, image] })).toEqual(['media']);
    expect(BoardMediaInput.safeParse({ kind: 'VIDEO', id: 'v' }).success).toBe(false);
  });
  it('refuses unknown fields (no status, author or approval from the browser)', () => {
    expect(BoardThreadInput.safeParse({ ...thread, status: 'PUBLISHED' }).success).toBe(false);
    expect(BoardThreadInput.safeParse({ ...thread, authorId: 'x' }).success).toBe(false);
  });
});

describe('BoardReplyInput', () => {
  it('needs text; media needs its two boxes', () => {
    expect(BoardReplyInput.safeParse({ body: ' ' }).success).toBe(false);
    expect(BoardReplyInput.safeParse({ body: '[ข้อความ]' }).success).toBe(true);
    expect(BoardReplyInput.safeParse({ body: '[ข้อความ]', media: [image] }).success).toBe(false);
    expect(
      BoardReplyInput.safeParse({
        body: '[ข้อความ]',
        media: [image],
        consent: { ownMedia: true, noOthers: true },
      }).success,
    ).toBe(true);
  });
});

describe('tags, reports and decisions', () => {
  const tag = {
    label: '[เรื่องตัวอย่าง ๑.๒] ๙/๑',
    path: 'sutta/s1/s1-2',
    edition: 'main',
    n: 1,
    title: '[เรื่องตัวอย่าง ๑.๒]',
    ref: '๙/๑',
    pitaka: 'พระสุตตันตปิฎก',
    editionName: '[ฉบับหลัก]',
  };
  it('a tag points inside the reading room only', () => {
    expect(BoardTagInput.safeParse(tag).success).toBe(true);
    for (const path of ['https://x.example', '../admin', 'sutta', 'notes/n-1', 'sutta/a b'])
      expect(BoardTagInput.safeParse({ ...tag, path }).success).toBe(false);
  });
  it('the same label is not tagged twice', () => {
    expect(BoardThreadInput.safeParse({ ...thread, tags: [tag, tag] }).success).toBe(false);
  });
  it('a report needs one of the five reasons', () => {
    expect(BoardReportInput.safeParse({ reason: 'OTHER' }).success).toBe(true);
    expect(BoardReportInput.safeParse({}).success).toBe(false);
    expect(BoardReportInput.safeParse({ reason: 'SPAM' }).success).toBe(false);
  });
  it('asking for changes and hiding need a reason for the poster', () => {
    const p = (v: unknown) => BoardDecisionInput.safeParse(v).success;
    expect(p({ decision: 'APPROVE', version: 1 })).toBe(true);
    expect(p({ decision: 'HIDE', version: 1 })).toBe(false);
    expect(p({ decision: 'REQUEST_CHANGES', version: 1, note: ' ' })).toBe(false);
    expect(p({ decision: 'HIDE', version: 1, note: '[เหตุผล]' })).toBe(true);
    expect(p({ decision: 'APPROVE' })).toBe(false);
  });
});

describe('@ tags in the text', () => {
  const tag = (label: string) => ({ label });
  const one = tag('[ชื่อพระสูตร] ๙/๑');
  const ten = tag('[ชื่อพระสูตร] ๙/๑๐');

  it('cuts the text at every tag and keeps the rest as it was typed', () => {
    const body = `[ข้อความ] @${one.label} [ข้อความ]\n@${one.label}`;
    expect(splitBoardBody(body, [one])).toEqual(['[ข้อความ] ', one, ' [ข้อความ]\n', one]);
    expect(splitBoardBody('[ข้อความ] name@example.test', [one])).toEqual([
      '[ข้อความ] name@example.test',
    ]);
    expect(splitBoardBody('', [one])).toEqual([]);
  });
  it('a longer reference is never read as a shorter one', () => {
    expect(splitBoardBody(`@${ten.label}`, [one, ten])).toEqual([ten]);
    expect(splitBoardBody(`@${ten.label}`, [one])).toEqual([`@${ten.label}`]);
  });
  it('lists the tags that still stand in the text, once each, in text order', () => {
    expect(tagsInBody(`@${ten.label} @${one.label} @${ten.label}`, [one, ten])).toEqual([ten, one]);
    expect(tagsInBody('[ข้อความ]', [one, ten])).toEqual([]);
    // editing the label away takes the tag with it
    expect(tagsInBody('@[ชื่อพระสูตร] ๙/', [one])).toEqual([]);
  });
});
