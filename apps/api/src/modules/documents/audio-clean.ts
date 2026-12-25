import type { AudioType } from './file-sniff';

/**
 * Takes out of a sound file what the file says about itself, before the file is kept: title, artist, place, device,
 * dates, pictures, free text (DECISIONS MO-11-26, PO 2026-12-25). Nothing is decoded and no program is called.
 *
 * The sound itself is never touched. Tags that stand before, between or after it are cut out (MP3, WAV, the end of an
 * Ogg file). Tags that stand inside a container are overwritten where they are, with the container's own filler (WebM,
 * MP4) or with an empty list (Ogg), so every offset the file holds stays true and the file plays as before.
 *
 * A file whose structure cannot be followed to its end is refused (AudioCleanError): what cannot be read cannot be
 * called clean. A part that is not known here is treated as a tag and blanked, at every level down to the settings of
 * the codec: both containers tell readers to skip what they do not know, so that cannot stop the sound.
 *
 * The files come from strangers and are read while everyone else waits, so every pass over a file is a single one.
 *
 * What stays, because players need it: the codec's own settings, the language code of a track, the random numbers that
 * tell tracks apart, and in MP3 the encoder's own first frame (the library's name and the table for seeking).
 *
 * Not looked into: the sound data itself. Words that someone hid in there on purpose are not tags.
 */
export class AudioCleanError extends Error {}

const fail = (why: string): never => {
  throw new AudioCleanError(why);
};

export function cleanAudio(buf: Buffer, type: AudioType): Buffer {
  try {
    return CLEANERS[type](buf);
  } catch (e) {
    // a read past the end of a cut-off file
    if (e instanceof RangeError) return fail('truncated');
    throw e;
  }
}

const CLEANERS: Record<AudioType, (b: Buffer) => Buffer> = {
  'audio/wav': wav,
  'audio/mpeg': mp3,
  'audio/ogg': ogg,
  'audio/mp4': mp4,
  'audio/webm': webm,
};

const str = (b: Buffer, from: number, n: number) => b.toString('latin1', from, from + n);

// ---- WAV: only the format and the samples are kept ------------------------------------------------------------------

/** What is kept beside the samples, and the most bytes it can need: longer ones carry something else. */
const WAV_KEPT = new Map([
  ['fmt ', 64],
  ['fact', 12],
]);

/** A letter, a digit, a space or an underscore: what the names of chunks are made of. */
const inName = (x: number) =>
  x === 0x20 ||
  x === 0x5f ||
  (x >= 0x30 && x <= 0x39) ||
  ((x | 0x20) >= 0x61 && (x | 0x20) <= 0x7a);

/**
 * For every place in the file, whether the bytes from there to the end read as whole chunks (1). Filled from the end, so
 * each place looks one step ahead only: walking on from every place would let a small file built for it stop the api.
 */
function wavChunks(b: Buffer): Uint8Array {
  const whole = new Uint8Array(b.length + 2);
  // the filler byte after a last chunk of odd length is often left out
  whole[b.length] = whole[b.length + 1] = 1;
  for (let i = b.length - 8; i >= 0; i--) {
    if (!(inName(b[i]!) && inName(b[i + 1]!) && inName(b[i + 2]!) && inName(b[i + 3]!))) continue;
    const size = b.readUInt32LE(i + 4);
    whole[i] = whole[i + 8 + size + (size % 2)] ?? 0;
  }
  return whole;
}

/** Where chunks begin again after samples whose length was never written down; the end of the file when none do. */
function wavSamplesEnd(whole: Uint8Array, from: number, end: number): number {
  for (let i = from + (from % 2); i + 8 <= end; i += 2) if (whole[i]) return i;
  return end;
}

