import {
  mp3File,
  SOUND_PLACE as PLACE,
  SOUND_TITLE as TITLE,
  SOUND_WORDS as WORDS,
  taggedSound as sample,
  text,
  wavFile,
} from '../../../test/sound-files';
import { audioSeconds } from '../board/audio-length';
import { AudioCleanError, cleanAudio, oggChecksum } from './audio-clean';
import { type AudioType, sniff } from './file-sniff';

/**
 * DECISIONS MO-11-26 (PO 2026-12-25): what a sound file says about itself is gone before the file is kept, in every
 * container the api takes, and the sound is as it was. A file that cannot be cleaned is refused.
 *
 * The samples are real files, made by test/fixtures/sound/make.sh with every word of WORDS written into them. That the
 * cleaned files still play was checked by decoding each one with ffmpeg and comparing the sound with the sample's;
 * here the sound is compared byte by byte, which needs no decoder.
 */
/**
 * Text as programs write it into tags: one byte a letter, or two, in either order. Looked for as bytes: Node 26 never
 * comes back from a search with the encoding 'utf16le' in a piece of a buffer that begins at an odd place.
 */
const says = (b: Buffer, word: string) =>
  b.includes(word, 0, 'latin1') ||
  b.includes(Buffer.from(word, 'utf16le')) ||
  b.includes(Buffer.from(word, 'utf16le').swap16());
const left = (b: Buffer) => WORDS.filter((w) => says(b, w));

const u32le = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n >>> 0);
  return b;
};
const u32be = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
const refused = (b: Buffer, type: AudioType, why?: string) => {
  expect(() => cleanAudio(b, type)).toThrow(AudioCleanError);
  if (why) expect(() => cleanAudio(b, type)).toThrow(why);
};
const ID3V1 = Buffer.concat([text(`TAG${TITLE}`), Buffer.alloc(125 - TITLE.length)]);

const SAMPLES: [string, AudioType, { place: boolean }][] = [
  ['tagged.wav', 'audio/wav', { place: false }],
  ['tagged.mp3', 'audio/mpeg', { place: true }],
  ['tagged-opus.ogg', 'audio/ogg', { place: true }],
  ['tagged-vorbis.ogg', 'audio/ogg', { place: true }],
  ['tagged-opus.webm', 'audio/webm', { place: true }],
  ['tagged-vorbis.webm', 'audio/webm', { place: true }],
  ['tagged-live.webm', 'audio/webm', { place: true }],
  ['tagged.m4a', 'audio/mp4', { place: false }],
  ['tagged-faststart.m4a', 'audio/mp4', { place: false }],
  ['tagged-frag.m4a', 'audio/mp4', { place: false }],
  ['tagged-keys.m4a', 'audio/mp4', { place: true }],
  ['tagged-qt.m4a', 'audio/mp4', { place: true }],
];

describe('cleanAudio: every container the api takes', () => {
  it.each(SAMPLES)(
    '%s: the words are in the sample and not in what is kept',
    (name, type, { place }) => {
      const raw = sample(name);
      expect(sniff(raw)).toBe(type);
      expect(says(raw, TITLE)).toBe(true);
      expect(says(raw, PLACE)).toBe(place);
      expect(left(raw).length).toBeGreaterThanOrEqual(5);

      const out = cleanAudio(raw, type);
      expect(left(out)).toEqual([]);
      // still the same kind of file, of the same length in time
      expect(sniff(out)).toBe(type);
      expect(audioSeconds(out, type)).toBe(audioSeconds(raw, type));
      // a second pass finds nothing left to do
      expect(cleanAudio(out, type).equals(out)).toBe(true);
      // the sample itself was not written on
      expect(raw.equals(sample(name))).toBe(true);
    },
  );

  it.each(SAMPLES.filter(([, type]) => type !== 'audio/mpeg' && type !== 'audio/wav'))(
    '%s cut off in the middle is refused, not kept as it is',
    (name, type) => {
      const raw = sample(name);
      refused(raw.subarray(0, Math.floor(raw.length / 2)), type);
      refused(raw.subarray(0, raw.length - 3), type);
    },
  );
});

