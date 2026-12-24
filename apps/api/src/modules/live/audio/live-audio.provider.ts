/**
 * The company or server that carries the sound of a live room, behind one interface (docs/PRD.md §16). The api decides
 * who may be in a room and who may speak; the provider enforces it on the sound itself.
 *
 * There is no method to record, export or transcribe, and none may be added: owner decision 4. A test reads this folder
 * and fails when anything of the kind appears (no-recording.spec.ts).
 */
export interface LiveSeen {
  /** LivePerson.id */
  id: string;
  /** The provider lets this person send sound. */
  canSpeak: boolean;
  /** The provider carries sound from this person now: a microphone that is not muted. */
  micOn: boolean;
}

export interface LiveAudioProvider {
  /** Where a browser connects; null = there is no sound to connect to (the fake). */
  readonly url: string | null;
  /** Makes the room ready to be entered. Safe to call again. */
  openRoom(room: string): Promise<void>;
  /** Everyone out, room gone. Safe to call again, also for a room that is not there. */
  closeRoom(room: string): Promise<void>;
  /** Rooms the provider holds at this moment, ours only. */
  openRooms(): Promise<string[]>;
  /**
   * A pass for one person into one room, good for about a minute. It never carries the right to speak, not even for a
   * host: that right is only ever given by setSpeaker, so a pass kept from earlier is worth nothing on the stage.
   */
  token(room: string, person: string): Promise<string>;
  /** Who is there. [] for a room that is not there. */
  people(room: string): Promise<LiveSeen[]>;
  /** Gives or takes the right to send sound, at once. Taking it also ends the sound that is being sent. */
  setSpeaker(room: string, person: string, on: boolean): Promise<void>;
  /** Turns a microphone off. Its owner can turn it on again while they may speak. */
  mute(room: string, person: string): Promise<void>;
  /** Out of the room. Safe to call for someone who already left. */
  remove(room: string, person: string): Promise<void>;
}

export const LIVE_AUDIO = Symbol('LIVE_AUDIO');