function wav(b: Buffer): Buffer {
  if (str(b, 0, 4) !== 'RIFF' || str(b, 8, 4) !== 'WAVE') return fail('not a WAVE file');
  const kept: Buffer[] = [];
  const seen = new Set<string>();
  let whole: Uint8Array | null = null;
  for (let i = 12; i + 8 <= b.length;) {
    const id = str(b, i, 4);
    const declared = b.readUInt32LE(i + 4);
    const from = i + 8;
    if (id === 'data') {
      // A recording that was never closed declares 0, or more than the file holds. Its samples run to the end of the
      // file, or to where chunks begin again: a tag behind them is cut off like any other.
      whole ??= wavChunks(b);
      const open = from + declared > b.length || (declared === 0 && !whole[from]);
      const to = open ? wavSamplesEnd(whole, from, b.length) : from + declared;
      const data = b.subarray(from, to);
      i = to + (open ? 0 : declared % 2);
      if (!data.length) continue;
      if (seen.has(id)) return fail('more than one recording');
      seen.add(id);
      const head = Buffer.alloc(8);
      head.write('data', 'latin1');
      head.writeUInt32LE(data.length, 4);
      kept.push(head, data, Buffer.alloc(data.length % 2));
      continue;
    }
    if (from + declared > b.length) return fail('a chunk runs past the end');
    const most = WAV_KEPT.get(id);
    if (most !== undefined) {
      if (declared > most || seen.has(id)) return fail('more settings than a sound has');
      seen.add(id);
      kept.push(b.subarray(i, from + declared), Buffer.alloc(declared % 2));
    }
    i = from + declared + (declared % 2);
  }
  if (!seen.has('fmt ') || !seen.has('data')) return fail('no format or no samples');
  const body = Buffer.concat(kept);
  const head = Buffer.alloc(12);
  head.write('RIFF', 'latin1');
  head.writeUInt32LE(4 + body.length, 4);
  head.write('WAVE', 8, 'latin1');
  return Buffer.concat([head, body]);
}

// ---- MP3: tags stand before the first frame and after the last one ----------------------------------------------------

const syncsafe = (b: Buffer, i: number) =>
  (b.readUInt8(i) << 21) |
  (b.readUInt8(i + 1) << 14) |
  (b.readUInt8(i + 2) << 7) |
  b.readUInt8(i + 3);

const MP3_KBPS = {
  v1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  v2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
} as const;
const MP3_RATE = [44_100, 48_000, 32_000] as const;

/** Length of the layer III frame that starts at `i`, or 0 when no frame starts there. */
function mp3Frame(b: Buffer, i: number, end: number): number {
  if (i + 4 > end || b[i] !== 0xff) return 0;
  const [b1, b2] = [b[i + 1]!, b[i + 2]!];
  const version = (b1 >> 3) & 3; // 3 = MPEG 1, 2 = MPEG 2, 0 = MPEG 2.5
  const bitrate = b2 >> 4;
  const rate = (b2 >> 2) & 3;
  if ((b1 & 0xe6) !== 0xe2 || version === 1 || !bitrate || bitrate === 15 || rate === 3) return 0;
  const v1 = version === 3;
  const hz = MP3_RATE[rate]! / (v1 ? 1 : version === 2 ? 2 : 4);
  const kbps = (v1 ? MP3_KBPS.v1 : MP3_KBPS.v2)[bitrate]!;
  return Math.floor(((v1 ? 144 : 72) * kbps * 1000) / hz) + ((b2 >> 1) & 1);
}