describe('cleanAudio: WAV', () => {
  const chunk = (id: string, body: Buffer) =>
    Buffer.concat([text(id), u32le(body.length), body, Buffer.alloc(body.length % 2)]);
  const riff = (...chunks: Buffer[]) => {
    const body = Buffer.concat([text('WAVE'), ...chunks]);
    return Buffer.concat([text('RIFF'), u32le(body.length), body]);
  };
  const chunksOf = (b: Buffer) => {
    const all: [string, Buffer][] = [];
    for (let i = 12; i + 8 <= b.length;) {
      const size = b.readUInt32LE(i + 4);
      all.push([b.toString('latin1', i, i + 4), b.subarray(i + 8, i + 8 + size)]);
      i += 8 + size + (size % 2);
    }
    return all;
  };
  const FORMAT = wavFile(1).subarray(12, 36);
  const SAMPLES_1S = Buffer.alloc(8000, 7);
  const PLACE_LIST = chunk(
    'LIST',
    Buffer.concat([text('INFO'), chunk('IARL', text(`${PLACE}\0`))]),
  );

  it('only the format and the samples stay', () => {
    const raw = sample('tagged.wav');
    const out = cleanAudio(raw, 'audio/wav');
    expect(chunksOf(raw).map(([id]) => id)).toEqual(['fmt ', 'bext', 'LIST', 'data']);
    expect(chunksOf(out).map(([id]) => id)).toEqual(['fmt ', 'data']);
    expect(chunksOf(out)[1]![1].equals(chunksOf(raw)[3]![1])).toBe(true);
    expect(out.readUInt32LE(4)).toBe(out.length - 8);
  });

  it('a place, a tag of another kind and chunks of odd length go, in front of the samples and behind', () => {
    const tagged = riff(
      chunk('JUNK', text('odd')),
      FORMAT,
      PLACE_LIST,
      chunk('data', SAMPLES_1S),
      chunk('id3 ', text(`ID3${TITLE}`)),
      chunk('bext', text(TITLE)),
    );
    expect(left(tagged)).toEqual([TITLE, PLACE]);
    expect(cleanAudio(tagged, 'audio/wav').equals(riff(FORMAT, chunk('data', SAMPLES_1S)))).toBe(
      true,
    );
    // samples of odd length keep their filler byte
    const odd = riff(FORMAT, chunk('data', Buffer.alloc(7, 7)), PLACE_LIST);
    expect(
      cleanAudio(odd, 'audio/wav').equals(riff(FORMAT, chunk('data', Buffer.alloc(7, 7)))),
    ).toBe(true);
  });

  it('a recording that was never closed: the samples run to the end, or to the tag behind them', () => {
    for (const declared of [0, 0xffffffff, 9000]) {
      expect(cleanAudio(wavFile(1, declared), 'audio/wav').equals(wavFile(1))).toBe(true);
      const tagged = Buffer.concat([wavFile(1, declared), PLACE_LIST]);
      expect(says(tagged, PLACE)).toBe(true);
      expect(cleanAudio(tagged, 'audio/wav').equals(wavFile(1))).toBe(true);
    }
  });

  it('what the helper of the other tests builds comes back as it is', () => {
    expect(cleanAudio(wavFile(3), 'audio/wav').equals(wavFile(3))).toBe(true);
  });

  it('a file built to keep the reader busy is read once, not once for every place in it', () => {
    // ten megabytes, the most the api takes: chunks of no length, and a last byte that belongs to none of them
    const empty = (id: string) => Buffer.alloc(9 * 1024 * 1024, chunk(id, Buffer.alloc(0)));
    const never = Buffer.concat([wavFile(1, 0), empty('AAAA'), Buffer.from([1])]);
    const many = Buffer.concat([riff(FORMAT), empty('data'), Buffer.from([1])]);
    const started = Date.now();
    expect(cleanAudio(never, 'audio/wav').length).toBeGreaterThan(9 * 1024 * 1024);
    cleanAudio(many, 'audio/wav');
    // walking on from every place takes hours; reading it once takes a fraction of a second
    expect(Date.now() - started).toBeLessThan(10_000);
  });

  it('refused: words in the settings, two recordings in one file', () => {
    const long = Buffer.concat([FORMAT.subarray(8), text(TITLE.padEnd(60, '.'))]);
    refused(riff(chunk('fmt ', long), chunk('data', SAMPLES_1S)), 'audio/wav', 'more settings');
    const fact = chunk('fact', text(TITLE.padEnd(40, '.')));
    refused(riff(FORMAT, fact, chunk('data', SAMPLES_1S)), 'audio/wav', 'more settings');
    refused(riff(FORMAT, FORMAT, chunk('data', SAMPLES_1S)), 'audio/wav', 'more settings');
    const sound = chunk('data', SAMPLES_1S);
    refused(riff(FORMAT, sound, sound), 'audio/wav', 'more than one recording');
  });

  it('refused: no samples, no format, a chunk that runs past the end, another kind of RIFF file', () => {
    refused(riff(FORMAT), 'audio/wav', 'no format or no samples');
    refused(riff(FORMAT, chunk('data', Buffer.alloc(0)), PLACE_LIST), 'audio/wav', 'no samples');
    refused(riff(chunk('data', SAMPLES_1S)), 'audio/wav', 'no format');
    refused(riff(FORMAT, chunk('data', SAMPLES_1S)).subarray(0, 30), 'audio/wav', 'past the end');
    refused(text('RIFF\x04\0\0\0AVI '), 'audio/wav', 'not a WAVE file');
  });
});

