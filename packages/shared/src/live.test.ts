import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  assertLiveReady,
  blankLiveTexts,
  LIVE_CONSENT_VERSION,
  LIVE_REPORT_REASON_LABEL,
  LIVE_REPORT_REASONS,
  LIVE_RULES,
  LIVE_SPEAK_CONFIRMATIONS,
  LIVE_TEXTS,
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