function mp3(b: Buffer): Buffer {
  let from = 0;
  let to = b.length;
  // in front: ID3v2 (also several in a row), APE
  for (let again = true; again;) {
    again = false;
    if (to - from >= 10 && str(b, from, 3) === 'ID3') {
      from += 10 + syncsafe(b, from + 6) + (b[from + 5]! & 0x10 ? 10 : 0);
      again = true;
    } else if (to - from >= 32 && str(b, from, 8) === 'APETAGEX') {
      from += 32 + b.readUInt32LE(from + 12);
      again = true;
    }
    if (from > to) return fail('a tag runs past the end');
  }
  // behind: ID3v1 and its extension, Lyrics3, APE, ID3v2 with a footer, in whatever order they were added
  for (let again = true; again;) {
    again = false;
    const was = to;
    const tail = (n: number, word: string) =>
      to - from >= n && str(b, to - n, word.length) === word;
    if (tail(128, 'TAG')) to -= 128;
    else if (tail(227, 'TAG+')) to -= 227;
    else if (tail(9, 'LYRICS200')) to -= 15 + Number.parseInt(str(b, to - 15, 6), 10);
    else if (tail(9, 'LYRICSEND')) to = b.lastIndexOf('LYRICSBEGIN', to - 9, 'latin1');
    else if (tail(32, 'APETAGEX'))
      to -= b.readUInt32LE(to - 20) + (b.readUInt32LE(to - 12) & 0x80000000 ? 32 : 0);
    else if (tail(10, '3DI')) to -= 20 + syncsafe(b, to - 4);
    else continue;
    if (!(to >= from)) return fail('a tag runs past the start');
    // a tag that says it has no length, or less than none, would be looked at for ever
    if (to >= was) return fail('a tag without a length');
    again = true;
  }
  // What is left is frames, one after the other. Bytes that are no frame (filler after a tag, a tag in the middle of a
  // recording put together from parts, a tag of a kind not known above) are left out. A frame counts when the one
  // before it ended where it starts, or when another frame, or the end, follows it.
  const frames: Buffer[] = [];
  let chained = false;
  for (let i = from; i < to;) {
    const n = mp3Frame(b, i, to);
    if (n && (chained || i + n === to || mp3Frame(b, i + n, to))) {
      frames.push(b.subarray(i, Math.min(to, i + n)));
      i += n;
      chained = true;
    } else {
      i++;
      chained = false;
    }
  }
  return frames.length ? Buffer.concat(frames) : fail('no sound');
}

// ---- Ogg: the second packet is the list of tags; it is emptied where it stands ----------------------------------------

const OGG_CRC = Array.from({ length: 256 }, (_, n) => {
  let r = n << 24;
  for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  return r >>> 0;
});

/** The checksum of one page, counted with its own field at zero. */
export function oggChecksum(page: Buffer): number {
  let crc = 0;
  for (let i = 0; i < page.length; i++) {
    const byte = i >= 22 && i < 26 ? 0 : page[i]!;
    crc = ((crc << 8) ^ OGG_CRC[((crc >>> 24) ^ byte) & 0xff]!) >>> 0;
  }
  return crc;
}

type Range = { from: number; to: number };

/**
 * An empty Vorbis comment list of exactly `size` bytes: no vendor, no comments, and filler that decoders skip
 * (Opus: RFC 7845 §5.2 padding; Vorbis: bytes after the framing bit).
 */
function emptyComments(size: number, opus: boolean): Buffer {
  const magic = opus ? 'OpusTags' : '\x03vorbis';
  if (size < magic.length + 8 + (opus ? 0 : 1)) return fail('the tag packet is too short');
  const out = Buffer.alloc(size);
  out.write(magic, 'latin1');
  if (!opus) out[magic.length + 8] = 1;
  return out;
}

