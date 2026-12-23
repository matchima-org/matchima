import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { boardConfigFromEnv } from './board';
import { loadEnv, policyFromEnv } from './env';

const base = {
  DATABASE_URL: 'postgresql://x',
  JWT_SECRET: 'a'.repeat(40),
  ADMIN_JWT_SECRET: 'b'.repeat(40),
};

describe('env', () => {
  it('applies PRD defaults for open decisions D3/D4/D5', () => {
    const p = policyFromEnv(loadEnv(base));
    expect(p).toMatchObject({
      templeFundEnabled: false,
      expiredPolicy: 'USE_FOR_SAME_PURPOSE',
      platformFeeBps: 0,
      proofDueDays: 30,
      proofEscalationDays: 60,
    });
    expect(p.proofReminderDays).toEqual([23, 27, 30]);
  });
  it('accepts .env.example as committed (fresh clone: cp .env.example .env)', () => {
    const example = Object.fromEntries(
      readFileSync(join(__dirname, '../../.env.example'), 'utf8')
        .split('\n')
        .filter((l) => /^[A-Z_]+=/.test(l))
        .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
    );
    const env = loadEnv(example);
    expect(env.JOBS_ENABLED).toBe(true);
    expect(env.API_DOCS_ENABLED).toBe('');
  });
  it('treats an empty boolean flag as its default', () => {
    expect(loadEnv({ ...base, JOBS_ENABLED: '' }).JOBS_ENABLED).toBe(true);
  });
  it('refuses any platform fee (C5/D5)', () => {
    expect(() => loadEnv({ ...base, POLICY_PLATFORM_FEE_BPS: '100' })).toThrow(/C5/);
  });
  it('refuses fake providers and placeholder secrets in production', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production' })).toThrow(/fake auth/);
    expect(() =>
      loadEnv({
        ...base,
        NODE_ENV: 'production',
        AUTH_PROVIDER: 'line',
        NOTIFIER: 'line',
        JWT_SECRET: 'change-me' + 'x'.repeat(40),
      }),
    ).toThrow(/real secret/);
  });
  describe('SITE_MODE=preview (MO-9-2)', () => {
    const prodPreview = {
      ...base,
      NODE_ENV: 'production',
      SITE_MODE: 'preview',
      AUTH_PROVIDER: 'disabled',
      NOTIFIER: 'fake',
      STORAGE_DRIVER: 'none',
      JOBS_ENABLED: 'false',
    };
    it('defaults to live and treats empty as live', () => {
      expect(loadEnv(base).SITE_MODE).toBe('live');
      expect(loadEnv({ ...base, SITE_MODE: '' }).SITE_MODE).toBe('live');
    });
    it('rejects an unknown mode', () => {
      expect(() => loadEnv({ ...base, SITE_MODE: 'Preview' })).toThrow(/SITE_MODE/);
    });
    it('starts in production with no LINE, no storage and no jobs', () => {
      const env = loadEnv(prodPreview);
      expect(env).toMatchObject({ SITE_MODE: 'preview', AUTH_PROVIDER: 'disabled' });
    });
    it('still refuses fake auth and memory storage in production preview', () => {
      expect(() => loadEnv({ ...prodPreview, AUTH_PROVIDER: 'fake' })).toThrow(/fake auth/);
      expect(() => loadEnv({ ...prodPreview, STORAGE_DRIVER: 'memory' })).toThrow(/memory storage/);
    });
    it('refuses jobs in preview (they write)', () => {
      expect(() => loadEnv({ ...prodPreview, JOBS_ENABLED: 'true' })).toThrow(/JOBS_ENABLED/);
      expect(() => loadEnv({ ...prodPreview, JOBS_ENABLED: '' })).toThrow(/JOBS_ENABLED/);
    });
    it('keeps disabled auth, none storage and the fake notifier out of live mode', () => {
      expect(() => loadEnv({ ...base, AUTH_PROVIDER: 'disabled' })).toThrow(/preview/);
      expect(() => loadEnv({ ...base, STORAGE_DRIVER: 'none' })).toThrow(/preview/);
      expect(() =>
        loadEnv({ ...prodPreview, SITE_MODE: 'live', AUTH_PROVIDER: 'line', STORAGE_DRIVER: 's3' }),
      ).toThrow(/fake notifier/);
    });
  });
  describe('ลานสนทนา (BOARD_ENABLED)', () => {
    const limits = {
      BOARD_IMAGE_MAX_COUNT: '3',
      BOARD_IMAGE_MAX_MB: '5',
      BOARD_AUDIO_MAX_MINUTES: '5',
      BOARD_AUDIO_MAX_MB: '8',
      BOARD_VIDEO_HOSTS: ' Video.Example.com , example.org ',
      BOARD_READER_DELAY_HOURS: '48',
    };
    const board = (v: Record<string, string>) => boardConfigFromEnv(loadEnv({ ...base, ...v }));

    it('is off by default, when empty, and for every value but "true"', () => {
      expect(board({}).enabled).toBe(false);
      expect(board({ BOARD_ENABLED: '' }).enabled).toBe(false);
      expect(board({ BOARD_ENABLED: 'false' }).enabled).toBe(false);
      expect(board({ BOARD_ENABLED: 'true' }).enabled).toBe(true);
      expect(() => board({ BOARD_ENABLED: '1' })).toThrow(/BOARD_ENABLED/);
    });
    it('is always off in preview', () => {
      expect(
        board({ BOARD_ENABLED: 'true', SITE_MODE: 'preview', JOBS_ENABLED: 'false' }),
      ).toMatchObject({ enabled: false });
    });
    it('refuses to start in production while the lawyer texts are blank', () => {
      const prod = {
        ...base,
        NODE_ENV: 'production',
        AUTH_PROVIDER: 'line',
        LINE_LOGIN_CHANNEL_ID: '1',
        NOTIFIER: 'line',
        LINE_CHANNEL_ACCESS_TOKEN: 'x',
        SLIP_VERIFIER: 'fake',
        STORAGE_DRIVER: 's3',
      };
      expect(() => loadEnv({ ...prod, BOARD_ENABLED: 'true' })).toThrow(/BOARD_ENABLED/);
      expect(() => loadEnv(prod)).not.toThrow(/BOARD_ENABLED/);
    });
    it('has no limit of its own: a part without its two limits is closed', () => {
      expect(board({})).toMatchObject({
        image: null,
        audio: null,
        videoHosts: [],
        readerDelayHours: null,
      });
      expect(board({ BOARD_IMAGE_MAX_COUNT: '3' }).image).toBeNull();
      expect(board({ BOARD_AUDIO_MAX_MB: '3' }).audio).toBeNull();
      expect(board(limits)).toMatchObject({
        image: { maxCount: 3, maxMb: 5 },
        audio: { maxMinutes: 5, maxMb: 8 },
        videoHosts: ['video.example.com', 'example.org'],
        readerDelayHours: 48,
      });
    });
    it('STORAGE_DRIVER=none closes pictures and sound, whatever the limits say', () => {
      const env = {
        ...loadEnv({ ...base, ...limits, BOARD_ENABLED: 'true' }),
        STORAGE_DRIVER: 'none' as const,
      };
      expect(boardConfigFromEnv(env)).toMatchObject({ enabled: true, image: null, audio: null });
    });
    it('a delay of 0 hours is a value, not "not set"', () => {
      expect(board({ BOARD_READER_DELAY_HOURS: '0' }).readerDelayHours).toBe(0);
    });
    it('refuses limits that cannot work and hosts that are not domains', () => {
      expect(() => board({ BOARD_IMAGE_MAX_MB: '11' })).toThrow(/BOARD_IMAGE_MAX_MB/);
      expect(() => board({ BOARD_IMAGE_MAX_COUNT: '0' })).toThrow(/BOARD_IMAGE_MAX_COUNT/);
      expect(() => board({ BOARD_AUDIO_MAX_MINUTES: 'abc' })).toThrow(/BOARD_AUDIO_MAX_MINUTES/);
      expect(() => board({ BOARD_VIDEO_HOSTS: 'https://example.org/' })).toThrow(
        /BOARD_VIDEO_HOSTS/,
      );
    });
  });
  it('requires escalation after due date', () => {
    expect(() =>
      loadEnv({ ...base, POLICY_PROOF_DUE_DAYS: '60', POLICY_PROOF_ESCALATION_DAYS: '30' }),
    ).toThrow();
  });
});
