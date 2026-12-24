import type { RemoteTrack, Room } from 'livekit-client';

/**
 * The browser's end of a live room: one connection, whose voice is played, and the member's own microphone. The only
 * file of the web app that uses livekit-client, which is loaded when a room is entered and not before.
 *
 * Nothing here records, exports or writes down what is said (owner decision 4, no-recording.test.ts). It plays the
 * people the api has put on the stage and nobody else: the server of the sound does not cancel a pass it has given out,
 * so someone who was sent away could come back for a moment before the api throws them out again (docs MO-13).
 */
export type SoundEnd = 'removed' | 'closed' | 'elsewhere' | 'lost';
export interface SoundNow {
  /** Who is heard right now (LivePersonView.id). */
  talking: ReadonlySet<string>;
  /** Whose microphone is on, as the connection knows it; someone it does not know is missing. */
  mics: ReadonlyMap<string, boolean>;
  /** The member's own microphone. */
  mic: boolean;
  /** The right to speak has arrived. Before that the server would not answer an attempt. */
  maySpeak: boolean;
  /** The browser plays no sound until the member presses something. */
  blocked: boolean;
  reconnecting: boolean;
}
export const SILENCE: SoundNow = {
  talking: new Set(),
  mics: new Map(),
  mic: false,
  maySpeak: false,
  blocked: false,
  reconnecting: false,
};

export interface SoundEvents {
  change(now: SoundNow): void;
  /** Something the api knows more about: a voice from outside the known stage, someone gone from it, a new right to speak. */
  news(): void;
  /** The microphone was turned off, and not by the member: by a host, or because the machine gave it up. */
  muted(): void;
  end(why: SoundEnd): void;
}

/** Longest wait for a connection. After it the page says so instead of standing still. */
const CONNECT_MS = 12_000;
/** The right to speak reaches the connection a moment after the api has given it. */
const RIGHT_MS = 5_000;

export class RoomSound {
  private room: Room | null = null;
  private stage: ReadonlySet<string> = new Set();
  private left = false;
  private pressing = false;
  private reconnecting = false;
  /** What plays each voice. Kept here: the library forgets a player before it says that its voice has ended. */
  private readonly players = new Map<RemoteTrack, HTMLMediaElement>();

  constructor(private readonly on: SoundEvents) {}

