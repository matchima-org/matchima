import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Owner decision 4: the sound of a live room is never recorded, exported or written down. The api has the same test for
 * what it asks of the provider (apps/api/src/modules/live/no-recording.spec.ts); this one is about the browser.
 */
const SRC = path.resolve(__dirname, '../..');
const LIVE = ['lib/live', 'components/live', 'app/pativedha/live', 'app/admin/(panel)/live'];

function* files(dir: string): Generator<string> {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(p);
    else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) yield p;
  }
}
const read = (dir: string) =>
  [...files(path.join(SRC, dir))].map((f) => ({
    name: path.relative(SRC, f),
    code: fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ''),
  }));

describe('nothing in the browser keeps the sound of a room', () => {
  const live = LIVE.flatMap(read);

  it('looks at the real files', () => {
    expect(live.map((f) => f.name)).toEqual(
      expect.arrayContaining(['lib/live/sound.ts', 'components/live/live-room.tsx']),
    );
  });
  it('uses no recorder, no copy of the stream and no transcript', () => {
    const banned =
      /MediaRecorder|captureStream|createMediaStreamDestination|createScriptProcessor|AudioWorklet|MediaStreamTrackProcessor|SpeechRecognition|egress|ingress|transcri|use-recorder|\bdownload\b/i;
    expect(live.filter((f) => banned.test(f.code)).map((f) => f.name)).toEqual([]);
  });
  it('talks to the sound library in one file, which nothing else goes around', () => {
    const users = read('.')
      .filter((f) => /from ['"]livekit-client|import\(['"]livekit-client/.test(f.code))
      .map((f) => f.name);
    expect(users).toEqual(['lib/live/sound.ts']);
  });
  it('calls only what listening and speaking need', () => {
    const { code } = live.find((f) => f.name === 'lib/live/sound.ts')!;
    const used = /const \{([^}]*)\}\s*=\s*await import\(\s*'livekit-client'\s*\)/.exec(code)![1]!;
    expect(used.split(',').flatMap((x) => x.trim() || [])).toEqual([
      'AudioPresets',
      'DisconnectReason',
      'Room',
      'RoomEvent',
      'Track',
    ]);
  });
});