function ogg(b: Buffer): Buffer {
  const out = Buffer.from(b);
  const pages: Range[] = [];
  let stream: number | null = null;
  let packet = 0;
  let parts: (Range & { page: number })[] = [];
  let first: Buffer | null = null;
  let tags: typeof parts | null = null;
  let end = out.length;
  for (let i = 0; i < out.length;) {
    if (str(out, i, 4) !== 'OggS' || out.readUInt8(i + 4) !== 0) {
      // Bytes after the last page (a tag that some program hung on the end) are no part of the stream.
      if (!pages.length || out.indexOf('OggS', i, 'latin1') >= 0) return fail('not an Ogg page');
      end = i;
      break;
    }
    const serial = out.readUInt32LE(i + 14);
    // A second stream would bring its own tags (and may be a picture): one sound, one stream.
    const begins = (out.readUInt8(i + 5) & 0x02) !== 0;
    if (stream !== null && (serial !== stream || begins)) return fail('more than one stream');
    stream = serial;
    const segments = out.readUInt8(i + 26);
    let p = i + 27 + segments;
    for (let s = 0; s < segments; s++) {
      const length = out.readUInt8(i + 27 + s);
      if (packet < 2 && length) parts.push({ from: p, to: p + length, page: pages.length });
      p += length;
      if (length === 255 || packet >= 2) continue;
      if (packet === 0) first = Buffer.concat(parts.map((r) => out.subarray(r.from, r.to)));
      else tags = parts;
      packet++;
      parts = [];
    }
    if (p > out.length) return fail('a page runs past the end');
    pages.push({ from: i, to: p });
    i = p;
  }
  if (!first || !tags) return fail('no tag packet');
  const opus = str(first, 0, 8) === 'OpusHead';
  if (!opus && str(first, 0, 7) !== '\x01vorbis') return fail('neither Opus nor Vorbis');
  const was = Buffer.concat(tags.map((r) => out.subarray(r.from, r.to)));
  if (str(was, 0, opus ? 8 : 7) !== (opus ? 'OpusTags' : '\x03vorbis'))
    return fail('no tag packet');
  const empty = emptyComments(was.length, opus);
  let done = 0;
  for (const r of tags) {
    empty.copy(out, r.from, done, done + (r.to - r.from));
    done += r.to - r.from;
  }
  for (const n of new Set(tags.map((r) => r.page))) {
    const page = pages[n]!;
    out.writeUInt32LE(oggChecksum(out.subarray(page.from, page.to)), page.from + 22);
  }
  return out.subarray(0, end);
}

// ---- MP4: boxes of tags become `free` boxes of the same size ------------------------------------------------------------

type Box = { type: string; at: number; head: number; end: number };
type BoxRule = 'keep' | 'blank' | ((b: Buffer, box: Box) => void);

function eachBox(b: Buffer, from: number, to: number, visit: (box: Box) => void) {
  for (let i = from; i < to;) {
    if (to - i < 8) {
      // some writers end with a few zero bytes
      if (b.subarray(i, to).some((x) => x !== 0)) fail('bytes after the last box');
      return;
    }
    let size = b.readUInt32BE(i);
    let head = 8;
    if (size === 1) {
      const long = b.readBigUInt64BE(i + 8);
      if (long > BigInt(Number.MAX_SAFE_INTEGER)) return fail('a box is too large');
      size = Number(long);
      head = 16;
    } else if (size === 0) size = to - i;
    if (size < head || i + size > to) return fail('a box runs past the end');
    visit({ type: str(b, i + 4, 4), at: i, head, end: i + size });
    i += size;
  }
}

const freeBox = (b: Buffer, box: Box) => {
  b.write('free', box.at + 4, 'latin1');
  b.fill(0, box.at + box.head, box.end);
};

/** Room that a writer left free, under its own name. */
const zeroPayload = (b: Buffer, box: Box) => void b.fill(0, box.at + box.head, box.end);
/** Creation and modification time of a movie, a track or a media: 4 bytes each, or 8 in version 1. */
const zeroTimes = (b: Buffer, box: Box) => {
  const at = box.at + box.head;
  b.fill(0, at + 4, Math.min(box.end, at + 4 + (b.readUInt8(at) === 1 ? 16 : 8)));
};
/** The handler's type stays; the maker's code and the name after it go. */
const zeroHandlerName = (b: Buffer, box: Box) => {
  b.fill(0, Math.min(box.end, box.at + box.head + 12), box.end);
};
/** A track of words or pictures (chapter titles, a place for every second) keeps them in the sound data: refused. */
const soundHandler = (b: Buffer, box: Box) => {
  if (str(b, box.at + box.head + 8, 4) !== 'soun') fail('a track that is not sound');
  zeroHandlerName(b, box);
};
/** Where the data is: an entry may name an address or a path on its maker's disk. What follows its flags goes. */
const zeroReferences = (b: Buffer, box: Box) =>
  eachBox(b, box.at + box.head + 8, box.end, (entry) => {
    b.fill(0, Math.min(entry.end, entry.at + entry.head + 4), entry.end);
  });

