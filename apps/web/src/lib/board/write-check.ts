import 'server-only';
import { boardEnabled, BoardTagInput, liveEnabled } from '@matchima/shared';
import { z } from 'zod';
import { board as t } from '@/i18n/th-board';
import { resolveTags } from './suttas';

const Tags = z.array(BoardTagInput).max(20);
/** Larger than any text the form can send. */
const MAX_JSON = 512 * 1024;

export interface Refusal {
  status: number;
  code: string;
  message: string;
}

/** The writes that carry @ tags: threads and replies of ลานสนทนา, and the schedule of ห้องสนทนาสด in /admin. */
export const writesTags = (method: string, path: string[]) => {
  if (method !== 'POST' && method !== 'PATCH') return false;
  const [a, b, c] = path;
  return a === 'admin'
    ? liveEnabled() && b === 'live' && c === 'rooms'
    : boardEnabled() && a === 'board' && (b === 'threads' || b === 'replies');
};

/**
 * The api knows nothing about the corpus, so its tags are checked here, on the way in: names and references come from
 * the corpus connector, never from the browser. Everything else in the body is the api's to check.
 */
export async function withCheckedTags(
  body: ArrayBuffer,
): Promise<{ body: ArrayBuffer } | { refusal: Refusal }> {
  const refuse = (status: number, code: string, message: string) => ({
    refusal: { status, code, message },
  });
  // Nothing was sent, so no tag was: ยกเลิกห้อง of /admin/live is such a write.
  if (!body.byteLength) return { body };
  if (body.byteLength > MAX_JSON) return refuse(413, 'VALIDATION', t.errors.generic);
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return refuse(400, 'VALIDATION', t.errors.generic);
  }
  if (!json || typeof json !== 'object' || !('tags' in json)) return { body };
  const sent = Tags.safeParse(json.tags);
  if (!sent.success) return refuse(400, 'VALIDATION', t.tagErrors.invalid);
  if (!sent.data.length) return { body };
  const tags = await resolveTags(sent.data);
  if (tags === 'invalid') return refuse(400, 'VALIDATION', t.tagErrors.invalid);
  if (tags === 'unavailable') return refuse(503, 'CORPUS_UNAVAILABLE', t.tagErrors.unavailable);
  return {
    body: new TextEncoder().encode(JSON.stringify({ ...json, tags })).buffer as ArrayBuffer,
  };
}
