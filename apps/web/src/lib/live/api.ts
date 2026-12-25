import 'server-only';
import { type LiveListView, liveEnabled, type LiveRoomCard } from '@matchima/shared';
import { notFound } from 'next/navigation';
import { api, ApiError, apiByIdOrNull } from '../api';

/** First line of every page of ห้องสนทนาสด: with the switch off (default, and always in preview) the page is a 404. */
export function requireLive(): void {
  if (!liveEnabled()) notFound();
}

/** Never cached: a room opens and closes from one second to the next. */
export const liveRooms = () => api<LiveListView>('/live/rooms', { auth: 'optional' });
/** null when the api says 404, or 400 for an id that cannot be one. */
export const liveRoom = (id: string) =>
  apiByIdOrNull<LiveRoomCard>(`/live/rooms/${encodeURIComponent(id)}`, { auth: 'optional' });

/**
 * เตือนฉันเมื่อเปิดห้อง, on the web: rooms the member asked about that are open now. Empty with the switch off, and also
 * when the api cannot answer: the page that shows them does not depend on it.
 */
export async function openedForMe(): Promise<LiveRoomCard[]> {
  if (!liveEnabled()) return [];
  try {
    return (await liveRooms()).live.filter((r) => r.reminder);
  } catch (e) {
    console.warn('live: rooms unavailable', e instanceof ApiError ? e.status : 'network');
    return [];
  }
}