const inside = (rules: Record<string, BoxRule>, other: 'keep' | 'blank') => (b: Buffer, box: Box) =>
  eachBox(b, box.at + box.head, box.end, (child) => {
    const rule = rules[child.type] ?? other;
    if (rule === 'blank') freeBox(b, child);
    else if (rule !== 'keep') rule(b, child);
  });

const kept = (...types: string[]): Record<string, BoxRule> =>
  Object.fromEntries(types.map((t) => [t, 'keep']));
/** What a decoder reads beside the sound: the settings of each codec, the rate, the layout of the channels. */
const CODEC_BOXES = kept(
  ...['esds', 'dOps', 'dfLa', 'alac', 'dac3', 'dec3', 'dac4', 'ddts', 'damr', 'mhaC', 'pcmC'],
  ...['btrt', 'chan', 'chnl', 'srat'],
);
/** QuickTime puts the settings one level deeper, and ends the list with a box that has no name. */
const WAVE_BOXES = { ...CODEC_BOXES, ...kept('frma', 'mp4a', 'enda', '\0\0\0\0') };
/** The formats of the sound. Before its own boxes an entry has 28 bytes of numbers, and more of them in QuickTime. */
const soundFormats = (b: Buffer, box: Box) => {
  const quickTime = b.readUInt8(box.at + box.head) === 0;
  eachBox(b, box.at + box.head + 8, box.end, (entry) => {
    const version = b.readUInt16BE(entry.at + entry.head + 8);
    const more = !quickTime ? 0 : version === 1 ? 16 : version === 2 ? 36 : 0;
    const head = entry.head + 28 + more;
    if (entry.at + head > entry.end) return fail('a format is cut off');
    inside({ ...CODEC_BOXES, wave: inside(WAVE_BOXES, 'blank') }, 'blank')(b, { ...entry, head });
  });
};
/** The sample tables: what the sound is made of, and where each piece of it lies. */
const TABLES = kept(
  ...['stts', 'ctts', 'cslg', 'stsc', 'stsz', 'stz2', 'stco', 'co64', 'stss', 'stsh'],
  ...['padb', 'stdp', 'sdtp', 'sbgp', 'sgpd', 'subs', 'saiz', 'saio'],
);
const STBL: Record<string, BoxRule> = { ...TABLES, stsd: soundFormats };
const MINF: Record<string, BoxRule> = {
  ...kept('smhd', 'nmhd'),
  gmhd: inside(kept('gmin'), 'blank'),
  dinf: inside({ dref: zeroReferences }, 'blank'),
  stbl: inside(STBL, 'blank'),
  hdlr: zeroHandlerName,
};
const MDIA: Record<string, BoxRule> = {
  mdhd: zeroTimes,
  hdlr: soundHandler,
  minf: inside(MINF, 'blank'),
  elng: 'keep',
};
const TRAK: Record<string, BoxRule> = {
  tkhd: zeroTimes,
  mdia: inside(MDIA, 'blank'),
  edts: inside(kept('elst'), 'blank'),
  tref: 'keep',
};
const MOOV: Record<string, BoxRule> = {
  mvhd: zeroTimes,
  mvex: inside(kept('mehd', 'trex', 'leva'), 'blank'),
  iods: 'keep',
};
/** A piece of a recording that was written while it ran: where its sound lies, and how long each part of it is. */
const TRAF = kept(
  ...['tfhd', 'tfdt', 'trun', 'sbgp', 'sgpd', 'subs', 'saiz', 'saio', 'sdtp', 'senc'],
);
const FILE: Record<string, BoxRule> = {
  ...kept('ftyp', 'styp', 'sidx', 'ssix'),
  wide: zeroPayload,
  mfra: inside(kept('tfra', 'mfro'), 'blank'),
  moof: inside({ mfhd: 'keep', traf: inside(TRAF, 'blank') }, 'blank'),
};

