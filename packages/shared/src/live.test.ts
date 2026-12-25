import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  assertLiveReady,
  blankLiveTexts,
  LIVE_ADMIN_STATUS_LABEL,
  LIVE_CONSENT_VERSION,
  LIVE_COUNT_MAX,
  LIVE_END_REASONS,
  LIVE_REPORT_REASON_LABEL,
  LIVE_REPORT_REASONS,
  LIVE_ROOM_FULL_TEXT,
  LIVE_RULES,
  LIVE_SPEAK_CONFIRMATIONS,
  LIVE_TEXTS,
  liveCancelledText,
  liveDayAndTime,
  liveEnabled,
  LiveHandInput,
  LiveHostActionInput,
  LiveMemberQuery,
  LiveNotReadyError,
  liveProblems,
  LiveRemindInput,
  LiveReportInput,
  LiveRoomInput,
  liveSocketOrigin,
  ROLES,
} from './index';

const filled = Object.fromEntries(Object.keys(LIVE_TEXTS).map((k) => [k, 'ถ้อยคำที่อนุมัติแล้ว']));
const ready = {
  NODE_ENV: 'production',
  LIVE_ENABLED: 'true',
  LIVE_AUDIO_PROVIDER: 'livekit',
  LIVEKIT_URL: 'wss://live.example.org',
  LIVEKIT_API_KEY: 'key-1',
  LIVEKIT_API_SECRET: 'x'.repeat(32),
  LIVE_HOST_GRACE_SECONDS: '60',
  LIVE_ROOM_MAX_LISTENERS: '100',
};

describe('LIVE_ENABLED', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('is off by default and only "true" opens it', () => {
    for (const v of [undefined, '', 'false', '1', 'TRUE', 'yes'])
      expect(liveEnabled({ LIVE_ENABLED: v })).toBe(false);
    expect(liveEnabled({ LIVE_ENABLED: 'true' })).toBe(true);
    expect(liveEnabled({ LIVE_ENABLED: 'true', SITE_MODE: 'live' })).toBe(true);
  });
  it('is always off in preview', () => {
    expect(liveEnabled({ LIVE_ENABLED: 'true', SITE_MODE: 'preview' })).toBe(false);
  });
  it('is its own switch: the board switch says nothing about it', () => {
    vi.stubEnv('SITE_MODE', '');
    vi.stubEnv('BOARD_ENABLED', 'true');
    vi.stubEnv('LIVE_ENABLED', '');
    expect(liveEnabled()).toBe(false);
    vi.stubEnv('LIVE_ENABLED', 'true');
    expect(liveEnabled()).toBe(true);
  });
});

describe('what production needs before the rooms open', () => {
  it('every text for the lawyer is still blank', () => {
    expect(blankLiveTexts()).toEqual(Object.keys(LIVE_TEXTS));
    expect(() => assertLiveReady(ready)).toThrow(LiveNotReadyError);
  });
  it('one blank left is enough to refuse, and the error names it', () => {
    for (const k of Object.keys(LIVE_TEXTS))
      expect(() =>
        assertLiveReady(ready, { ...filled, [k]: LIVE_TEXTS[k as keyof typeof LIVE_TEXTS] }),
      ).toThrow(new RegExp(k));
    expect(() => assertLiveReady(ready, filled)).not.toThrow();
  });
  it('the address must be wss://, for the web as well', () => {
    for (const url of [undefined, '', 'ws://live.example.org', 'https://live.example.org', 'live'])
      expect(() => assertLiveReady({ ...ready, LIVEKIT_URL: url }, filled)).toThrow(/LIVEKIT_URL/);
  });
  it('the api also needs the provider, both keys and the grace, and never prints a value', () => {
    expect(liveProblems(ready, filled, 'api')).toEqual([]);
    for (const [k, v] of [
      ['LIVE_AUDIO_PROVIDER', 'fake'],
      ['LIVEKIT_API_KEY', undefined],
      ['LIVEKIT_API_KEY', 'devkey'],
      ['LIVEKIT_API_SECRET', 'secret'],
      ['LIVEKIT_API_SECRET', 'too-short-value'],
      ['LIVE_HOST_GRACE_SECONDS', ''],
      // PO 2026-12-25 (MO-13-19): how many a room takes is the owner's number, and no number stands in for it
      ['LIVE_ROOM_MAX_LISTENERS', undefined],
      ['LIVE_ROOM_MAX_LISTENERS', ''],
      ['LIVE_ROOM_MAX_LISTENERS', '0'],
      ['LIVE_ROOM_MAX_LISTENERS', 'many'],
    ] as const) {
      const out = liveProblems({ ...ready, [k]: v }, filled, 'api').join('; ');
      expect(out).toContain(k);
      if (v) expect(out).not.toContain(`"${v}"`);
      expect(out).not.toContain('too-short-value');
    }
    // the web has no keys and must not ask for them
    expect(liveProblems({ LIVEKIT_URL: ready.LIVEKIT_URL }, filled)).toEqual([]);
  });
  it('does not stop anything else: off, preview, or not production', () => {
    for (const env of [
      { NODE_ENV: 'production' },
      { NODE_ENV: 'production', LIVE_ENABLED: 'false' },
      { NODE_ENV: 'production', LIVE_ENABLED: 'true', SITE_MODE: 'preview' },
      { NODE_ENV: 'development', LIVE_ENABLED: 'true' },
    ])
      expect(() => assertLiveReady(env)).not.toThrow();
  });
});

