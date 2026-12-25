import type { AudioType } from '../documents/file-sniff';

/**
 * Length of a sound file in seconds, read from the container only (nothing is decoded, no dependency). Used to hold
 * uploads to BOARD_AUDIO_MAX_MINUTES. null = the file does not say: some browsers write no length for a live
 * recording, and then the recorder's own clock is used.
 */
export function audioSeconds(buf: Buffer, type: AudioType): number | null {
  let s: number | null;
  try {
    s = READERS[type](buf);
  } catch {
    s = null; // truncated file: a read past the end
  }
  return s !== null && Number.isFinite(s) && s > 0 ? s : null;
}

const READERS: Record<AudioType, (b: Buffer) => number | null> = {
  'audio/wav': wav,
  'audio/mpeg': mp3,
  'audio/ogg': ogg,
  'audio/mp4': mp4,
  'audio/webm': webm,
};

function wav(b: Buffer): number | null {
  let byteRate = 0;
  for (let i = 12; i + 8 <= b.length;) {
    const id = b.toString('latin1', i, i + 4);
    const size = b.readUInt32LE(i + 4);
    if (id === 'fmt ') byteRate = b.readUInt32LE(i + 16);
    // A live recording may declare 0 or 4 GB; what is really there counts.
    if (id === 'data')
      return byteRate ? Math.min(size || Infinity, b.length - i - 8) / byteRate : null;
    i += 8 + size + (size % 2);
  }
  return null;
}

const MP3_KBPS = {
  v1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  v2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
} as const;
const MP3_RATE = [44_100, 48_000, 32_000] as const;

/** Walks every frame, so variable bit rate files are exact. */
function mp3(b: Buffer): number | null {
  let i = 0;
  if (b.toString('latin1', 0, 3) === 'ID3')
    i = 10 + ((b[6]! << 21) | (b[7]! << 14) | (b[8]! << 7) | b[9]!);
  let seconds = 0;
  while (i + 4 <= b.length) {
    const version = (b[i + 1]! >> 3) & 3; // 3 = MPEG 1, 2 = MPEG 2, 0 = MPEG 2.5
    const bitrate = b[i + 2]! >> 4;
    const rate = (b[i + 2]! >> 2) & 3;
    const frame =
      b[i] === 0xff && (b[i + 1]! & 0xe6) === 0xe2 && version !== 1 && bitrate && bitrate < 15;
    if (!frame || rate === 3) {
      i++;
      continue;
    }
    const v1 = version === 3;
    const hz = MP3_RATE[rate]! / (v1 ? 1 : version === 2 ? 2 : 4);
    const kbps = (v1 ? MP3_KBPS.v1 : MP3_KBPS.v2)[bitrate]!;
    seconds += (v1 ? 1152 : 576) / hz;
    i += Math.floor(((v1 ? 144 : 72) * kbps * 1000) / hz) + ((b[i + 2]! >> 1) & 1);
  }
  return seconds;
}

function ogg(b: Buffer): number | null {
  const opus = b.indexOf('OpusHead');
  const vorbis = b.indexOf('\x01vorbis', 0, 'latin1');
  const last = b.lastIndexOf('OggS');
  if (last < 0) return null;
  const samples = Number(b.readBigInt64LE(last + 6));
  if (opus >= 0) return (samples - b.readUInt16LE(opus + 10)) / 48_000;
  return vorbis >= 0 ? samples / b.readUInt32LE(vorbis + 12) : null;
}

function mp4(b: Buffer): number | null {
  const i = b.indexOf('mvhd');
  if (i < 0) return null;
  const long = b[i + 4] === 1;
  const scale = b.readUInt32BE(i + (long ? 24 : 16));
  const length = long ? Number(b.readBigUInt64BE(i + 28)) : b.readUInt32BE(i + 20);
  return scale ? length / scale : null;
}

/** EBML number after an element id: how many bytes hold the size, and the size. */
function vint(b: Buffer, i: number) {
  const first = b[i]!;
  const bytes = first ? Math.clz32(first) - 23 : 9;
  let value = first & (0xff >> bytes);
  for (let k = 1; k < bytes; k++) value = value * 256 + b[i + k]!;
  return { bytes, value };
}
const uint = (b: Buffer, i: number, n: number) => {
  let v = 0;
  for (let k = 0; k < n; k++) v = v * 256 + b[i + k]!;
  return v;
};
const CLUSTER = Buffer.from([0x1f, 0x43, 0xb6, 0x75]);

/**
 * The Duration element when there is one. A browser recording has none: then the time of the last cluster plus the
 * last block inside it (both in milliseconds with the default time scale, which browsers use).
 */
function webm(b: Buffer): number | null {
  const firstCluster = b.indexOf(CLUSTER);
  const head = b.subarray(0, firstCluster < 0 ? b.length : firstCluster);
  const d = head.indexOf(Buffer.from([0x44, 0x89]));
  if (d >= 0) {
    const size = vint(head, d + 2);
    const at = d + 2 + size.bytes;
    if (size.value === 4) return head.readFloatBE(at) / 1000;
    if (size.value === 8) return head.readDoubleBE(at) / 1000;
  }
  const last = b.lastIndexOf(CLUSTER);
  if (last < 0) return null;
  let i = last + 4;
  i += vint(b, i).bytes;
  if (b[i] !== 0xe7) return null;
  const t = vint(b, i + 1);
  // a number has eight bytes at most; a file that says more would keep the reader counting for ever
  if (t.value > 8) return null;
  const start = uint(b, i + 1 + t.bytes, t.value);
  i += 1 + t.bytes + t.value;
  let offset = 0;
  while (i < b.length && b[i] === 0xa3) {
    const size = vint(b, i + 1);
    const block = i + 1 + size.bytes;
    if (block + 4 > b.length) break;
    offset = b.readInt16BE(block + vint(b, block).bytes);
    i = block + size.value;
  }
  return (start + offset) / 1000;
}