function mp4(b: Buffer): Buffer {
  const out = Buffer.from(b);
  let tracks = 0;
  let sound = false;
  const moov = inside(
    { ...MOOV, trak: (x, box) => (tracks++, inside(TRAK, 'blank')(x, box)) },
    'blank',
  );
  inside({ ...FILE, moov, mdat: () => void (sound = true) }, 'blank')(out, {
    type: '',
    at: 0,
    head: 0,
    end: out.length,
  });
  return tracks && sound ? out : fail('no sound');
}

// ---- WebM: elements of tags become Void elements of the same size ----------------------------------------------------

type Element = { id: number; at: number; data: number; end: number; open: boolean };

function element(b: Buffer, i: number, limit: number): Element {
  const idBytes = Math.clz32(b.readUInt8(i)) - 23;
  if (idBytes > 4 || i + idBytes >= limit) return fail('not an element');
  const id = b.readUIntBE(i, idBytes);
  const first = b.readUInt8(i + idBytes);
  const sizeBytes = Math.clz32(first) - 23;
  if (sizeBytes > 8 || i + idBytes + sizeBytes > limit) return fail('not an element');
  let size = first & (0xff >> sizeBytes);
  let open = size === 0xff >> sizeBytes;
  for (let k = 1; k < sizeBytes; k++) {
    const byte = b.readUInt8(i + idBytes + k);
    size = size * 256 + byte;
    open &&= byte === 0xff;
  }
  const data = i + idBytes + sizeBytes;
  if (!open && data + size > limit) return fail('an element runs past the end');
  return { id, at: i, data, end: open ? limit : data + size, open };
}

const EBML_HEAD = 0x1a45dfa3;
/** Versions, the two limits, and the kind of document. */
const HEAD_KEPT = new Set([0x4286, 0x42f7, 0x42f2, 0x42f3, 0x4282, 0x4287, 0x4285]);
const SEGMENT = 0x18538067;
const VOID = 0xec;
const CHECKSUM = 0xbf;
const CLUSTER = 0x1f43b675;
const INFO = 0x1549a966;
const TRACKS = 0x1654ae6b;
const TRACK = 0xae;
const AUDIO = 0xe1;
const CODEC = 0x86;
const CODEC_PRIVATE = 0x63a2;
const SEEK_HEAD = 0x114d9b74;
const SEEK = 0x4dbb;
const SEEK_ID = 0x53ab;
const CUES = 0x1c53bb6b;
/** What stays of a segment: the tables of positions stay true because nothing moves. */
const SEGMENT_KEPT = new Set([INFO, TRACKS, CLUSTER, SEEK_HEAD, CUES]);
/** Those, and Tags, Attachments, Chapters: where a cluster of unknown size ends. */
const TOP = new Set([...SEGMENT_KEPT, 0x1254c367, 0x1941a469, 0x1043a770, SEGMENT, EBML_HEAD]);
const BLOCK_GROUP = 0xa0;
/** Timestamp, Position, PrevSize, SimpleBlock, BlockGroup. */
const CLUSTER_KEPT = new Set([0xe7, 0xa7, 0xab, 0xa3, BLOCK_GROUP]);
/** Those, and what else may stand in a cluster of unknown size: SilentTracks, EncryptedBlock, filler, a checksum. */
const IN_CLUSTER = new Set([...CLUSTER_KEPT, 0x5854, 0xaf, VOID, CHECKSUM]);
/** Block, BlockDuration, ReferencePriority, ReferenceBlock, DiscardPadding. */
const GROUP_KEPT = new Set([0xa1, 0x9b, 0xfa, 0xfb, 0x75a2]);
/** CuePoint; in it CueTime and CueTrackPositions; in those the numbers that say where. */
const CUE_POINT = 0xbb;
const CUE_POSITIONS = 0xb7;
const CUE_KEPT = new Set([0xb3, CUE_POSITIONS]);
const CUE_NUMBERS = new Set([0xf7, 0xf1, 0xf0, 0xb2, 0x5378, 0xea]);
/** TimestampScale and Duration. Everything else in Info names the file, its maker or its day. */
const INFO_KEPT = new Set([0x2ad7b1, 0x4489]);
/** MuxingApp and WritingApp have to be there: they stay, empty. */
const INFO_EMPTIED = new Set([0x4d80, 0x5741]);
/**
 * What a decoder reads of a track: number, uid, type, the flags, cache and duration settings, language, codec and its
 * private data, delay and pre-roll, Audio, Video, ContentEncodings, and how tracks are combined. The rest are words for
 * people: Name, CodecName, the codec's links, the names of additions.
 */