describe('address of the sound provider', () => {
  it('keeps the origin only', () => {
    expect(liveSocketOrigin('ws://localhost:55880')).toEqual({
      ws: 'ws://localhost:55880',
      http: 'http://localhost:55880',
    });
    expect(liveSocketOrigin('wss://Live.Example.org/')).toEqual({
      ws: 'wss://live.example.org',
      http: 'https://live.example.org',
    });
  });
  it('refuses anything that could widen a content security policy', () => {
    for (const v of [
      undefined,
      '',
      'https://live.example.org',
      'wss://live.example.org/path',
      'wss://live.example.org; script-src *',
      "wss://live.example.org 'unsafe-inline'",
      'wss://*',
      'wss://user:pass@live.example.org',
      'javascript:alert(1)',
    ])
      expect(liveSocketOrigin(v)).toBeNull();
  });
});

describe('words fixed by the boards', () => {
  it('has the five short rules and the three confirmations', () => {
    expect(LIVE_RULES).toHaveLength(5);
    expect(LIVE_SPEAK_CONFIRMATIONS).toHaveLength(3);
    expect(LIVE_RULES[3]).toBe('ห้ามบันทึกเสียงหรือเผยแพร่เสียงของผู้อื่นจากห้อง');
    expect(LIVE_SPEAK_CONFIRMATIONS[2]).toBe(
      'ฉันทราบว่าห้องไม่บันทึกเสียง แต่ผู้ฟังอาจบันทึกด้วยเครื่องของตนเองได้',
    );
  });
  it('labels every reason, and ผู้ดูแลห้อง is a role of its own', () => {
    for (const r of LIVE_REPORT_REASONS) expect(LIVE_REPORT_REASON_LABEL[r]).toBeTruthy();
    expect(ROLES).toContain('LIVE_HOST');
  });
});

// PO 2026-12-25 (DECISIONS MO-13-7)
describe('a room the team cancelled', () => {
  it('is over for a reason of its own, and the table of the team says so', () => {
    expect(LIVE_END_REASONS).toContain('CANCELLED');
    expect(LIVE_ADMIN_STATUS_LABEL.CANCELLED).toBe('ยกเลิกแล้ว');
    // the four the board drew before stay as they were
    expect(LIVE_ADMIN_STATUS_LABEL).toMatchObject({
      LIVE: 'กำลังสด',
      SCHEDULED: 'กำหนดไว้',
      BLOCKED: 'เปิดไม่ได้',
      ENDED: 'จบแล้ว',
    });
  });
  it('is told in the sentence the PO set, with the day and time of Thailand', () => {
    expect(liveDayAndTime('2026-12-26T12:30:00.000Z')).toBe('๒๖ ธ.ค. ๒๕๖๙ ๑๙:๓๐ น.');
    // past midnight in Bangkok is the next day there
    expect(liveDayAndTime(new Date('2026-12-31T18:05:00.000Z'))).toBe('๑ ม.ค. ๒๕๗๐ ๐๑:๐๕ น.');
    expect(liveCancelledText('[หัวข้อห้อง]', '2026-12-26T12:30:00.000Z')).toBe(
      'ห้อง [หัวข้อห้อง] ที่กำหนดไว้ ๒๖ ธ.ค. ๒๕๖๙ ๑๙:๓๐ น. ถูกยกเลิก',
    );
  });
});

