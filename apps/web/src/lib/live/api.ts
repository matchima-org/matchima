import 'server-only';
import {
  type LiveCancelledNotice,
  type LiveListView,
  liveEnabled,
  type LiveRoomCard,
} from '@matchima/shared';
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

export interface LiveNotices {
  /** Rooms the member asked about that are open now. */
  opened: LiveRoomCard[];
  /** Rooms the member asked about that the team cancelled, until the time they were planned for. */
  cancelled: LiveCancelledNotice[];
}
export const noticesOf = (list: LiveListView): LiveNotices => ({
  opened: list.live.filter((r) => r.reminder),
  cancelled: list.cancelled,
});

/**
 * เตือนฉันเมื่อเปิดห้อง, on the web: what the member who asked is told. Empty with the switch off, and also when the api
 * cannot answer: the page that shows them does not depend on it.
 */
export async function noticesForMe(): Promise<LiveNotices> {
  const none = { opened: [], cancelled: [] };
  if (!liveEnabled()) return none;
  try {
    return noticesOf(await liveRooms());
  } catch (e) {
    console.warn('live: rooms unavailable', e instanceof ApiError ? e.status : 'network');
    return none;
  }
}
