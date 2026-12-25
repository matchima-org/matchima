import type { LiveAudioProvider, LiveSeen } from './live-audio.provider';

interface Inside {
  canSpeak: boolean;
  micOn: boolean;
}

/**
 * Stand-in without any sound, for tests and for looking at pages. It keeps the rules of the real one: a pass opens the
 * door and nothing else, only setSpeaker lets anyone speak, and a room takes as many people as it was made for. Asking
 * for a pass counts as walking in, because there is no browser to connect. env.ts refuses it in production.
 */
export class FakeAudioProvider implements LiveAudioProvider {
  readonly url = null;
  private readonly rooms = new Map<string, Map<string, Inside>>();
  /** The most each room takes, as the real server holds it: set when the room is made. */
  private readonly caps = new Map<string, number>();
  /** Everything it was asked to do, for tests. */
  readonly calls: string[] = [];
  /** Set by tests: every call fails, as if the server could not be reached. */
  down = false;
  /** Set by tests: turning these people's microphones off fails, while the rest works. */
  readonly deaf = new Set<string>();

  private room(room: string, what: string) {
    if (this.down) throw new Error('sound provider unreachable');
    this.calls.push(what);
    return this.rooms.get(room);
  }

  async openRoom(room: string, people: number) {
    this.room(room, `open ${room} for ${people}`);
    // as the real one: the number of a room that is there stays, unless nobody is in it
    if (!this.rooms.get(room)?.size) {
      this.rooms.set(room, new Map());
      this.caps.set(room, people);
    }
  }
  async closeRoom(room: string) {
    this.room(room, `close ${room}`);
    this.rooms.delete(room);
    this.caps.delete(room);
  }
  async openRooms() {
    this.room('', 'list');
    return [...this.rooms.keys()];
  }
  async token(room: string, person: string) {
    const r = this.room(room, `token ${person}`);
    if (!r) throw new Error('no such room');
    this.enter(room, person);
    return `fake.${room}.${person}`;
  }
  /** false = the room is as full as it was made for. Whoever is in it already just comes in again. */
  private enter(room: string, person: string): boolean {
    const r = this.rooms.get(room);
    if (!r) return false;
    if (!r.has(person) && r.size >= (this.caps.get(room) ?? Infinity)) return false;
    r.set(person, { canSpeak: false, micOn: false });
    return true;
  }
  /** The most a room takes, for tests. undefined = no such room. */
  capOf(room: string): number | undefined {
    return this.caps.get(room);
  }
  async people(room: string): Promise<LiveSeen[]> {
    return [...(this.room(room, `people ${room}`) ?? [])].map(([id, p]) => ({ id, ...p }));
  }
  async setSpeaker(room: string, person: string, on: boolean) {
    const p = this.room(room, `${on ? 'allow' : 'stop'} ${person}`)?.get(person);
    if (p) Object.assign(p, { canSpeak: on, micOn: on && p.micOn });
  }
  async mute(room: string, person: string) {
    if (this.deaf.has(person)) throw new Error('sound provider did not answer');
    const p = this.room(room, `mute ${person}`)?.get(person);
    if (p) p.micOn = false;
  }
  async remove(room: string, person: string) {
    this.room(room, `remove ${person}`)?.delete(person);
  }

  // ---- what a browser would do, for tests -------------------------------------------------------------------------

  /** Comes in with a pass, new or kept from earlier. false = the door is shut, or the room is full. */
  connect(pass: string): boolean {
    const [, room, person] = pass.split('.') as [string, string, string];
    return this.enter(room, person);
  }
  disconnect(room: string, person: string) {
    this.rooms.get(room)?.delete(person);
  }
  /** Turns the microphone on. false = refused, no sound goes out. */
  speak(room: string, person: string): boolean {
    const p = this.rooms.get(room)?.get(person);
    if (!p?.canSpeak) return false;
    p.micOn = true;
    return true;
  }
}