  /** Comes in to listen. Throws when there is no connection within CONNECT_MS. */
  async join(url: string, token: string): Promise<void> {
    const { AudioPresets, DisconnectReason, Room, RoomEvent, Track } =
      await import('livekit-client');
    if (this.left) return;
    const room = new Room({
      publishDefaults: { audioPreset: AudioPresets.speech, stopMicTrackOnMute: true },
    });
    this.room = room;
    const tell = () => this.tell();
    /**
     * Whoever is gone, or has no microphone left, is off the stage until the api says otherwise. Between two answers of
     * the api, a pass they kept would otherwise bring their voice back.
     */
    const off = (who: { identity: string }) => {
      if (this.stage.has(who.identity)) {
        this.stage = new Set([...this.stage].filter((id) => id !== who.identity));
        this.on.news();
      }
      tell();
    };
    const waiting = (yes: boolean) => () => {
      this.reconnecting = yes;
      tell();
    };
    room
      .on(RoomEvent.TrackPublished, (_, who) => {
        this.tune();
        tell();
        if (!this.stage.has(who.identity)) this.on.news();
      })
      .on(RoomEvent.TrackUnpublished, (_, who) => off(who))
      .on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== Track.Kind.Audio) return;
        this.stop(track);
        const player = track.attach();
        this.players.set(track, player);
        document.body.append(player);
      })
      .on(RoomEvent.TrackUnsubscribed, (track) => this.stop(track))
      .on(RoomEvent.TrackMuted, (_, who) => {
        if (who === room.localParticipant && !this.pressing) this.on.muted();
        tell();
      })
      .on(RoomEvent.TrackUnmuted, tell)
      .on(RoomEvent.LocalTrackPublished, tell)
      .on(RoomEvent.LocalTrackUnpublished, tell)
      .on(RoomEvent.ActiveSpeakersChanged, tell)
      .on(RoomEvent.AudioPlaybackStatusChanged, tell)
      .on(RoomEvent.ParticipantDisconnected, off)
      .on(RoomEvent.ParticipantPermissionsChanged, (_, who) => {
        if (who !== room.localParticipant) return;
        tell();
        this.on.news();
      })
      .on(RoomEvent.SignalReconnecting, waiting(true))
      .on(RoomEvent.Reconnecting, waiting(true))
      .on(RoomEvent.Reconnected, waiting(false))
      .on(RoomEvent.Disconnected, (why) => {
        this.silence();
        if (this.left) return;
        this.left = true;
        this.on.end(
          why === DisconnectReason.PARTICIPANT_REMOVED
            ? 'removed'
            : why === DisconnectReason.ROOM_DELETED
              ? 'closed'
              : why === DisconnectReason.DUPLICATE_IDENTITY
                ? 'elsewhere'
                : 'lost',
        );
      });
    let late: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        room.connect(url, token, { autoSubscribe: false }),
        new Promise((_, no) => {
          late = setTimeout(() => no(new Error('no connection')), CONNECT_MS);
        }),
      ]);
    } catch (e) {
      this.leave();
      throw e;
    } finally {
      clearTimeout(late);
    }
    if (this.left) return void room.disconnect();
    this.tune();
    this.tell();
  }

  /** The people whose voice is played: those on the stage, as the api last said. */
  hear(stage: ReadonlySet<string>) {
    this.stage = stage;
    this.tune();
    this.tell();
  }

  /** The member's own microphone; the sound goes out from here and nowhere else. */
  async mic(on: boolean, deviceId?: string): Promise<void> {
    if (!this.room) return;
    if (on) await this.right();
    this.pressing = true;
    try {
      await this.room.localParticipant.setMicrophoneEnabled(
        on,
        deviceId ? { deviceId } : undefined,
      );
    } finally {
      this.pressing = false;
      this.tell();
    }
  }

  /** Without the right the server gives no answer at all, so nothing is sent before it is there. */
  private async right(): Promise<void> {
    for (let waited = 0; !this.room?.localParticipant.permissions?.canPublish; waited += 100) {
      if (this.left || waited >= RIGHT_MS) throw new Error('no right to speak');
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  /** After a press: browsers play no sound before one. */
  async play(): Promise<void> {
    await this.room?.startAudio();
    this.tell();
  }

  leave() {
    this.left = true;
    this.silence();
    void this.room?.disconnect();
  }

  private silence() {
    for (const track of this.players.keys()) this.stop(track);
  }

  private stop(track: RemoteTrack) {
    track.detach();
    this.players.get(track)?.remove();
    this.players.delete(track);
  }

  private tune() {
    this.room?.remoteParticipants.forEach((p) =>
      p.trackPublications.forEach((pub) => {
        const wanted = pub.source === 'microphone' && this.stage.has(p.identity);
        if (pub.isDesired !== wanted) pub.setSubscribed(wanted);
      }),
    );
  }

  private tell() {
    const { room } = this;
    if (!room || this.left) return;
    const me = room.localParticipant;
    this.on.change({
      talking: new Set(
        room.activeSpeakers
          .filter((p) => p === me || this.stage.has(p.identity))
          .map((p) => p.identity),
      ),
      mics: new Map(
        [me, ...room.remoteParticipants.values()].map((p) => [p.identity, p.isMicrophoneEnabled]),
      ),
      mic: me.isMicrophoneEnabled,
      maySpeak: !!me.permissions?.canPublish,
      blocked: !room.canPlaybackAudio,
      reconnecting: this.reconnecting,
    });
  }
}

/** Live sound needs WebRTC, which the browser inside some apps does not have. */
export const canListen = () =>
  typeof RTCPeerConnection !== 'undefined' &&
  'addTransceiver' in RTCPeerConnection.prototype &&
  typeof WebSocket !== 'undefined';
export const hasMicrophone = () => !!globalThis.navigator?.mediaDevices?.getUserMedia;
/** Of a refusal of the browser: there is no microphone, rather than one that may not be used. */
export const micMissing = (e: unknown) =>
  ['NotFoundError', 'OverconstrainedError'].includes((e as { name?: string } | null)?.name ?? '');

/** The browser inside the LINE app: LINE opens an address with this parameter in the browser of the machine instead. */
export const inLine = (agent: string) => /\bLine\//i.test(agent);
export function outsideLine(href: string): string {
  const u = new URL(href);
  u.searchParams.set('openExternalBrowser', '1');
  return u.toString();
}