const TRACK_KEPT = new Set([
  0xd7,
  0x73c5,
  0x83,
  0xb9,
  0x88,
  0x55aa,
  0x55ab,
  0x55ac,
  0x55ad,
  0x55ae,
  0x55af,
  0x9c,
  0x6de7,
  0x6df8,
  0x23e383,
  0x234e7a,
  0x23314f,
  0x537f,
  0x55ee,
  0x22b59c,
  0x22b59d,
  CODEC,
  CODEC_PRIVATE,
  0xaa,
  0x6fab,
  0x56aa,
  0x56bb,
  0x6624,
  0xe0,
  AUDIO,
  0xe2,
  0x6d80,
]);
/** SamplingFrequency, OutputSamplingFrequency, Channels, ChannelPositions, BitDepth, Emphasis. */
const AUDIO_KEPT = new Set([0xb5, 0x78b5, 0x9f, 0x7d7b, 0x6264, 0x52f1]);

/** A Void element of exactly the same length, so that nothing after it moves. */
function blank(b: Buffer, e: Element) {
  if (e.open) return fail('a part of unknown size cannot be blanked');
  const n = e.end - e.at;
  b.fill(0, e.at, e.end);
  b[e.at] = VOID;
  if (n <= 128) b[e.at + 1] = 0x80 | (n - 2);
  else {
    b[e.at + 1] = 0x01;
    b.writeUIntBE(n - 9, e.at + 3, 6);
  }
}

/**
 * Every part of `parent`. Filler can hold what an editor left behind when it took a tag out: it is emptied, wherever it
 * stands, and `visit` does not see it.
 */
function children(b: Buffer, parent: Element, visit: (e: Element) => void) {
  for (let i = parent.data; i < parent.end;) {
    const e = element(b, i, parent.end);
    if (e.open) return fail('a part of unknown size');
    if (e.id === VOID) b.fill(0, e.data, e.end);
    else visit(e);
    i = e.end;
  }
}

/** Blanks every part of `parent` that is not in `keep`, a checksum among them: it would not be right any more. */
const only = (b: Buffer, parent: Element, keep: Set<number>, then?: (e: Element) => void): void =>
  children(b, parent, (e) => {
    if (!keep.has(e.id)) blank(b, e);
    else then?.(e);
  });

/** The three Vorbis headers stand in CodecPrivate, the middle one being the list of tags. */
function vorbisPrivate(b: Buffer, e: Element) {
  let i = e.data;
  if (b.readUInt8(i++) !== 2) return fail('unknown Vorbis headers');
  const sizes = [0, 0];
  for (let k = 0; k < 2; k++) {
    let byte: number;
    do sizes[k]! += byte = b.readUInt8(i++);
    while (byte === 255);
  }
  const from = i + sizes[0]!;
  if (from + sizes[1]! > e.end || str(b, from, 7) !== '\x03vorbis')
    return fail('unknown Vorbis headers');
  emptyComments(sizes[1]!, false).copy(b, from);
}

