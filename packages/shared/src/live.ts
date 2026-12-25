import { parseSiteMode, readProcessEnv } from './site-mode';

/**
 * ห้องสนทนาสด (owner 2026-12-24, docs/PRD.md §16): live sound under ปฏิเวธ. One switch for both apps, the texts that
 * wait for the lawyer, and the words the boards fix. Nothing is ever recorded: no part of the system starts a
 * recording, an export or a transcript at the sound provider.
 */
type EnvLike = Record<string, string | undefined>;

const processEnv = (): EnvLike => ({
  LIVE_ENABLED: readProcessEnv('LIVE_ENABLED'),
  SITE_MODE: readProcessEnv('SITE_MODE'),
});

/**
 * Off unless LIVE_ENABLED is exactly "true" (same rule as BOARD_ENABLED). Always off in SITE_MODE=preview. Off = every
 * live route answers 404, nothing links to it, and the api refuses every live request.
 */
export const liveEnabled = (env: EnvLike = processEnv()): boolean =>
  env.LIVE_ENABLED === 'true' && parseSiteMode(env.SITE_MODE) !== 'preview';

/** Version of the room rules and the sound consent a member accepted before speaking. Bump with the lawyer's texts. */
export const LIVE_CONSENT_VERSION = 'v0-draft-2026-12';

/**
 * Texts nobody on the team may write: they wait for the lawyer and keep the blanks of the boards. Put the approved
 * text here, in place of the whole value, and bump LIVE_CONSENT_VERSION.
 */
export const LIVE_TEXTS = {
  /** กติกาห้องฉบับเต็ม */
  rules: '[กติกาฉบับเต็ม · รอทนายตรวจ]',
  /** ถ้อยคำยินยอมเรื่องเสียง */
  audioConsent: '[ถ้อยคำยินยอมเรื่องเสียง · รอทนายตรวจ]',
  /** ถ้อยคำยินยอมรับข้อความทาง LINE */
  lineConsent: '[ถ้อยคำยินยอมรับข้อความทาง LINE · รอทนายตรวจ]',
} as const satisfies Record<string, string>;
export type LiveTextKey = keyof typeof LIVE_TEXTS;

/** The short rules in the box "กติกาห้องสนทนาสด", word for word as the boards draw them (MC-Live, MC-Live-Room). */
export const LIVE_RULES = [
  'ไม่อ้างและไม่รับรองการบรรลุธรรมของตนเองหรือผู้อื่น',
  'ไม่ให้คำแนะนำด้านสุขภาพและไม่วินิจฉัยอาการ',
  'ผู้ดูแลห้องปิดไมค์ เชิญลงจากเวที หรือเชิญออกจากห้องได้',
  'ห้ามบันทึกเสียงหรือเผยแพร่เสียงของผู้อื่นจากห้อง',
  'เอ่ยชื่อครูและสำนักได้ แต่ไม่ชวนเข้าสำนัก ไม่เปรียบเทียบ และไม่กล่าวหา',
] as const;

/** The three lines a member ticks before speaking for the first time in a room (MC-Live-Join), word for word. */
export const LIVE_SPEAK_CONFIRMATIONS = [
  'ฉันจะไม่อ้างและไม่รับรองการบรรลุธรรมของตนเองหรือผู้อื่น',
  'ฉันจะไม่ให้คำแนะนำด้านสุขภาพหรือวินิจฉัยอาการ',
  'ฉันทราบว่าห้องไม่บันทึกเสียง แต่ผู้ฟังอาจบันทึกด้วยเครื่องของตนเองได้',
] as const;

const dayFmt = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Bangkok',
});
const timeFmt = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Bangkok',
});
const thaiDigits = (text: string) => text.replace(/\d/g, (d) => '๐๑๒๓๔๕๖๗๘๙'[Number(d)]!);

/** [วันและเวลา] of a room as the schedule writes it, in the time of Thailand: ๒๖ ธ.ค. ๒๕๖๙ ๑๙:๓๐ น. */
export function liveDayAndTime(at: string | Date): string {
  const d = new Date(at);
  return `${thaiDigits(`${dayFmt.format(d)} ${timeFmt.format(d)}`)} น.`;
}

/**
 * What someone who asked to be told reads when the team cancels the room, word for word as the PO set it on
 * 2026-12-25 (MO-13-7). The same sentence on the web and on LINE.
 */
