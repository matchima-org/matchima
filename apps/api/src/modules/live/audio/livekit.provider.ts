import { AccessToken, RoomServiceClient, TrackSource, TwirpError } from 'livekit-server-sdk';
import type { LiveAudioProvider, LiveSeen } from './live-audio.provider';

/** Lets a server that also serves something else tell our rooms from its own. */
const PREFIX = 'matchima-';
/** Seconds. Only the first connection looks at it; a browser that is already in stays in. */
const TOKEN_TTL = 60;
/** Seconds the provider keeps a room nobody is in. Closing is the api's decision, so this only has to outlast it. */
const EMPTY_TIMEOUT = 3600;
const REQUEST_TIMEOUT = 5;

const LISTEN = {
  canPublish: false,
  canPublishData: false,
  canPublishSources: [] as TrackSource[],
  canSubscribe: true,
  canUpdateMetadata: false,
};
const SPEAK = { ...LISTEN, canPublish: true, canPublishSources: [TrackSource.MICROPHONE] };

const gone = (e: unknown) =>
  e instanceof TwirpError && (e.status === 404 || e.code === 'not_found');

/**
 * LiveKit, the open source server (owner decision 2026-12-24). Uses its room service only: rooms, people, permissions,
 * mute, remove. Its recording, export and transcription services are separate programs that are not installed, and
 * nothing here can call them.
 */
export class LiveKitProvider implements LiveAudioProvider {
  private readonly rooms: RoomServiceClient;

  constructor(
    readonly url: string,
    http: string,
    private readonly key: string,
    private readonly secret: string,
  ) {
    this.rooms = new RoomServiceClient(http, key, secret, {
      requestTimeout: REQUEST_TIMEOUT,
      failover: false,
    });
  }

  async openRoom(room: string) {
    await this.rooms.createRoom({
      name: PREFIX + room,
      emptyTimeout: EMPTY_TIMEOUT,
      departureTimeout: EMPTY_TIMEOUT,
    });
  }

  async closeRoom(room: string) {
    await this.rooms.deleteRoom(PREFIX + room).catch((e: unknown) => {
      if (!gone(e)) throw e;
    });
  }

  async openRooms() {
    const all = await this.rooms.listRooms();
    return all.filter((r) => r.name.startsWith(PREFIX)).map((r) => r.name.slice(PREFIX.length));
  }

  token(room: string, person: string) {
    const t = new AccessToken(this.key, this.secret, { identity: person, ttl: TOKEN_TTL });
    t.addGrant({
      roomJoin: true,
      room: PREFIX + room,
      canPublish: false,
      canPublishData: false,
      canPublishSources: [],
      canSubscribe: true,
      canUpdateOwnMetadata: false,
    });
    return t.toJwt();
  }

  async people(room: string): Promise<LiveSeen[]> {
    const all = await this.rooms.listParticipants(PREFIX + room).catch((e: unknown) => {
      if (gone(e)) return [];
      throw e;
    });
    return all.map((p) => ({
      id: p.identity,
      canSpeak: p.permission?.canPublish ?? false,
      micOn: p.tracks.some((t) => !t.muted),
    }));
  }

  async setSpeaker(room: string, person: string, on: boolean) {
    await this.rooms
      .updateParticipant(PREFIX + room, person, { permission: on ? SPEAK : LISTEN })
      .catch((e: unknown) => {
        // They left in the meantime. Coming back they are a listener again, whatever their pass says.
        if (!gone(e)) throw e;
      });
  }

  async mute(room: string, person: string) {
    const name = PREFIX + room;
    const p = await this.rooms.getParticipant(name, person).catch((e: unknown) => {
      if (gone(e)) return null;
      throw e;
    });
    for (const t of p?.tracks ?? [])
      if (!t.muted) await this.rooms.mutePublishedTrack(name, person, t.sid, true);
  }

  async remove(room: string, person: string) {
    await this.rooms
      .removeParticipant(PREFIX + room, person, {
        // Cancels the passes given before now. The open source server (1.14.1) ignores it: LiveSyncService sends out
        // whoever comes back with one.
        revokeTokenTs: BigInt(Math.floor(Date.now() / 1000)),
      })
      .catch((e: unknown) => {
        if (!gone(e)) throw e;
      });
  }
}