describe('cleanAudio: MP3', () => {
  const syncsafe = (n: number) =>
    Buffer.from([(n >> 21) & 0x7f, (n >> 14) & 0x7f, (n >> 7) & 0x7f, n & 0x7f]);
  /** ID3v2.4; with a footer it can also stand at the end of a file. */
  const id3v2 = (footer = false) => {
    const body = text(`TIT2${TITLE}`);
    const flags = footer ? 0x10 : 0;
    return Buffer.concat([
      text('ID3'),
      Buffer.from([4, 0, flags]),
      syncsafe(body.length),
      body,
      ...(footer ? [text('3DI'), Buffer.from([4, 0, flags]), syncsafe(body.length)] : []),
    ]);
  };
  const ape = (header: boolean) => {
    const item = Buffer.concat([u32le(TITLE.length), u32le(0), text('Title\0'), text(TITLE)]);
    const block = (flags: number) =>
      Buffer.concat([
        text('APETAGEX'),
        u32le(2000),
        u32le(item.length + 32),
        u32le(1),
        u32le(flags),
        Buffer.alloc(8),
      ]);
    return Buffer.concat([
      ...(header ? [block(0xa0000000)] : []),
      item,
      block(header ? 0x80000000 : 0),
    ]);
  };
  const LYRICS = (() => {
    const body = text(`LYRICSBEGINETT${String(TITLE.length).padStart(5, '0')}${TITLE}`);
    return Buffer.concat([body, text(`${String(body.length).padStart(6, '0')}LYRICS200`)]);
  })();
  const frames = () => cleanAudio(sample('tagged.mp3'), 'audio/mpeg');

  it('what stays is one piece of the sample, from its first frame to its last', () => {
    const raw = sample('tagged.mp3');
    const out = frames();
    expect(raw.toString('latin1', 0, 3)).toBe('ID3');
    const at = raw.indexOf(out);
    expect(at).toBeGreaterThan(10);
    // the ID3v1 tag behind the last frame
    expect(raw.length - at - out.length).toBe(128);
    expect([out[0], out[1]! & 0xe6]).toEqual([0xff, 0xe2]);
  });

  it.each<[string, (f: Buffer) => Buffer]>([
    ['ID3v2, then filler', (f) => Buffer.concat([id3v2(), Buffer.alloc(300), f])],
    ['two ID3v2 tags, one of them with a footer', (f) => Buffer.concat([id3v2(true), id3v2(), f])],
    ['an APE tag in front', (f) => Buffer.concat([ape(true), f])],
    ['behind: APE with a header, then ID3v1', (f) => Buffer.concat([f, ape(true), ID3V1])],
    ['behind: APE without a header', (f) => Buffer.concat([f, ape(false)])],
    ['behind: Lyrics3, then ID3v1', (f) => Buffer.concat([f, LYRICS, ID3V1])],
    ['behind: ID3v2 with a footer', (f) => Buffer.concat([f, id3v2(true)])],
    ['behind: a tag of no known kind', (f) => Buffer.concat([f, text(`XTAG${TITLE}`)])],
    ['in front and behind at once', (f) => Buffer.concat([id3v2(), f, ape(true), LYRICS, ID3V1])],
  ])('%s: only the frames stay', (_, wrap) => {
    const tagged = wrap(frames());
    expect(says(tagged, TITLE)).toBe(true);
    expect(cleanAudio(tagged, 'audio/mpeg').equals(frames())).toBe(true);
  });

  it('a tag between two recordings that were put together goes; every frame stays in its order', () => {
    const f = frames();
    const joined = Buffer.concat([f, id3v2(), f]);
    expect(cleanAudio(joined, 'audio/mpeg').equals(Buffer.concat([f, f]))).toBe(true);
    expect(audioSeconds(cleanAudio(joined, 'audio/mpeg'), 'audio/mpeg')).toBeCloseTo(
      2 * audioSeconds(f, 'audio/mpeg')!,
      5,
    );
  });

  it('what the helper of the other tests builds: the tag goes, the frames stay', () => {
    expect(cleanAudio(mp3File(3, true), 'audio/mpeg').equals(mp3File(3))).toBe(true);
    expect(cleanAudio(mp3File(1), 'audio/mpeg').equals(mp3File(1))).toBe(true);
  });

  it('refused: no frame at all, a tag that says it is longer than the file', () => {
    refused(id3v2(), 'audio/mpeg', 'no sound');
    refused(Buffer.alloc(500), 'audio/mpeg', 'no sound');
    refused(
      Buffer.concat([text('ID3'), Buffer.from([4, 0, 0]), syncsafe(50_000), frames()]),
      'audio/mpeg',
      'past the end',
    );
    refused(Buffer.concat([frames(), text('LYRICS200')]), 'audio/mpeg', 'past the start');
  });

  it.each<[string, Buffer]>([
    ['APE of no length', Buffer.concat([text('APETAGEX'), Buffer.alloc(24)])],
    ['Lyrics3 of less than no length', text('-00015LYRICS200')],
    ['Lyrics3 that grows', text('-00099LYRICS200')],
  ])('refused: %s behind the sound, which a reader could look at for ever', (_, tag) => {
    refused(Buffer.concat([frames(), tag]), 'audio/mpeg', 'without a length');
  });

  it('Lyrics3 begins before it ends: what an outer one held behind it is not taken for its beginning', () => {
    const file = Buffer.concat([frames(), text('LYRICSENDLYRICSBEGINxLYRICSEND')]);
    refused(file, 'audio/mpeg', 'past the start');
  });
});