export const liveCancelledText = (title: string, startsAt: string | Date): string =>
  `ห้อง ${title} ที่กำหนดไว้ ${liveDayAndTime(startsAt)} ถูกยกเลิก`;

/**
 * What a member reads who cannot come in because every place for a listener is taken, word for word from the boards
 * (MC-Live, MC-Live-M): on the button that cannot be pressed, and as the api's answer. There is no waiting list.
 */
export const LIVE_ROOM_FULL_TEXT = 'ห้องเต็ม · ลองใหม่ภายหลัง';

const BLANK = /\[[^\]]*\]/;

/** Keys of the texts that are still empty or still hold a `[ช่องว่าง]`. */
export const blankLiveTexts = (texts: Record<string, string> = LIVE_TEXTS): string[] =>
  Object.entries(texts)
    .filter(([, v]) => !v.trim() || BLANK.test(v))
    .map(([k]) => k);

export class LiveNotReadyError extends Error {
  constructor(readonly missing: string[]) {
    super(
      `LIVE_ENABLED=true in production but ห้องสนทนาสด is not ready: ${missing.join('; ')}. ` +
        'Set LIVE_ENABLED=false, or finish the list first (docs/DEPLOY.md §8).',
    );
    this.name = 'LiveNotReadyError';
  }
}

/** Keys that every local LiveKit server accepts (`--dev`). Known to everyone, so never good enough for production. */
const DEV_KEYS = new Set(['devkey', 'secret', '']);

/**
 * What is still missing before the rooms may open in production; [] = ready. Never holds a value, only names. The web
 * knows the address alone; the keys belong to the api, which passes `app: 'api'`.
 */
export function liveProblems(
  env: EnvLike,
  texts: Record<string, string> = LIVE_TEXTS,
  app: 'api' | 'web' = 'web',
): string[] {
  const out = blankLiveTexts(texts).map(
    (k) => `text "${k}" is blank (packages/shared/src/live.ts)`,
  );
  // Browsers give the microphone to secure pages only, and a secure page may not open a plain ws:// connection.
  if (!liveSocketOrigin(env.LIVEKIT_URL)?.ws.startsWith('wss:'))
    out.push('LIVEKIT_URL must be a wss:// address');
  if (app === 'api') {
    if (env.LIVE_AUDIO_PROVIDER !== 'livekit') out.push('LIVE_AUDIO_PROVIDER must be livekit');
    for (const key of ['LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'])
      if (DEV_KEYS.has(env[key] ?? '')) out.push(`${key} is not set`);
    if (env.LIVEKIT_API_SECRET && env.LIVEKIT_API_SECRET.length < 32)
      out.push('LIVEKIT_API_SECRET is shorter than 32 characters');
    if (!env.LIVE_HOST_GRACE_SECONDS) out.push('LIVE_HOST_GRACE_SECONDS is not set');
    // PO 2026-12-25 (MO-13-19): every room has a most it takes, and no number for it is built in.
    if (!/^[1-9]\d*$/.test(env.LIVE_ROOM_MAX_LISTENERS ?? ''))
      out.push('LIVE_ROOM_MAX_LISTENERS is not set');
  }
  return out;
}

/** Called when the web app starts: in production it stops rather than open the rooms half ready. */
export function assertLiveReady(
  env: EnvLike = {
    ...processEnv(),
    NODE_ENV: readProcessEnv('NODE_ENV'),
    LIVEKIT_URL: readProcessEnv('LIVEKIT_URL'),
  },
  texts: Record<string, string> = LIVE_TEXTS,
): void {
  if (env.NODE_ENV !== 'production' || !liveEnabled(env)) return;
  const missing = liveProblems(env, texts);
  if (missing.length) throw new LiveNotReadyError(missing);
}

/**
 * The address a browser opens at the sound provider, from LIVEKIT_URL: ws(s)://host[:port], nothing after the host.
 * null when it is not such an address. The web server lets the browser reach this origin and no other (CSP).
 */
export function liveSocketOrigin(raw: string | undefined): { ws: string; http: string } | null {
  const m = /^(wss?):\/\/([a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?)\/?$/i.exec((raw ?? '').trim());
  if (!m) return null;
  const secure = m[1]!.toLowerCase() === 'wss';
  const host = m[2]!.toLowerCase();
  return {
    ws: `${secure ? 'wss' : 'ws'}://${host}`,
    http: `${secure ? 'https' : 'http'}://${host}`,
  };
}
