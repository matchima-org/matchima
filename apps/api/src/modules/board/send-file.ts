import type { FastifyReply } from 'fastify';

export interface FileToSend {
  body: Buffer;
  mimeType: string;
  /** Anyone may read it right now. */
  isPublic: boolean;
}

/** One `bytes=` range, or null when the header asks for something else (then the whole file is sent). */
export function parseRange(
  header: string | undefined,
  size: number,
): { start: number; end: number } | 'unsatisfiable' | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start >= size || start > end ? 'unsatisfiable' : { start, end };
}

/**
 * Board files are answered by the api itself, never by a link to the storage, so hiding or deleting a post takes its
 * files away with it. Browsers may keep a public file for one minute; anything else is not kept at all.
 * Range requests are answered because Safari plays no sound without them.
 */
export function sendFile(reply: FastifyReply, f: FileToSend, rangeHeader?: string) {
  const size = f.body.length;
  void reply
    .header('content-type', f.mimeType)
    .header('x-content-type-options', 'nosniff')
    .header('content-disposition', 'inline')
    .header('accept-ranges', 'bytes')
    .header('cache-control', f.isPublic ? 'private, max-age=60' : 'no-store');
  const range = parseRange(rangeHeader, size);
  if (range === 'unsatisfiable')
    return reply.status(416).header('content-range', `bytes */${size}`).send();
  if (!range) return reply.send(f.body);
  return reply
    .status(206)
    .header('content-range', `bytes ${range.start}-${range.end}/${size}`)
    .send(f.body.subarray(range.start, range.end + 1));
}