function track(b: Buffer, e: Element) {
  let codec = '';
  children(b, e, (c) => {
    if (c.id === CODEC) codec = str(b, c.data, c.end - c.data);
  });
  only(b, e, TRACK_KEPT, (c) => {
    if (c.id === CODEC_PRIVATE && codec === 'A_VORBIS') vorbisPrivate(b, c);
    else if (c.id === AUDIO) only(b, c, AUDIO_KEPT);
  });
}

/** An entry that points at a part which is blanked now would point at nothing: it goes as well. */
function seekHead(b: Buffer, e: Element) {
  children(b, e, (entry) => {
    let kept = false;
    if (entry.id === SEEK)
      children(b, entry, (c) => {
        const n = c.end - c.data;
        if (c.id === SEEK_ID) kept = n >= 1 && n <= 4 && SEGMENT_KEPT.has(b.readUIntBE(c.data, n));
      });
    if (!kept) blank(b, entry);
  });
}

/** The end of a cluster of unknown size, as browsers write while they record: where the next part of the file begins. */
function clusterEnd(b: Buffer, from: number, limit: number): number {
  for (let i = from; i < limit;) {
    const e = element(b, i, limit);
    if (TOP.has(e.id)) return i;
    if (e.open || !IN_CLUSTER.has(e.id)) return fail('unknown part in a cluster');
    i = e.end;
  }
  return limit;
}

/** The sound, block by block. The blocks themselves are not looked into. */
const cluster = (b: Buffer, e: Element) =>
  only(b, e, CLUSTER_KEPT, (c) => {
    if (c.id === BLOCK_GROUP) only(b, c, GROUP_KEPT);
  });

function segment(b: Buffer, s: Element): boolean {
  let sound = false;
  for (let i = s.data; i < s.end;) {
    const e = element(b, i, s.end);
    if (e.id === CLUSTER) {
      sound = true;
      const end = e.open ? clusterEnd(b, e.data, s.end) : e.end;
      cluster(b, { ...e, end });
      i = end;
      continue;
    }
    if (e.open) return fail('a part of unknown size');
    if (e.id === SEGMENT || e.id === EBML_HEAD) return fail('more than one recording');
    if (e.id === INFO)
      children(b, e, (c) => {
        if (INFO_EMPTIED.has(c.id)) b.fill(0, c.data, c.end);
        else if (!INFO_KEPT.has(c.id)) blank(b, c);
      });
    else if (e.id === TRACKS)
      children(b, e, (c) => {
        if (c.id === TRACK) track(b, c);
        else blank(b, c);
      });
    else if (e.id === SEEK_HEAD) seekHead(b, e);
    else if (e.id === CUES)
      only(b, e, new Set([CUE_POINT]), (point) =>
        only(b, point, CUE_KEPT, (c) => {
          if (c.id === CUE_POSITIONS) only(b, c, CUE_NUMBERS);
        }),
      );
    else if (e.id === VOID) b.fill(0, e.data, e.end);
    else blank(b, e);
    i = e.end;
  }
  return sound;
}

function webm(b: Buffer): Buffer {
  const out = Buffer.from(b);
  let segments = 0;
  let sound = false;
  for (let i = 0; i < out.length;) {
    const e = element(out, i, out.length);
    if (e.id === SEGMENT) {
      if (segments++) return fail('more than one recording');
      sound = segment(out, e);
    } else if (e.id === EBML_HEAD && i === 0 && !e.open) only(out, e, HEAD_KEPT);
    else if (e.id === VOID && !e.open) out.fill(0, e.data, e.end);
    else return fail('unknown part');
    i = e.end;
  }
  return sound ? out : fail('no sound');
}
