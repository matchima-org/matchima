import {
  cluster,
  EBML,
  mp3File,
  mp4File,
  oggPage,
  opusHead,
  text,
  wavFile,
} from '../../../test/sound-files';
import { sniff } from '../documents/file-sniff';
import { audioSeconds } from './audio-length';

describe('audioSeconds', () => {
  it('WAV: from the byte rate, whatever a live recorder declared', () => {
    expect(audioSeconds(wavFile(3), 'audio/wav')).toBe(3);
    expect(audioSeconds(wavFile(2, 0xffffffff), 'audio/wav')).toBe(2);
    expect(audioSeconds(text('RIFF0000WAVE'), 'audio/wav')).toBeNull();
  });
  it('MP3: every frame counts, after an ID3 tag too', () => {
    const s = (100 * 1152) / 44_100;
    expect(audioSeconds(mp3File(100), 'audio/mpeg')).toBeCloseTo(s, 5);
    expect(audioSeconds(mp3File(100, true), 'audio/mpeg')).toBeCloseTo(s, 5);
    expect(audioSeconds(Buffer.alloc(100), 'audio/mpeg')).toBeNull();
  });
  it('Ogg Opus: from the last page', () => {
    const f = Buffer.concat([oggPage(0, opusHead), oggPage(48_000 * 5 + 312, Buffer.alloc(50))]);
    expect(audioSeconds(f, 'audio/ogg')).toBe(5);
    expect(audioSeconds(text('nothing here'), 'audio/ogg')).toBeNull();
  });
  it('MP4: from the movie header, unknown when it says 0', () => {
    expect(audioSeconds(mp4File(['soun'], 1000, 61_000), 'audio/mp4')).toBe(61);
    expect(audioSeconds(mp4File(['soun'], 1000, 0), 'audio/mp4')).toBeNull();
    expect(audioSeconds(text('ftyp'), 'audio/mp4')).toBeNull();
  });
  it('WebM: the Duration element, else the last block of the last cluster', () => {
    const duration = Buffer.alloc(7);
    duration.set([0x44, 0x89, 0x84]);
    duration.writeFloatBE(12_500, 3);
    expect(audioSeconds(Buffer.concat([EBML, duration, cluster(0, 0)]), 'audio/webm')).toBe(12.5);
    const live = Buffer.concat([EBML, text('A_OPUS'), cluster(0, 900), cluster(60_000, 480)]);
    expect(audioSeconds(live, 'audio/webm')).toBeCloseTo(60.48, 5);
    expect(audioSeconds(EBML, 'audio/webm')).toBeNull();
  });
  it('a cut-off file is unknown, never an error', () => {
    expect(audioSeconds(mp4File(['soun'], 1000, 1).subarray(0, 40), 'audio/mp4')).toBeNull();
    expect(audioSeconds(text('OggS'), 'audio/ogg')).toBeNull();
  });
  it('a time that says it is longer than the file is unknown, and nobody waits for it', () => {
    // the id of the time in a cluster, then a length of 2^56 - 2 bytes
    const time = Buffer.from([0xe7, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xfe]);
    const start = Buffer.from([0x1f, 0x43, 0xb6, 0x75, 0x81]);
    expect(audioSeconds(Buffer.concat([EBML, start, time]), 'audio/webm')).toBeNull();
  });
});

describe('sniffing sound files', () => {
  it('knows the five sound types by their bytes', () => {
    expect(sniff(wavFile(1))).toBe('audio/wav');
    expect(sniff(mp3File(2))).toBe('audio/mpeg');
    expect(sniff(mp3File(2, true))).toBe('audio/mpeg');
    expect(sniff(oggPage(0, opusHead))).toBe('audio/ogg');
    expect(sniff(mp4File(['soun'], 1, 1))).toBe('audio/mp4');
    expect(sniff(Buffer.concat([EBML, text('A_OPUS')]))).toBe('audio/webm');
  });
  it('refuses the same containers when they carry a picture track (video is a link only)', () => {
    expect(sniff(mp4File(['soun', 'vide'], 1, 1))).toBeNull();
    expect(sniff(mp4File(['vide'], 1, 1))).toBeNull();
    expect(sniff(Buffer.concat([EBML, text('V_VP9A_OPUS')]))).toBeNull();
    expect(sniff(oggPage(0, Buffer.concat([text('\x80theora'), opusHead])))).toBeNull();
  });
  it('still knows pictures and PDF, and nothing else', () => {
    expect(sniff(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniff(text('%PDF-1.7 and more'))).toBe('application/pdf');
    expect(sniff(text('<html><script>'))).toBeNull();
    expect(sniff(Buffer.alloc(3))).toBeNull();
  });
});