describe('cleanAudio: Ogg', () => {
  /** One page with the right checksum. `lacing` holds the lengths of its segments. */
  const page = (flags: number, sequence: number, lacing: number[], body: Buffer, granule = 0) => {
    const head = Buffer.alloc(27 + lacing.length);
    head.write('OggS', 'latin1');
    head[5] = flags;
    head.writeBigInt64LE(BigInt(granule), 6);
    head.writeUInt32LE(0x1234, 14);
    head.writeUInt32LE(sequence, 18);
    head[26] = lacing.length;
    head.set(lacing, 27);
    const p = Buffer.concat([head, body]);
    p.writeUInt32LE(oggChecksum(p), 22);
    return p;
  };
  const pagesOf = (b: Buffer) => {
    const all: Buffer[] = [];
    for (let i = 0; i < b.length;) {
      const segments = b[i + 26]!;
      let size = 27 + segments;
      for (let s = 0; s < segments; s++) size += b[i + 27 + s]!;
      all.push(b.subarray(i, i + size));
      i += size;
    }
    return all;
  };
  const checked = (p: Buffer) => p.readUInt32LE(22) === oggChecksum(p);
  const EMPTY_VORBIS = Buffer.concat([text('\x03vorbis'), Buffer.alloc(8), Buffer.from([1])]);

  it.each(['tagged-opus.ogg', 'tagged-vorbis.ogg'])(
    '%s: only the page of the comments changes, and every checksum is right',
    (name) => {
      const raw = sample(name);
      const out = cleanAudio(raw, 'audio/ogg');
      const [before, after] = [pagesOf(raw), pagesOf(out)];
      expect(out.length).toBe(raw.length);
      expect(before.every(checked)).toBe(true);
      expect(after.every(checked)).toBe(true);
      expect(after.map((p, i) => p.equals(before[i]!))).toEqual([true, false, true]);
    },
  );

  it('Opus: the list is empty, with filler up to its old length', () => {
    const [, tags] = pagesOf(cleanAudio(sample('tagged-opus.ogg'), 'audio/ogg'));
    const body = tags!.subarray(27 + tags![26]!);
    expect(body.equals(Buffer.concat([text('OpusTags'), Buffer.alloc(body.length - 8)]))).toBe(
      true,
    );
  });

  it('Vorbis: the list is empty, and the codebooks behind it on the same page stay where they were', () => {
    const raw = sample('tagged-vorbis.ogg');
    const out = cleanAudio(raw, 'audio/ogg');
    const setup = raw.indexOf('\x05vorbis', 0, 'latin1');
    expect(setup).toBeGreaterThan(0);
    expect(raw.includes(EMPTY_VORBIS)).toBe(false);
    expect(out.includes(EMPTY_VORBIS)).toBe(true);
    // from the codebooks to the end of the file not one byte differs
    expect(out.subarray(setup).equals(raw.subarray(setup))).toBe(true);
  });

  it('a list that runs over several pages, with a packet of sound behind it on its last page', () => {
    const head = Buffer.concat([
      text('OpusHead'),
      Buffer.from([1, 1, 0x38, 0x01]),
      u32le(48_000),
      Buffer.alloc(3),
    ]);
    const tags = Buffer.concat([
      text('OpusTags'),
      u32le(1),
      text('x'),
      u32le(1),
      u32le(600),
      text(`TITLE=${TITLE}`.padEnd(600, '.')),
    ]);
    expect(tags.length).toBe(621);
    const file = Buffer.concat([
      page(2, 0, [head.length], head),
      page(0, 1, [255, 255], tags.subarray(0, 510)),
      page(1, 2, [111, 5], Buffer.concat([tags.subarray(510), text('SOUND')]), 960),
      page(4, 3, [5], text('sound'), 1920),
    ]);
    const out = cleanAudio(file, 'audio/ogg');
    const [before, after] = [pagesOf(file), pagesOf(out)];
    expect(says(file, TITLE)).toBe(true);
    expect(says(out, TITLE)).toBe(false);
    expect(after.every(checked)).toBe(true);
    expect(after.map((p, i) => p.equals(before[i]!))).toEqual([true, false, false, true]);
    const kept = Buffer.concat([after[1]!.subarray(29), after[2]!.subarray(29, 29 + 111)]);
    expect(kept.equals(Buffer.concat([text('OpusTags'), Buffer.alloc(613)]))).toBe(true);
    expect(after[2]!.subarray(29 + 111).toString('latin1')).toBe('SOUND');
  });

  it('a tag that some program hung on the end is cut off', () => {
    const raw = sample('tagged-opus.ogg');
    const tagged = Buffer.concat([raw, ID3V1]);
    expect(cleanAudio(tagged, 'audio/ogg').equals(cleanAudio(raw, 'audio/ogg'))).toBe(true);
  });

  it('refused: a second stream, another codec, bytes between pages, no list of comments', () => {
    const raw = sample('tagged-opus.ogg');
    const [first, second, third] = pagesOf(raw);
    refused(Buffer.concat([raw, raw]), 'audio/ogg', 'more than one stream');
    const other = Buffer.from(raw);
    other.writeUInt32LE(7, pagesOf(raw)[0]!.length + pagesOf(raw)[1]!.length + 14);
    refused(other, 'audio/ogg', 'more than one stream');
    const speex = Buffer.from(raw);
    speex.write('Speex   ', raw.indexOf('OpusHead'), 'latin1');
    refused(speex, 'audio/ogg', 'neither Opus nor Vorbis');
    refused(Buffer.concat([first!, second!, text(TITLE), third!]), 'audio/ogg', 'not an Ogg page');
    refused(first!, 'audio/ogg', 'no tag packet');
    refused(Buffer.concat([first!, third!]), 'audio/ogg', 'no tag packet');
  });
});

