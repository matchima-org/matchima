import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { BoardPage, HelpCard } from '@/components/board/frame';
import { EndedRoom } from '@/components/live/ended';
import { LiveRulesCard, NoRecordingNote } from '@/components/live/frame';
import { LiveRoom } from '@/components/live/live-room';
import { Refresh } from '@/components/live/refresh';
import { live as t } from '@/i18n/th-live';
import { liveRoom, requireLive } from '@/lib/live/api';
import { LIVE_HOME, liveHref } from '@/lib/live/text';
import { currentUser } from '@/lib/me';

export const dynamic = 'force-dynamic';
const find = cache(liveRoom);
type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  requireLive();
  const room = await find((await params).id);
  return { title: room?.title ?? t.title, robots: { index: false } };
}

/** /pativedha/live/[id]: the room of a listener, of its host, planned, or over (MC-Live-Room · Host · Ended). */
export default async function LiveRoomPage({ params }: Params) {
  requireLive();
  const { id } = await params;
  const [room, me] = await Promise.all([find(id), currentUser()]);
  if (!room) notFound();
  return (
    <BoardPage back={LIVE_HOME} next={liveHref(room.id)}>
      {room.status === 'ENDED' ? (
        <EndedRoom room={room} help={<HelpCard />} />
      ) : (
        <>
          {/* a room that is full for this reader is looked at again too: a place may be free by then */}
          {(room.status === 'SCHEDULED' || room.shut) && (
            <Refresh path={`/live/rooms/${room.id}`} />
          )}
          <LiveRoom
            room={room}
            member={!!me}
            parts={{ note: <NoRecordingNote />, rules: <LiveRulesCard />, help: <HelpCard /> }}
          />
        </>
      )}
    </BoardPage>
  );
}
