import type { LiveAudioProvider, LiveSeen } from './live-audio.provider';

interface Inside {
  canSpeak: boolean;
  micOn: boolean;
}

/**
 * Stand-in without any sound, for tests and for looking at pages. It keeps the rules of the real one: a pass opens the
 * door and nothing else, and only setSpeaker lets anyone speak. Asking for a pass counts as walking in, because there
 * is no browser to connect. env.ts refuses it in production.
 */
export class FakeAudioProvider implements LiveAudioProvider {
  readonly url = null;
  private readonly rooms = new Map<string, Map<string, Inside>>();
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

  async openRoom(room: string) {
    this.room(room, `open ${room}`);
    if (!this.rooms.has(room)) this.rooms.set(room, new Map());
  }
  async closeRoom(room: string) {
    this.room(room, `close ${room}`);
    this.rooms.delete(room);
  }
  async openRooms() {
    this.room('', 'list');
    return [...this.rooms.keys()];
  }
  async token(room: string, person: string) {
    const r = this.room(room, `token ${person}`);
    if (!r) throw new Error('no such room');
    r.set(person, { canSpeak: false, micOn: false });
    return `fake.${room}.${person}`;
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

  /** Comes in with a pass, new or kept from earlier. false = the door is shut. */
  connect(pass: string): boolean {
    const [, room, person] = pass.split('.') as [string, string, string];
    const r = this.rooms.get(room);
    r?.set(person, { canSpeak: false, micOn: false });
    return !!r;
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