describe('cleanAudio: MP4', () => {
  type Box = { type: string; at: number; from: number; to: number };
  const boxesIn = (b: Buffer, from = 0, to = b.length) => {
    const all: Box[] = [];
    for (let i = from; i + 8 <= to;) {
      const size = b.readUInt32BE(i);
      all.push({ type: b.toString('latin1', i + 4, i + 8), at: i, from: i + 8, to: i + size });
      i += size;
    }
    return all;
  };
  const find = (b: Buffer, ...path: string[]): Box => {
    let hit: Box = { type: '', at: 0, from: 0, to: b.length };
    for (const type of path) {
      const next = boxesIn(b, hit.from, hit.to).find((x) => x.type === type);
      if (!next) throw new Error(`no ${path.join('/')}`);
      hit = next;
    }
    return hit;
  };
  const inside = (b: Buffer, ...path: string[]) => {
    const x = find(b, ...path);
    return b.subarray(x.from, x.to);
  };
  const types = (b: Buffer, ...path: string[]) => {
    const x = find(b, ...path);
    return boxesIn(b, x.from, x.to).map((y) => y.type);
  };
  const M4A = SAMPLES.filter(([, type]) => type === 'audio/mp4').map(([name]) => name);
  const TRACK = ['moov', 'trak'];
  const MEDIA = [...TRACK, 'mdia'];

  it.each(M4A)('%s: nothing moves; the sound and its tables are as they were', (name) => {
    const raw = sample(name);
    const out = cleanAudio(raw, 'audio/mp4');
    expect(out.length).toBe(raw.length);
    expect(types(out)).toEqual(types(raw));
    expect(inside(out, 'mdat').equals(inside(raw, 'mdat'))).toBe(true);
    expect(
      inside(out, ...MEDIA, 'minf', 'stbl').equals(inside(raw, ...MEDIA, 'minf', 'stbl')),
    ).toBe(true);
    expect(inside(out, 'ftyp').equals(inside(raw, 'ftyp'))).toBe(true);
  });

  it.each(M4A)(
    '%s: the day it was made, the tags and the names of the handlers are gone',
    (name) => {
      const raw = sample(name);
      const out = cleanAudio(raw, 'audio/mp4');
      for (const path of [
        ['moov', 'mvhd'],
        [...TRACK, 'tkhd'],
        [...MEDIA, 'mdhd'],
      ]) {
        // 2001-02-03 04:05:06 UTC, counted from 1904
        expect(inside(raw, ...path).readUInt32BE(4)).toBe(3_064_017_906);
        expect(
          inside(out, ...path)
            .subarray(4, 12)
            .equals(Buffer.alloc(8)),
        ).toBe(true);
        expect(
          inside(out, ...path)
            .subarray(12)
            .equals(inside(raw, ...path).subarray(12)),
        ).toBe(true);
      }
      const known = (list: string[], ok: string[]) => list.filter((t) => !ok.includes(t));
      expect(known(types(out), ['ftyp', 'free', 'wide', 'mdat', 'moov', 'moof', 'mfra'])).toEqual(
        [],
      );
      expect(known(types(out, 'moov'), ['mvhd', 'trak', 'mvex', 'free'])).toEqual([]);
      expect(known(types(out, ...TRACK), ['tkhd', 'edts', 'mdia', 'free'])).toEqual([]);
      expect(known(types(out, ...MEDIA), ['mdhd', 'hdlr', 'minf', 'free'])).toEqual([]);
      expect(known(types(out, ...MEDIA, 'minf'), ['smhd', 'dinf', 'stbl', 'hdlr', 'free'])).toEqual(
        [],
      );
      const handler = inside(out, ...MEDIA, 'hdlr');
      expect(handler.toString('latin1', 8, 12)).toBe('soun');
      expect(handler.subarray(12).equals(Buffer.alloc(handler.length - 12))).toBe(true);
    },
  );

  it('the samples carry their tags in different ways, and lay the file out differently', () => {
    // a list of tags and the place as a number of its own
    expect(types(sample('tagged.m4a'), 'moov', 'udta')).toEqual(['meta', 'loci']);
    // tags under names, as a phone writes the place
    const keys = inside(sample('tagged-keys.m4a'), 'moov', 'udta', 'meta');
    expect(says(keys, 'com.apple.quicktime.location.ISO6709')).toBe(true);
    // QuickTime fields
    expect(types(sample('tagged-qt.m4a'), 'moov', 'udta')).toContain('\xa9xyz');
    expect(says(inside(sample('tagged-qt.m4a'), 'moov', 'udta'), PLACE)).toBe(true);
    expect(types(sample('tagged-qt.m4a'), ...MEDIA, 'minf')).toContain('hdlr');
    // the tables behind the sound, in front of it, and a recording in pieces
    expect(types(sample('tagged.m4a'))).toEqual(['ftyp', 'free', 'mdat', 'moov']);
    expect(types(sample('tagged-faststart.m4a'))).toEqual(['ftyp', 'moov', 'free', 'mdat']);
    expect(types(sample('tagged-frag.m4a'))).toEqual(['ftyp', 'moov', 'moof', 'mdat', 'mfra']);
  });

  it.each(M4A)(
    '%s: what was blanked holds nothing: the place as a number is gone as well',
    (name) => {
      const raw = sample(name);
      const out = cleanAudio(raw, 'audio/mp4');
      const tags = find(raw, 'moov', 'udta');
      const now = boxesIn(out, find(out, 'moov').from, find(out, 'moov').to).find(
        (x) => x.at === tags.at,
      );
      expect(now).toMatchObject({ type: 'free', to: tags.to });
      expect(out.subarray(tags.from, tags.to).equals(Buffer.alloc(tags.to - tags.from))).toBe(true);
    },
  );

  it('a part that is not known here is blanked where it stands', () => {
    const raw = sample('tagged-faststart.m4a');
    const odd = Buffer.concat([u32be(8 + TITLE.length), text(`xtra${TITLE}`)]);
    const out = cleanAudio(Buffer.concat([raw, odd]), 'audio/mp4');
    const blank = Buffer.concat([u32be(odd.length), text('free'), Buffer.alloc(TITLE.length)]);
    expect(out.subarray(raw.length).equals(blank)).toBe(true);
    expect(out.subarray(0, raw.length).equals(cleanAudio(raw, 'audio/mp4'))).toBe(true);
  });

  it('a path in the list of where the data is goes; the entry itself stays', () => {
    const raw = sample('tagged.m4a');
    const AROUND = [...MEDIA, 'minf', 'dinf', 'dref'];
    const list = find(raw, ...AROUND);
    // version and flags (4), number of entries (4), then one entry: size, 'url ', version and flags
    expect(raw.toString('latin1', list.from + 12, list.from + 16)).toBe('url ');
    expect(list.to - list.from).toBe(20);
    expect(inside(cleanAudio(raw, 'audio/mp4'), ...AROUND).equals(inside(raw, ...AROUND))).toBe(
      true,
    );

    // the same file with a longer entry that names a path; every box around it grows by as much
    const path = text('/Users/someone/x');
    const grown = Buffer.concat([
      raw.subarray(0, list.from + 8),
      u32be(12 + path.length),
      text('alis'),
      u32be(0),
      path,
      raw.subarray(list.to),
    ]);
    for (let depth = 1; depth <= AROUND.length; depth++) {
      const box = find(raw, ...AROUND.slice(0, depth));
      grown.writeUInt32BE(box.to - box.at + path.length, box.at);
    }
    const out = cleanAudio(grown, 'audio/mp4');
    expect(grown.includes(path)).toBe(true);
    expect(out.includes(path)).toBe(false);
    expect(out.length).toBe(grown.length);
    const kept = inside(out, ...AROUND);
    expect(kept.toString('latin1', 12, 16)).toBe('alis');
    expect(kept.subarray(16).equals(Buffer.alloc(4 + path.length))).toBe(true);
    expect(inside(out, 'mdat').equals(inside(raw, 'mdat'))).toBe(true);
  });

  /** The same file with `extra` put in at the end of the box at `path`; every box around it grows by as much. */
  const grow = (raw: Buffer, path: string[], extra: Buffer, end = find(raw, ...path).to) => {
    const out = Buffer.concat([raw.subarray(0, end), extra, raw.subarray(end)]);
    for (let depth = 1; depth <= path.length; depth++) {
      const box = find(raw, ...path.slice(0, depth));
      out.writeUInt32BE(box.to - box.at + extra.length, box.at);
    }
    return out;
  };
  const box = (type: string, body: Buffer) =>
    Buffer.concat([u32be(8 + body.length), text(type), body]);

  it.each([
    [['moof'], 'uuid'],
    [['moof', 'traf'], 'uuid'],
    [['moof', 'traf'], 'meta'],
    [['moof', 'traf'], 'udta'],
    [['moov', 'mvex'], 'udta'],
    [['mfra'], 'free'],
  ])('a recording in pieces: words inside %j as %s go, the rest of it stays', (path, type) => {
    const raw = sample('tagged-frag.m4a');
    const extra = box(type, text(`${TITLE}${PLACE}`));
    const at = find(raw, ...path).to;
    const file = grow(raw, path, extra);
    expect(left(file.subarray(at, at + extra.length))).toEqual([TITLE, PLACE]);
    const out = cleanAudio(file, 'audio/mp4');
    const blank = box('free', Buffer.alloc(extra.length - 8));
    expect(out.subarray(at, at + extra.length).equals(blank)).toBe(true);
    expect(left(out)).toEqual([]);
    const parts = (b: Buffer) => types(b, 'moof', 'traf').filter((t) => t !== 'free');
    expect(parts(out)).toEqual(types(raw, 'moof', 'traf'));
  });

  it.each(['udta', 'uuid', 'xtra'])(
    'words behind the settings of the codec, as %s, go; the settings stay',
    (type) => {
      const raw = sample('tagged.m4a');
      const FORMATS = [...MEDIA, 'minf', 'stbl', 'stsd'];
      const formats = find(raw, ...FORMATS);
      const extra = box(type, text(TITLE));
      const file = grow(raw, FORMATS, extra);
      // the one format in the list grows as well: version, flags and number stand in front of it
      const entry = formats.from + 8;
      expect(raw.toString('latin1', entry + 4, entry + 8)).toBe('mp4a');
      file.writeUInt32BE(raw.readUInt32BE(entry) + extra.length, entry);
      const out = cleanAudio(file, 'audio/mp4');
      expect(left(out)).toEqual([]);
      expect(
        inside(out, ...FORMATS)
          .subarray(0, formats.to - formats.from)
          .subarray(12)
          .equals(inside(raw, ...FORMATS).subarray(12)),
      ).toBe(true);
      expect(says(out, 'esds')).toBe(true);
    },
  );

  it('refused: a track of words next to the sound, a cut-off file, no sound, no track', () => {
    const raw = sample('tagged.m4a');
    const [moov, trak] = [find(raw, 'moov'), find(raw, ...TRACK)];
    expect(moov.to).toBe(raw.length);
    const words = Buffer.from(raw.subarray(trak.at, trak.to));
    words.write('text', words.indexOf('soun'), 'latin1');
    const two = Buffer.concat([raw, words]);
    two.writeUInt32BE(moov.to - moov.at + words.length, moov.at);
    expect(types(two, 'moov').filter((t) => t === 'trak')).toHaveLength(2);
    refused(two, 'audio/mp4', 'a track that is not sound');

    refused(raw.subarray(0, raw.length - 10), 'audio/mp4', 'past the end');
    const front = sample('tagged-faststart.m4a');
    refused(front.subarray(0, find(front, 'moov').to), 'audio/mp4', 'no sound');
    const none = Buffer.from(raw);
    none.write('skip', moov.at + 4, 'latin1');
    refused(none, 'audio/mp4', 'no sound');
    refused(Buffer.concat([raw, text('\x01\x02\x03')]), 'audio/mp4', 'bytes after the last box');
  });
});

