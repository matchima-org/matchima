import { checkEnvFiles } from './go-live';

const long = 'x'.repeat(40);
const api: Record<string, string> = {
  DATABASE_URL: 'postgresql://secret-db',
  JWT_SECRET: `one${long}`,
  ADMIN_JWT_SECRET: `two${long}`,
  AUTH_PROVIDER: 'line',
  LINE_LOGIN_CHANNEL_ID: 'secret-channel',
  NOTIFIER: 'line',
  LINE_CHANNEL_ACCESS_TOKEN: 'secret-token',
  STORAGE_DRIVER: 's3',
};
const web = { CORPUS_PROVIDER: 'arnon', KNOWLEDGE_API_URL: 'https://secret-corpus.example' };
const said = (files: Parameters<typeof checkEnvFiles>[0]) => {
  const { stops, refuses } = checkEnvFiles(files);
  return { stops: stops.join('\n'), refuses: refuses.join('\n') };
};

describe('go-live check of env files (PO 2026-12-25, order ก9)', () => {
  it('a full set starts, and the parts without a real provider are named', () => {
    const r = checkEnvFiles({ api, web });
    expect(r.stops).toEqual([]);
    expect(r.refuses).toEqual([
      expect.stringContaining('อ่านสลิป'),
      expect.stringContaining('ถาม AI'),
    ]);
  });
  it('the preview of today starts, with its stand-ins allowed', () => {
    const preview = {
      ...api,
      SITE_MODE: 'preview',
      AUTH_PROVIDER: 'disabled',
      NOTIFIER: 'fake',
      STORAGE_DRIVER: 'none',
      JOBS_ENABLED: 'false',
    };
    expect(checkEnvFiles({ api: preview, web: { SITE_MODE: 'preview' } })).toEqual({
      stops: [],
      refuses: [],
    });
  });
  it('checks as production, whatever the file says about itself', () => {
    const r = said({ api: { ...api, AUTH_PROVIDER: 'fake', NODE_ENV: 'development' } });
    expect(r.stops).toMatch(/AUTH_PROVIDER/);
    // the containers set NODE_ENV themselves: what the file says about it stops nothing
    expect(said({ api: { ...api, NODE_ENV: 'development' } }).stops).toBe('');
  });
  it('catches what the api refuses only when it picks the sign-in', () => {
    expect(said({ api: { ...api, LINE_LOGIN_CHANNEL_ID: '' } }).stops).toMatch(
      /LINE_LOGIN_CHANNEL_ID is required/,
    );
  });
  it('a switch without its texts and values stops both apps', () => {
    const on = { BOARD_ENABLED: 'true', LIVE_ENABLED: 'true' };
    const { stops } = checkEnvFiles({ api: { ...api, ...on }, web: { ...web, ...on } });
    const of = (app: string) => stops.filter((x) => x.startsWith(`[${app}]`)).join('\n');
    expect(of('api')).toMatch(/BOARD_ENABLED[\s\S]*LIVE_ROOM_MAX_LISTENERS is not set/);
    expect(of('web')).toMatch(/BOARD_ENABLED[\s\S]*LIVEKIT_URL must be a wss/);
  });
  it('says when the two files disagree about a switch', () => {
    expect(said({ api, web: { ...web, SITE_MODE: 'preview' } }).refuses).toMatch(
      /\[api \+ web\] SITE_MODE/,
    );
    // the same thing said in two ways is no disagreement
    const off = { SITE_MODE: 'live', BOARD_ENABLED: 'false', LIVE_ENABLED: '' };
    expect(said({ api: { ...api, ...off }, web }).refuses).not.toMatch(/\[api \+ web\]/);
    const live = (url: string) => ({ LIVE_ENABLED: 'true', LIVEKIT_URL: url });
    const urls = (a: string, b: string) =>
      said({ api: { ...api, ...live(a) }, web: { ...web, ...live(b) } }).refuses;
    expect(urls('wss://sound.example.com', 'wss://Sound.example.com/')).not.toMatch(/LIVEKIT_URL/);
    expect(urls('wss://sound.example.com', 'wss://other.example.com')).toMatch(/LIVEKIT_URL/);
  });
  it('never repeats a value, right or wrong', () => {
    const names = [
      ...Object.keys(api),
      ...['SITE_MODE', 'NODE_ENV', 'PORT', 'WEB_ORIGIN', 'BOARD_ENABLED', 'BOARD_IMAGE_MAX_MB'],
      ...['BOARD_VIDEO_HOSTS', 'LIVE_ENABLED', 'LIVE_AUDIO_PROVIDER', 'LIVEKIT_URL'],
      ...['LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET', 'LIVE_HOST_GRACE_SECONDS', 'JOBS_ENABLED'],
      ...['LIVE_ROOM_MAX_LISTENERS', 'CORPUS_PROVIDER', 'KNOWLEDGE_API_URL', 'SUPPORT_ENABLED'],
    ];
    const on = { ...api, BOARD_ENABLED: 'true', LIVE_ENABLED: 'true' };
    for (const k of names)
      for (const base of [api, on]) {
        const file = { ...base, [k]: 'canary-7Q' };
        const r = said({ api: file, web: { ...web, ...file } });
        expect(`${r.stops}${r.refuses}`).not.toMatch(/canary-7Q|secret-/);
      }
  });
});
