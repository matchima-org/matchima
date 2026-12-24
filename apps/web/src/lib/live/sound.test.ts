import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Stand-in for the sound library: remembers what it was told, and fires the events the real one fires. */
const lk = vi.hoisted(() => {
  type Fn = (...a: unknown[]) => void;
  class Room {
    static last: Room;
    static answer: () => Promise<void> = () => Promise.resolve();
    handlers = new Map<string, Fn[]>();
    remoteParticipants = new Map<string, unknown>();
    activeSpeakers: unknown[] = [];
    canPlaybackAudio = true;
    connect = vi.fn(() => Room.answer());
    disconnect = vi.fn(() => Promise.resolve());
    startAudio = vi.fn(() => Promise.resolve());
    localParticipant = {
      identity: 'me',
      isMicrophoneEnabled: false,
      permissions: { canPublish: false },
      setMicrophoneEnabled: vi.fn((_on: boolean, _o?: unknown) => Promise.resolve()),
    };
    constructor(readonly options: unknown) {
      Room.last = this;
    }
    on(name: string, fn: Fn) {
      this.handlers.set(name, [...(this.handlers.get(name) ?? []), fn]);
      return this;
    }
    fire(name: string, ...a: unknown[]) {
      this.handlers.get(name)?.forEach((fn) => fn(...a));
    }
  }
  const same = new Proxy({}, { get: (_, k) => String(k) });
  return { Room, same };
});
vi.mock('livekit-client', () => ({
  Room: lk.Room,
  RoomEvent: lk.same,
  DisconnectReason: lk.same,
  AudioPresets: { speech: { maxBitrate: 24_000 } },
  Track: { Kind: { Audio: 'audio' } },
}));

import { inLine, outsideLine, RoomSound, type SoundEvents, type SoundNow } from './sound';

const person = (identity: string, sources = ['microphone']) => {
  const tracks = sources.map((source) => {
    const t = {
      source,
      isDesired: false,
      track: undefined,
      setSubscribed: vi.fn((yes: boolean) => void (t.isDesired = yes)),
    };
    return t;
  });
  const list = new Map(tracks.map((t, i) => [`${identity}-${i}`, t]));
  return {
    identity,
    isMicrophoneEnabled: true,
    trackPublications: list,
    audioTrackPublications: list,
    tracks,
  };
};