describe('cleanAudio: WebM', () => {
  const CLUSTER = Buffer.from([0x1f, 0x43, 0xb6, 0x75]);
  const seekTo = (...id: number[]) => Buffer.from([0x53, 0xab, 0x84, ...id]);
  const TAGS = [0x12, 0x54, 0xc3, 0x67];
  const INFO = [0x15, 0x49, 0xa9, 0x66];
  const TRACKS = [0x16, 0x54, 0xae, 0x6b];
  const WEBM = SAMPLES.filter(([, type]) => type === 'audio/webm').map(([name]) => name);
  /** The sample that was written while recording, with its clusters left open as a browser leaves them. */
  const browserLike = (clusters = 1) => {
    const b = Buffer.from(sample('tagged-live.webm'));
    const at = b.indexOf(CLUSTER);
    // a length written in two bytes; all ones in it means "not known"
    expect(b[at + 4]! >> 6).toBe(1);
    b.writeUInt16BE(0x7fff, at + 4);
    return Buffer.concat([b, ...Array.from({ length: clusters - 1 }, () => b.subarray(at))]);
  };

  it.each(WEBM)('%s: nothing moves; from the first sound on the file is as it was', (name) => {
    const raw = sample(name);
    const out = cleanAudio(raw, 'audio/webm');
    const at = raw.indexOf(CLUSTER);
    expect(at).toBeGreaterThan(0);
    expect(out.length).toBe(raw.length);
    expect(out.subarray(at).equals(raw.subarray(at))).toBe(true);
    expect(out.subarray(0, at).equals(raw.subarray(0, at))).toBe(false);
  });

  it.each(WEBM)(
    '%s: the day it was made is gone, and nothing points at the tags any more',
    (name) => {
      const raw = sample(name);
      const out = cleanAudio(raw, 'audio/webm');
      // DateUTC: its id, a length of 8, and the day in nanoseconds
      const day = raw.indexOf(Buffer.from([0x44, 0x61, 0x88]));
      expect(day).toBeGreaterThan(0);
      expect(out.includes(raw.subarray(day, day + 11))).toBe(false);
      expect(raw.includes(seekTo(...TAGS))).toBe(true);
      expect(out.includes(seekTo(...TAGS))).toBe(false);
      for (const part of [INFO, TRACKS]) expect(out.includes(seekTo(...part))).toBe(true);
      // the tags themselves: the element is filler now
      expect(raw.includes(Buffer.from(TAGS))).toBe(true);
      expect(out.includes(Buffer.from(TAGS))).toBe(false);
    },
  );

  it('Vorbis: the codebooks in the track header stay where they were', () => {
    const raw = sample('tagged-vorbis.webm');
    const out = cleanAudio(raw, 'audio/webm');
    const setup = raw.indexOf('\x05vorbis', 0, 'latin1');
    expect(setup).toBeGreaterThan(0);
    expect(out.subarray(setup, setup + 2000).equals(raw.subarray(setup, setup + 2000))).toBe(true);
  });

  const vint = (n: number) =>
    n < 0x7f ? Buffer.from([0x80 | n]) : Buffer.from([0x40 | (n >> 8), n & 0xff]);
  const el = (id: number[], data: Buffer | number[]) =>
    Buffer.concat([Buffer.from(id), vint(data.length), Buffer.from(data)]);

  it('words among the blocks of sound, and in what an editor left free, go; the blocks stay', () => {
    const live = sample('tagged-live.webm');
    const SOUND = text('\x81\0\0\x80SOUND');
    const words = text(`${TITLE}${PLACE}`);
    const VOID = [0xec];
    const inGroup = [el([0xa1], SOUND), el([0x9b], [20])];
    const clean = [el([0xe7], [0]), el([0xa3], SOUND)];
    const file = Buffer.concat([
      live.subarray(0, live.indexOf(CLUSTER)),
      el(VOID, words),
      el(
        [...CLUSTER],
        Buffer.concat([
          ...clean,
          el(TAGS, words),
          el([0x7f, 0x7e], words),
          el(VOID, words),
          el([0xa0], Buffer.concat([...inGroup, el([0x75, 0xa1], words), el(VOID, words)])),
        ]),
      ),
      el(VOID, words),
    ]);
    const out = cleanAudio(file, 'audio/webm');
    expect(left(file.subarray(live.indexOf(CLUSTER)))).toEqual([TITLE, PLACE]);
    expect(left(out)).toEqual([]);
    expect(out.length).toBe(file.length);
    expect(out.includes(Buffer.concat(clean))).toBe(true);
    expect(out.includes(Buffer.concat(inGroup))).toBe(true);
    expect(cleanAudio(out, 'audio/webm').equals(out)).toBe(true);
  });

  it("Vorbis: comments that stand in the codec's own headers go too, and the name of the track", () => {
    // ffmpeg leaves that list empty, other programs copy it from the Ogg file. Built here: the headers and the sound of
    // the WebM sample, with the list of comments of the Ogg sample in between.
    const lace = (n: number) =>
      Buffer.from([...Array<number>(Math.floor(n / 255)).fill(255), n % 255]);

    const webm = sample('tagged-vorbis.webm');
    const idAt = webm.indexOf('\x01vorbis', 0, 'latin1');
    const setupAt = webm.indexOf('\x05vorbis', 0, 'latin1');
    // CodecPrivate: its id (2 bytes), its length (2 bytes), then "2 more headers", their lengths, and the headers
    expect([...webm.subarray(idAt - 7, idAt - 5), webm[idAt - 3]]).toEqual([0x63, 0xa2, 2]);
    const privateEnd = idAt - 3 + (webm.readUInt16BE(idAt - 5) & 0x3fff);
    const [id, setup] = [webm.subarray(idAt, idAt + 30), webm.subarray(setupAt, privateEnd)];
    const ogg = sample('tagged-vorbis.ogg');
    const listAt = ogg.indexOf('\x03vorbis', 0, 'latin1');
    const list = ogg.subarray(listAt, ogg.indexOf('\x05vorbis', 0, 'latin1'));
    expect(says(list, TITLE) && says(list, PLACE)).toBe(true);
    const cluster = webm.subarray(webm.indexOf(CLUSTER));
    const sound = cluster.subarray(0, 6 + (cluster.readUInt16BE(4) & 0x3fff));

    const headers = Buffer.concat([
      Buffer.from([2]),
      lace(id.length),
      lace(list.length),
      id,
      list,
      setup,
    ]);
    const file = Buffer.concat([
      webm.subarray(0, webm.indexOf(Buffer.from([0x18, 0x53, 0x80, 0x67]))),
      Buffer.from([0x18, 0x53, 0x80, 0x67, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]),
      el(
        INFO,
        Buffer.concat([
          el([0x2a, 0xd7, 0xb1], [0x0f, 0x42, 0x40]),
          el([0x4d, 0x80], text('MATCHIMA-DEVICE-7Q')),
          el([0x57, 0x41], text('MATCHIMA-DEVICE-7Q')),
          el([0x7b, 0xa9], text(TITLE)),
        ]),
      ),
      el(
        TRACKS,
        el(
          [0xae],
          Buffer.concat([
            el([0xd7], [1]),
            el([0x73, 0xc5], [1]),
            el([0x83], [2]),
            el([0x53, 0x6e], text('MATCHIMA-ARTIST-7Q')),
            el([0x86], text('A_VORBIS')),
            el([0x63, 0xa2], headers),
            el([0xe1], Buffer.concat([el([0xb5], [0x46, 0xac, 0x44, 0x00]), el([0x9f], [2])])),
          ]),
        ),
      ),
      sound,
    ]);
    expect(sniff(file)).toBe('audio/webm');
    expect(left(file)).toEqual(WORDS);

    const out = cleanAudio(file, 'audio/webm');
    expect(left(out)).toEqual([]);
    expect(out.length).toBe(file.length);
    const at = file.indexOf('\x03vorbis', 0, 'latin1');
    const empty = Buffer.concat([text('\x03vorbis'), Buffer.alloc(8), Buffer.from([1])]);
    expect(
      out
        .subarray(at, at + list.length)
        .equals(Buffer.concat([empty, Buffer.alloc(list.length - 16)])),
    ).toBe(true);
    // the two headers the decoder needs, and the sound
    expect(out.subarray(at - 30, at).equals(id)).toBe(true);
    expect(out.subarray(at + list.length).equals(file.subarray(at + list.length))).toBe(true);
  });

  it('written while recording, as a browser does: clusters whose length is not known', () => {
    for (const clusters of [1, 3]) {
      const raw = browserLike(clusters);
      const out = cleanAudio(raw, 'audio/webm');
      const at = raw.indexOf(CLUSTER);
      expect(says(raw, TITLE)).toBe(true);
      expect(left(out)).toEqual([]);
      expect(out.length).toBe(raw.length);
      expect(out.subarray(at).equals(raw.subarray(at))).toBe(true);
      expect(audioSeconds(out, 'audio/webm')).toBe(audioSeconds(raw, 'audio/webm'));
    }
  });

  it('refused: a part that does not belong in an open cluster, a second recording, no sound, loose bytes', () => {
    // MuxingApp, which belongs in the header, behind the last block of sound
    refused(
      Buffer.concat([browserLike(), Buffer.from([0x4d, 0x80, 0x81, 0x41])]),
      'audio/webm',
      'unknown part in a cluster',
    );
    const closed = sample('tagged-opus.webm');
    refused(Buffer.concat([closed, closed]), 'audio/webm', 'unknown part');
    const open = sample('tagged-live.webm');
    refused(Buffer.concat([open, open]), 'audio/webm', 'more than one recording');
    refused(open.subarray(0, open.indexOf(CLUSTER)), 'audio/webm', 'no sound');
    refused(Buffer.concat([closed, text(TITLE)]), 'audio/webm');
  });
});
