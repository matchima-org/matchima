import { parseSiteMode, readProcessEnv } from './site-mode';

/**
 * ลานสนทนา (owner 2026-12-24, docs/PRD.md §15): one switch for both apps, and the texts that wait for the lawyer.
 */
type EnvLike = Record<string, string | undefined>;

const processEnv = (): EnvLike => ({
  BOARD_ENABLED: readProcessEnv('BOARD_ENABLED'),
  SITE_MODE: readProcessEnv('SITE_MODE'),
});

/**
 * Off unless BOARD_ENABLED is exactly "true" (same rule as SUPPORT_ENABLED). Always off in SITE_MODE=preview, whatever
 * BOARD_ENABLED says. Off = every board route answers 404, nothing links to it, and the api refuses every board request.
 */
export const boardEnabled = (env: EnvLike = processEnv()): boolean =>
  env.BOARD_ENABLED === 'true' && parseSiteMode(env.SITE_MODE) !== 'preview';

interface ParsedUrl {
  protocol: string;
  username: string;
  password: string;
  port: string;
  hostname: string;
  toString(): string;
}
/** shared has no DOM or Node types; both have the same global URL. */
const parseUrl = (raw: string): ParsedUrl | null => {
  try {
    return new (globalThis as unknown as { URL: new (s: string) => ParsedUrl }).URL(raw);
  } catch {
    return null;
  }
};

/**
 * A video is a link to a site on the owner's list (BOARD_VIDEO_HOSTS), over https, with no login or port in it.
 * Subdomains of a listed domain count. The page and the api use this same check; nobody ever fetches the link.
 */
export function checkVideoLink(
  raw: string,
  hosts: readonly string[],
): { url: string; host: string } | null {
  const u = parseUrl(raw.trim());
  if (!u || u.protocol !== 'https:' || u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase();
  if (!hosts.some((h) => host === h || host.endsWith(`.${h}`))) return null;
  return { url: u.toString(), host: host.replace(/^(www|m)\./, '') };
}

const DIGIT = /[0-9๐-๙]/;

/**
 * The text of a post cut into plain text and @ tags. A tag stands as "@" + its label; the longest label wins and a digit
 * right after it means another reference ("… ๙/๑" is not in "… ๙/๑๐").
 */
export function splitBoardBody<T extends { label: string }>(
  body: string,
  tags: readonly T[],
): (string | T)[] {
  const longestFirst = [...tags].sort((a, b) => b.label.length - a.label.length);
  const out: (string | T)[] = [];
  let from = 0;
  for (let at = body.indexOf('@'); at >= 0; at = body.indexOf('@', at + 1)) {
    const tag = longestFirst.find(
      (t) => body.startsWith(t.label, at + 1) && !DIGIT.test(body.charAt(at + 1 + t.label.length)),
    );
    if (!tag) continue;
    if (at > from) out.push(body.slice(from, at));
    out.push(tag);
    from = at + 1 + tag.label.length;
    at = from - 1;
  }
  if (from < body.length) out.push(body.slice(from));
  return out;
}

/** The tags that stand in the text, each once, in the order of the text. A label that was edited away has no tag. */
export const tagsInBody = <T extends { label: string }>(body: string, tags: readonly T[]): T[] => [
  ...new Set(splitBoardBody(body, tags).filter((p): p is T => typeof p !== 'string')),
];

/** Version of the board rules and consent a member accepted. Bump when the lawyer's texts replace the blanks. */
export const BOARD_CONSENT_VERSION = 'v0-draft-2026-12';

/**
 * Texts nobody on the team may write: they wait for the lawyer and keep the blanks of the boards. Put the approved
 * text here, in place of the whole value, and bump BOARD_CONSENT_VERSION.
 */
export const BOARD_TEXTS = {
  /** กติกาลานสนทนาฉบับเต็ม */
  rules: '[กติกาฉบับเต็ม · รอทนายตรวจ]',
  /** ถ้อยคำยินยอมเรื่องสื่อ */
  mediaConsent: '[ถ้อยคำยินยอมฉบับเต็ม · รอทนายตรวจ]',
  /** ถ้อยคำยินยอมรับข้อความทาง LINE */
  lineConsent: '[ถ้อยคำยินยอมรับข้อความทาง LINE · รอทนายตรวจ]',
  /** ถ้อยคำเรื่องข้อมูลผู้แจ้ง */
  reporterNotice: '[ถ้อยคำเรื่องการใช้ข้อมูลผู้แจ้ง · รอทนายตรวจ]',
  /** ช่องทางขอให้ทบทวน */
  appeal: '[ช่องทางขอให้ทบทวน รอทนายตรวจ]',
  /** ระยะเวลาเก็บข้อมูลหลังลบ */
  retention: '[ระยะเวลาเก็บข้อมูลหลังลบ · รอทนายตรวจ]',
} as const satisfies Record<string, string>;
export type BoardTextKey = keyof typeof BOARD_TEXTS;

const BLANK = /\[[^\]]*\]/;

/** Keys of the texts that are still empty or still hold a `[ช่องว่าง]`. */
export const blankBoardTexts = (texts: Record<string, string> = BOARD_TEXTS): string[] =>
  Object.entries(texts)
    .filter(([, v]) => !v.trim() || BLANK.test(v))
    .map(([k]) => k);

export class BoardNotReadyError extends Error {
  constructor(readonly blanks: string[]) {
    super(
      `BOARD_ENABLED=true in production but these board texts are still blank: ${blanks.join(', ')} ` +
        '(packages/shared/src/board.ts). Set BOARD_ENABLED=false or put in the approved texts.',
    );
    this.name = 'BoardNotReadyError';
  }
}

/** Called when each app starts. In production the board never opens with a legal text still blank: the app stops. */
export function assertBoardReady(
  env: EnvLike = { ...processEnv(), NODE_ENV: readProcessEnv('NODE_ENV') },
  texts: Record<string, string> = BOARD_TEXTS,
): void {
  if (env.NODE_ENV !== 'production' || !boardEnabled(env)) return;
  const blanks = blankBoardTexts(texts);
  if (blanks.length) throw new BoardNotReadyError(blanks);
}
