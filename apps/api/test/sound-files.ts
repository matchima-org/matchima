import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * A real sound file of test/fixtures/sound, with a title, an artist, a place, a device, a comment and a day written
 * into it (make.sh in that folder made them).
 */
export const taggedSound = (name: string) => readFileSync(join(__dirname, 'fixtures/sound', name));
export const SOUND_TITLE = 'MATCHIMA-TITLE-7Q';
export const SOUND_PLACE = '+13.7500+100.5000';
/** Every word make.sh wrote: title, artist, device, comment, place, day, and the name of the program that wrote the file. */
export const SOUND_WORDS = [
  SOUND_TITLE,
  'MATCHIMA-ARTIST-7Q',
  'MATCHIMA-DEVICE-7Q',
  'MATCHIMA-COMMENT-7Q',
  SOUND_PLACE,
  '2001-02-03',
  'Lavf',
];

/** Small, silent sound files built byte by byte: only the headers matter to the tests. */
const u32le = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
const u32be = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
export const text = (s: string) => Buffer.from(s, 'latin1');

export const wavFile = (seconds: number, declared?: number) => {
  const rate = 8000;
  const data = Buffer.alloc(rate * seconds);
  return Buffer.concat([
    text('RIFF'),
    u32le(36 + data.length),
    text('WAVEfmt '),
    u32le(16),
    Buffer.from([1, 0, 1, 0]),
    u32le(rate),
    u32le(rate),
    Buffer.from([1, 0, 8, 0]),
    text('data'),
    u32le(declared ?? data.length),
    data,
  ]);
};
/** MPEG 1 layer III, 128 kbps, 44.1 kHz: 417-byte frames of 1152 samples. */
export const mp3File = (frames: number, id3 = false) => {
  const frame = Buffer.alloc(417);
  frame.set([0xff, 0xfb, 0x90, 0x00]);
  const tag = Buffer.concat([text('ID3'), Buffer.from([4, 0, 0, 0, 0, 0, 20]), Buffer.alloc(20)]);
  return Buffer.concat([...(id3 ? [tag] : []), ...Array.from({ length: frames }, () => frame)]);
};
export const oggPage = (granule: number, body: Buffer) => {
  const g = Buffer.alloc(8);
  g.writeBigInt64LE(BigInt(granule));
  return Buffer.concat([text('OggS'), Buffer.from([0, 0]), g, Buffer.alloc(12), body]);
};
export const opusHead = Buffer.concat([
  text('OpusHead'),
  Buffer.from([1, 1, 0x38, 0x01]),
  Buffer.alloc(8),
]);
const hdlr = (type: string) =>
  Buffer.concat([u32be(32), text('hdlr'), Buffer.alloc(8), text(type), Buffer.alloc(12)]);
export const mp4File = (types: string[], scale: number, length: number) =>
  Buffer.concat([
    u32be(20),
    text('ftypM4A '),
    Buffer.alloc(8),
    u32be(108),
    text('mvhd'),
    Buffer.alloc(12),
    u32be(scale),
    u32be(length),
    Buffer.alloc(80),
    ...types.map(hdlr),
  ]);
export const EBML = Buffer.concat([
  Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x87, 0x42, 0x82, 0x84]),
  text('webm'),
]);
/** One cluster at `at` ms with one block `offset` ms into it, no Duration element (as browsers record). */
export const cluster = (at: number, offset: number) =>
  Buffer.concat([
    Buffer.from([0x1f, 0x43, 0xb6, 0x75, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]),
    Buffer.from([0xe7, 0x84]),
    u32be(at),
    Buffer.from([0xa3, 0x86, 0x81, offset >> 8, offset & 0xff, 0x80, 1, 2]),
  ]);
