import 'server-only';
import type { BoardConfigView, BoardReaderView } from '@matchima/shared';
import { boardEnabled } from '@matchima/shared';
import { notFound } from 'next/navigation';
import { api, ApiError, apiByIdOrNull } from '../api';

/** First line of every board page: with the switch off (default, and always in preview) the page is a 404. */
export function requireBoard(): void {
  if (!boardEnabled()) notFound();
}

/** Board reads are never cached: what a moderator hides must be gone at once. */
export const boardApi = <T>(path: string) => api<T>(path, { auth: 'optional' });
/** null when the api says 404 (not there, or not for this visitor) or 400 (an id that cannot be one). */
export const boardApiOrNull = <T>(path: string) => apiByIdOrNull<T>(path, { auth: 'optional' });

export const boardConfig = () => boardApi<BoardConfigView>('/board/config');

export const isSignedOut = (e: unknown) => e instanceof ApiError && e.status === 401;

/**
 * Threads that quote a text, for the reading room. null with the board off, and also when the board cannot answer:
 * reading the text never depends on ลานสนทนา.
 */
export async function readerThreads(path: string): Promise<BoardReaderView | null> {
  if (!boardEnabled()) return null;
  try {
    const r = await boardApi<BoardReaderView>(`/board/reader?path=${encodeURIComponent(path)}`);
    return r.total > 0 ? r : null;
  } catch (e) {
    console.warn('board: reader threads unavailable', e instanceof ApiError ? e.status : 'network');
    return null;
  }
}