describe('what the browser may send', () => {
  const room = {
    title: ' [หัวข้อห้อง] ',
    room: 'TEXT',
    startsAt: '2027-01-02T12:00:00+07:00',
    hostIds: ['h1'],
  };
  it('a room needs a title, a category, a time and at least one host', () => {
    expect(LiveRoomInput.parse(room)).toMatchObject({
      title: '[หัวข้อห้อง]',
      speakerIds: [],
      tags: [],
    });
    for (const bad of [
      { ...room, title: '  ' },
      { ...room, room: 'OTHER' },
      { ...room, startsAt: '' },
      { ...room, startsAt: '2027-01-02' },
      { ...room, hostIds: [] },
      { ...room, hostIds: ['h1', 'h1'] },
      { ...room, speakerIds: ['h1'] },
      { ...room, status: 'LIVE' },
    ])
      expect(LiveRoomInput.safeParse(bad).success).toBe(false);
  });
  it('จำนวนผู้เข้าห้องสูงสุด: a whole number from 1 up, or left out for the number the owner set', () => {
    expect(LiveRoomInput.parse(room).maxListeners).toBeUndefined();
    expect(LiveRoomInput.parse({ ...room, maxListeners: 1 }).maxListeners).toBe(1);
    expect(LiveRoomInput.parse({ ...room, maxListeners: 250 }).maxListeners).toBe(250);
    for (const bad of [0, -1, 2.5, '100', null, Number.NaN, LIVE_COUNT_MAX + 1])
      expect(LiveRoomInput.safeParse({ ...room, maxListeners: bad }).success).toBe(false);
    // The schema holds no ceiling of its own: that is the api's, from LIVE_ROOM_MAX_LISTENERS.
    expect(LiveRoomInput.safeParse({ ...room, maxListeners: LIVE_COUNT_MAX }).success).toBe(true);
  });
  it('a full room says so in the words of the board', () => {
    expect(LIVE_ROOM_FULL_TEXT).toBe('ห้องเต็ม · ลองใหม่ภายหลัง');
  });
  it('the three lines are all or nothing, in the present version', () => {
    const confirm = {
      noClaims: true,
      noHealthAdvice: true,
      othersMayRecord: true,
      version: LIVE_CONSENT_VERSION,
    };
    expect(LiveHandInput.safeParse({ up: true }).success).toBe(true);
    expect(LiveHandInput.safeParse({ up: true, confirm }).success).toBe(true);
    for (const bad of [
      { ...confirm, noClaims: false },
      { ...confirm, version: 'v1' },
      { noClaims: true, noHealthAdvice: true, version: LIVE_CONSENT_VERSION },
    ])
      expect(LiveHandInput.safeParse({ up: true, confirm: bad }).success).toBe(false);
  });
  it('a host action names a person exactly when it is about one', () => {
    expect(LiveHostActionInput.safeParse({ action: 'MUTE', person: 'p1' }).success).toBe(true);
    expect(LiveHostActionInput.safeParse({ action: 'MUTE_ALL' }).success).toBe(true);
    for (const bad of [
      { action: 'MUTE' },
      { action: 'CLOSE', person: 'p1' },
      { action: 'RECORD' },
      { action: 'OPEN' },
    ])
      expect(LiveHostActionInput.safeParse(bad).success).toBe(false);
  });
  it('reports carry a reason and a person, nothing else', () => {
    expect(LiveReportInput.safeParse({ person: 'p1', reason: 'RECORDING' }).success).toBe(true);
    expect(LiveReportInput.safeParse({ person: 'p1' }).success).toBe(false);
    expect(LiveReportInput.safeParse({ person: 'p1', reason: 'OTHER', detail: 'x' }).success).toBe(
      false,
    );
  });
  it('LINE is off unless asked for, and a member search needs two letters', () => {
    expect(LiveRemindInput.parse({ on: true })).toEqual({ on: true, line: false });
    expect(LiveMemberQuery.safeParse({ q: ' ก ' }).success).toBe(false);
    expect(LiveMemberQuery.parse({ q: ' กข ' })).toEqual({ q: 'กข' });
  });
});
