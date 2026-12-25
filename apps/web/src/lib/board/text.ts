import type {
  BoardMediaSummary,
  BoardRoom,
  BoardTagInput,
  BoardThreadCard,
} from '@matchima/shared';
import { board as t } from '@/i18n/th-board';
import type { TextQuery } from '../corpus/types';
import { thaiDate } from '../format';
import { thaiNum } from '../thai-num';

/** Pure text helpers of ลานสนทนา (docs/PRD.md §15), used on the server and in the browser. */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** [เวลา]: how long ago within a day, then the date. Always computed on the server, so the page never shows two times. */
export function boardTime(iso: string, now = new Date()): string {
  const ago = now.getTime() - new Date(iso).getTime();
  if (ago < MINUTE) return t.time.now;
  if (ago < HOUR) return t.time.minutes(thaiNum(Math.floor(ago / MINUTE)));
  if (ago < 24 * HOUR) return t.time.hours(thaiNum(Math.floor(ago / HOUR)));
  return thaiNum(thaiDate(iso));
}

/** [ความยาว] of a sound: 00:00, or 0:00:00 from one hour. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const two = (n: number) => String(n).padStart(2, '0');
  const rest = `${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
  return s < 3600 ? rest : `${Math.floor(s / 3600)}:${rest}`;
}

/** [เล่ม/ข้อ]; the volume alone for a text without item numbers. */
export const volumeItem = (volume: number, item: number | null) =>
  item === null ? thaiNum(volume) : `${thaiNum(volume)}/${thaiNum(item)}`;

/** What stands after the @: "[ชื่อพระสูตร] [เล่ม/ข้อ]". */
export const tagLabel = (title: string, ref: string) => `${title} ${ref}`;
/** The same reference in a second edition within one text: the edition's name tells the two apart. */
export const editionLabel = (label: string, editionName: string) => `${label} (${editionName})`;

/** The reading room, at the tagged item. */
export const readerHref = (tag: Pick<BoardTagInput, 'path' | 'edition' | 'n'>) =>
  `/knowledge/tipitaka/${tag.path}?ed=${encodeURIComponent(tag.edition)}` +
  (tag.n === null ? '' : `#p${thaiNum(tag.n)}`);

const arabicDigits = (s: string) => s.replace(/[๐-๙]/g, (d) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)));

const VOLUME = String.raw`(?:เล่ม(?:ที่)?\s*)?(\d{1,2})`;
const BETWEEN = String.raw`(?:[/\-–:.]|ข้อ(?:ที่)?)`;
const VOLUME_ITEM = new RegExp(`^${VOLUME}(?:\\s*${BETWEEN}\\s*(\\d{1,5})?|\\s+(\\d{1,5}))?$`);

/** "๙/๑", "9-1", "เล่ม ๙ ข้อ ๑" or "เล่ม ๙" is a place in the corpus; anything else is a name. */
export function parseTextQuery(raw: string): TextQuery | null {
  const q = raw.trim();
  if (!q) return null;
  const m = VOLUME_ITEM.exec(arabicDigits(q));
  if (!m) return { name: q };
  const item = m[2] ?? m[3];
  return { volume: Number(m[1]), item: item ? Number(item) : null };
}

/** Longest text after "@" that is still looked up; past this it is prose, not a name. */
const QUERY_MAX = 60;

/** The "@…" that ends at the caret, or null. A finished tag is not one, and neither is an e-mail address. */
export function tagQueryAt(
  text: string,
  caret: number,
  tags: readonly { label: string }[],
): { start: number; q: string } | null {
  const start = text.lastIndexOf('@', caret - 1);
  if (caret < 1 || start < 0) return null;
  const q = text.slice(start + 1, caret);
  if (q.length > QUERY_MAX || q.includes('\n')) return null;
  if (/[A-Za-z0-9]/.test(text.charAt(start - 1))) return null;
  if (tags.some((x) => text.startsWith(x.label, start + 1))) return null;
  return { start, q };
}

/** Chips of a card or a thread: รูป ๓ · เสียง 00:12 · ลิงก์วิดีโอ. */
export const mediaChips = (m: BoardMediaSummary): string[] => [
  ...(m.images ? [t.media.images(thaiNum(m.images))] : []),
  ...(m.audio
    ? [m.audioSec === null ? t.media.audio : `${t.media.audio} ${clock(m.audioSec)}`]
    : []),
  ...(m.video ? [t.media.videoLink] : []),
];

/** Names of the tagged texts, each once (a card has room for a few). */
export const cardTags = (c: Pick<BoardThreadCard, 'tags'>, max = 3) =>
  c.tags.filter((x, i) => c.tags.findIndex((y) => y.path === x.path) === i).slice(0, max);

export { initial } from '@matchima/shared';

// ---- addresses ---------------------------------------------------------------------------------------------------

export const BOARD_HOME = '/pativedha/board';
export const threadHref = (id: string) => `${BOARD_HOME}/t/${encodeURIComponent(id)}`;
export const boardFileHref = (id: string) => `${BOARD_HOME}/media/${encodeURIComponent(id)}`;

const withQuery = (path: string, q: Record<string, string | number | null | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q))
    if (v !== null && v !== undefined && v !== '') p.set(k, String(v));
  // not p.size: Safari has it from 17 on, and without it every address here would lose its query
  const query = p.toString();
  return query ? `${path}?${query}` : path;
};
export const listHref = (q: {
  room?: BoardRoom;
  filter?: string;
  sutta?: string;
  sort?: string;
  page?: number;
}) =>
  withQuery(BOARD_HOME, {
    room: q.room,
    filter: q.filter === 'all' ? null : q.filter,
    sutta: q.sutta,
    sort: q.sort === 'reply' ? null : q.sort,
    page: q.page && q.page > 1 ? q.page : null,
  });
/** ตั้งกระทู้: empty, for a draft or a returned thread (`id`), or with one text already tagged (from the reading room). */
export const newThreadHref = (
  q: { id?: string; ref?: string; n?: number | null; ed?: string } = {},
) => withQuery(`${BOARD_HOME}/new`, q);
export const mineHref = (tab: string, page = 1) =>
  withQuery('/me/board', { tab: tab === 'threads' ? null : tab, page: page > 1 ? page : null });
export const loginHref = (next: string) => `/login?next=${encodeURIComponent(next)}`;
