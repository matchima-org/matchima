import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Owner decision 4 and pass criterion 6: nothing in the api records, exports or transcribes a live room. LiveKit can do
 * all three through services of its own, so this test holds the code to the few calls it needs.
 */
const SRC = join(__dirname, '../..');
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory()
      ? files(join(dir, f.name))
      : f.name.endsWith('.ts') && !f.name.endsWith('.spec.ts')
        ? [join(dir, f.name)]
        : [],
  );
const code = files(SRC).map((f) => ({
  file: relative(SRC, f),
  // Comments may say what is not done; only code counts.
  text: readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ''),
}));

describe('no recording of a live room', () => {
  it('only one file talks to LiveKit, and imports nothing but rooms and passes', () => {
    const using = code.filter((c) => /livekit-server-sdk|@livekit\//.test(c.text));
    expect(using.map((c) => c.file)).toEqual(['modules/live/audio/livekit.provider.ts']);
    const names = /import \{([^}]*)\} from 'livekit-server-sdk'/.exec(using[0]!.text)![1]!;
    expect(names.split(',').map((n) => n.trim())).toEqual([
      'AccessToken',
      'RoomServiceClient',
      'TrackSource',
      'TwirpError',
    ]);
  });
  it('calls only what opens, closes and watches a room and what gives or takes a microphone', () => {
    const { text } = code.find((c) => c.file.endsWith('livekit.provider.ts'))!;
    const calls = new Set([...text.matchAll(/this\.rooms\s*\.(\w+)/g)].map((m) => m[1]));
    expect([...calls].sort()).toEqual([
      'createRoom',
      'deleteRoom',
      'getParticipant',
      'listParticipants',
      'listRooms',
      'mutePublishedTrack',
      'removeParticipant',
      'updateParticipant',
    ]);
  });
  it('never names a recording, an export, a transcript or an agent in the code of live rooms', () => {
    for (const c of code.filter((x) => /(^|\/)live/.test(x.file)))
      expect([
        c.file,
        /egress|ingress|recorder|recording|roomRecord|transcri|agent|webhook/i.exec(c.text)?.[0],
      ]).toEqual([c.file, undefined]);
  });
});