describe('RoomSound', () => {
  let now: SoundNow | undefined;
  const on = { news: vi.fn(), muted: vi.fn(), end: vi.fn() };
  const events: SoundEvents = { ...on, change: (x) => void (now = x) };
  const joined = async (...people: ReturnType<typeof person>[]) => {
    const sound = new RoomSound(events);
    await sound.join('wss://sound.example.com', 'pass');
    const room = lk.Room.last;
    people.forEach((p) => room.remoteParticipants.set(p.identity, p));
    return { sound, room };
  };
  beforeEach(() => {
    now = undefined;
  });
  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    lk.Room.answer = () => Promise.resolve();
  });

  it('comes in to listen and takes no sound by itself', async () => {
    const { room } = await joined();
    expect(room.connect).toHaveBeenCalledWith('wss://sound.example.com', 'pass', {
      autoSubscribe: false,
    });
    expect(room.localParticipant.setMicrophoneEnabled).not.toHaveBeenCalled();
    expect(now).toMatchObject({ mic: false, maySpeak: false });
  });

  it('plays the microphones of the stage the api knows, and stops when someone leaves it', async () => {
    const [host, intruder] = [person('host', ['microphone', 'screen_share_audio']), person('x')];
    const { sound } = await joined(host, intruder);
    sound.hear(new Set(['host']));
    expect(host.tracks.map((t) => t.isDesired)).toEqual([true, false]);
    expect(intruder.tracks[0]!.isDesired).toBe(false);
    sound.hear(new Set());
    expect(host.tracks[0]!.isDesired).toBe(false);
  });

  it('leaves no player in the page, when a voice ends and when the member goes', async () => {
    const { sound, room } = await joined();
    // as the library does it: its own detach comes before the news, so a later one gives nothing back
    const voice = () => ({
      kind: 'audio',
      attach: () => document.createElement('audio'),
      detach: vi.fn(() => []),
    });
    const [a, b] = [voice(), voice()];
    room.fire('TrackSubscribed', a);
    room.fire('TrackSubscribed', b);
    expect(document.querySelectorAll('audio')).toHaveLength(2);
    room.fire('TrackUnsubscribed', a);
    expect(document.querySelectorAll('audio')).toHaveLength(1);
    sound.leave();
    expect(b.detach).toHaveBeenCalled();
    expect(document.querySelectorAll('audio')).toHaveLength(0);
  });
  it('asks the api about a voice it does not know and plays nothing of it meanwhile', async () => {
    const back = person('sent-away');
    const { sound, room } = await joined(back);
    sound.hear(new Set(['host']));
    room.fire('TrackPublished', {}, back);
    expect(on.news).toHaveBeenCalledTimes(1);
    expect(back.tracks[0]!.setSubscribed).not.toHaveBeenCalledWith(true);
    room.activeSpeakers = [back];
    room.fire('ActiveSpeakersChanged');
    expect(now?.talking.size).toBe(0);
  });

  it.each([
    ['is gone', 'ParticipantDisconnected'],
    ['has no microphone left', 'TrackUnpublished'],
  ])('takes whoever %s off the stage until the api says otherwise', async (_, event) => {
    const [host, back, listener] = [person('host'), person('sent-away'), person('listener', [])];
    const { sound, room } = await joined(host, back, listener);
    sound.hear(new Set(['host', 'sent-away']));
    const leaves = (who: unknown) =>
      room.fire(event, ...(event === 'TrackUnpublished' ? [{}, who] : [who]));
    leaves(back);
    expect(on.news).toHaveBeenCalledTimes(1);
    // the same person again, with a pass they kept: not played, although the api has not answered yet
    const again = person('sent-away');
    room.remoteParticipants.set('sent-away', again);
    room.fire('TrackPublished', {}, again);
    expect(again.tracks[0]!.isDesired).toBe(false);
    expect(host.tracks[0]!.isDesired).toBe(true);
    sound.hear(new Set(['host', 'sent-away']));
    expect(again.tracks[0]!.isDesired).toBe(true);
    // a full room does not ask the api each time a listener goes home
    on.news.mockClear();
    leaves(listener);
    expect(on.news).not.toHaveBeenCalled();
  });

  it('asks again when the right to speak comes or goes, for the member alone', async () => {
    const { room } = await joined();
    room.fire('ParticipantPermissionsChanged', {}, person('other'));
    expect(on.news).not.toHaveBeenCalled();
    room.localParticipant.permissions = { canPublish: true };
    room.fire('ParticipantPermissionsChanged', {}, room.localParticipant);
    expect(on.news).toHaveBeenCalledTimes(1);
    expect(now?.maySpeak).toBe(true);
  });

  it('turns the chosen microphone on, and tells a mute of the host from the member’s own', async () => {
    const { sound, room } = await joined();
    const me = room.localParticipant;
    me.permissions = { canPublish: true };
    me.setMicrophoneEnabled.mockImplementation((yes: boolean) => {
      me.isMicrophoneEnabled = yes;
      if (!yes) room.fire('TrackMuted', {}, me);
      return Promise.resolve();
    });
    await sound.mic(true, 'usb');
    expect(me.setMicrophoneEnabled).toHaveBeenCalledWith(true, { deviceId: 'usb' });
    expect(now?.mic).toBe(true);
    await sound.mic(false);
    expect(on.muted).not.toHaveBeenCalled();
    room.fire('TrackMuted', {}, me);
    expect(on.muted).toHaveBeenCalledTimes(1);
  });

  it('waits for the right to speak before it turns a microphone on, and not for ever', async () => {
    const { sound, room } = await joined();
    const me = room.localParticipant;
    vi.useFakeTimers();
    const on = sound.mic(true);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(me.setMicrophoneEnabled).not.toHaveBeenCalled();
    me.permissions = { canPublish: true };
    await vi.advanceTimersByTimeAsync(100);
    await on;
    expect(me.setMicrophoneEnabled).toHaveBeenCalledExactlyOnceWith(true, undefined);
    me.permissions = { canPublish: false };
    const refused = expect(sound.mic(true)).rejects.toThrow('no right to speak');
    await vi.advanceTimersByTimeAsync(5_000);
    await refused;
    // turning it off needs no right
    await sound.mic(false);
    expect(me.setMicrophoneEnabled).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['PARTICIPANT_REMOVED', 'removed'],
    ['ROOM_DELETED', 'closed'],
    ['DUPLICATE_IDENTITY', 'elsewhere'],
    ['SIGNAL_CLOSE', 'lost'],
  ])('says why it ended: %s', async (reason, why) => {
    const { room } = await joined();
    room.fire('Disconnected', reason);
    expect(on.end).toHaveBeenCalledExactlyOnceWith(why);
  });

  it('says nothing when the member leaves, and lets the connection go', async () => {
    const { sound, room } = await joined();
    sound.leave();
    room.fire('Disconnected', 'CLIENT_INITIATED');
    expect(room.disconnect).toHaveBeenCalled();
    expect(on.end).not.toHaveBeenCalled();
  });

  it('gives up on a connection that never comes, instead of standing still', async () => {
    vi.useFakeTimers();
    lk.Room.answer = () => new Promise(() => undefined);
    const failed = expect(new RoomSound(events).join('wss://x', 'pass')).rejects.toThrow(
      'no connection',
    );
    await vi.dynamicImportSettled();
    await vi.advanceTimersByTimeAsync(12_000);
    await failed;
    expect(lk.Room.last.disconnect).toHaveBeenCalled();
    expect(on.end).not.toHaveBeenCalled();
  });
});

describe('the browser inside LINE', () => {
  it('is known by its name', () => {
    expect(
      inLine('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148 Safari Line/14.2.0'),
    ).toBe(true);
    expect(
      inLine('Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/17.4 Safari/605.1.15'),
    ).toBe(false);
    expect(inLine('Mozilla/5.0 (X11; Online/1.0)')).toBe(false);
  });
  it('is asked to open the same page outside itself', () => {
    expect(outsideLine('https://matchima.org/pativedha/live/r1?a=1')).toBe(
      'https://matchima.org/pativedha/live/r1?a=1&openExternalBrowser=1',
    );
  });
});
