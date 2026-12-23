/** Detects the real file type from magic bytes. The client-declared mime type and file name are never trusted. */
export type AudioType = 'audio/webm' | 'audio/ogg' | 'audio/mp4' | 'audio/mpeg' | 'audio/wav';
export type SniffedType = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf' | AudioType;

const has = (buf: Buffer, text: string, from = 0, to = buf.length) =>
  buf.subarray(from, to).includes(Buffer.from(text, 'latin1'));

/** WebM, Ogg and MP4 also hold video. ลานสนทนา takes video as a link only, so a file with a picture track is refused. */
const mp4Tracks = (buf: Buffer) => {
  const kinds = new Set<string>();
  // hdlr box: 'hdlr' · version+flags (4) · pre_defined (4) · handler type (4)
  for (let i = buf.indexOf('hdlr'); i >= 0 && i + 16 <= buf.length; i = buf.indexOf('hdlr', i + 4))
    kinds.add(buf.subarray(i + 12, i + 16).toString('latin1'));
  return kinds;
};

function sniffAudio(buf: Buffer): AudioType | null {
  if (buf.length < 12) return null;
  const at = (i: number, n: number) => buf.subarray(i, i + n).toString('latin1');
  if (buf.readUInt32BE(0) === 0x1a45dfa3) {
    // Matroska codec ids stand in the track list at the front of the file.
    const head = 256 * 1024;
    const webm = has(buf, 'webm', 0, 128);
    return webm && !has(buf, 'V_', 0, head) && /A_(OPUS|VORBIS)/.test(at(0, head))
      ? 'audio/webm'
      : null;
  }
  if (at(0, 4) === 'OggS')
    return !has(buf, 'theora', 0, 4096) &&
      (has(buf, 'OpusHead', 0, 4096) || has(buf, '\x01vorbis', 0, 4096))
      ? 'audio/ogg'
      : null;
  if (at(4, 4) === 'ftyp') {
    const tracks = mp4Tracks(buf);
    return tracks.has('soun') && !tracks.has('vide') ? 'audio/mp4' : null;
  }
  if (at(0, 4) === 'RIFF' && at(8, 4) === 'WAVE') return 'audio/wav';
  // MP3: an ID3 tag, or a frame header (sync, layer III, a real bitrate and sample rate)
  if (at(0, 3) === 'ID3') return 'audio/mpeg';
  const [b0, b1, b2] = [buf[0]!, buf[1]!, buf[2]!];
  if (
    b0 === 0xff &&
    (b1 & 0xe6) === 0xe2 &&
    (b1 & 0x18) !== 0x08 &&
    b2 >> 4 !== 0 &&
    b2 >> 4 !== 15 &&
    ((b2 >> 2) & 3) !== 3
  )
    return 'audio/mpeg';
  return null;
}

export function sniff(buf: Buffer): SniffedType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return 'image/png';
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  )
    return 'image/webp';
  if (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  return sniffAudio(buf);
}

export const EXT: Record<SniffedType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
};
export const isImage = (t: SniffedType) => t.startsWith('image/');
export const isAudio = (t: SniffedType): t is AudioType => t.startsWith('audio/');
