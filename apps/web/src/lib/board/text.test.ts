import { describe, expect, it } from 'vitest';
import {
  boardTime,
  cardTags,
  clock,
  initial,
  listHref,
  loginHref,
  mediaChips,
  mineHref,
  newThreadHref,
  parseTextQuery,
  readerHref,
  tagQueryAt,
  threadHref,
  volumeItem,
} from './text';

describe('times and lengths', () => {
  const now = new Date('2026-12-24T12:00:00Z');
  const ago = (ms: number) => boardTime(new Date(now.getTime() - ms).toISOString(), now);
  it('says how long ago within a day, then the date', () => {
    expect(ago(20_000)).toBe('เมื่อครู่');
    expect(ago(5 * 60_000)).toBe('๕ นาทีที่แล้ว');
    expect(ago(23 * 3600_000)).toBe('๒๓ ชั่วโมงที่แล้ว');
    expect(ago(24 * 3600_000)).toBe('๒๓ ธ.ค. ๒๕๖๙');
  });
  it('writes the length of a sound', () => {
    expect([0, 9.9, 65, 3599, 3600, 3725].map(clock)).toEqual([
      '00:00',
      '00:09',
      '01:05',
      '59:59',
      '1:00:00',
      '1:02:05',
    ]);
  });
});

describe('what stands after an @', () => {
  it('reads volume and item in the ways people write them, in either digits', () => {
    for (const q of ['9/1', '๙/๑', '9-1', '9.1', '9:1', '9 1', 'เล่ม 9 ข้อ 1', 'เล่มที่ ๙ ข้อที่ ๑'])
      expect(parseTextQuery(q), q).toEqual({ volume: 9, item: 1 });
    for (const q of ['9', 'เล่ม ๙', '9/'])
      expect(parseTextQuery(q), q).toEqual({ volume: 9, item: null });
  });
  it('takes anything else as a name', () => {
    expect(parseTextQuery(' [ชื่อพระสูตร] ')).toEqual({ name: '[ชื่อพระสูตร]' });
    expect(parseTextQuery('123/4')).toEqual({ name: '123/4' });
    expect(parseTextQuery('  ')).toBeNull();
  });

  const tags = [{ label: '[ชื่อพระสูตร] ๙/๑' }];
  const at = (text: string, caret = text.length) => tagQueryAt(text, caret, tags);
  it('finds the word being typed at the caret', () => {
    expect(at('[ข้อความ] @[ชื่อ')).toEqual({ start: 10, q: '[ชื่อ' });
    expect(at('@')).toEqual({ start: 0, q: '' });
    expect(at('ก @ข ค', 4)).toEqual({ start: 2, q: 'ข' });
  });
  it('is quiet in prose, e-mail addresses and finished tags', () => {
    expect(at('[ข้อความ]')).toBeNull();
    expect(at('name@example.com')).toBeNull();
    expect(at('@[ชื่อพระสูตร] ๙/๑ [ข้อความ]')).toBeNull();
    expect(at('@[ชื่อ\nบรรทัดใหม่')).toBeNull();
    expect(at(`@${'ก'.repeat(61)}`)).toBeNull();
    expect(at('@ข', 0)).toBeNull();
  });
});

describe('cards', () => {
  it('lists media in the boards’ words', () => {
    const none = { images: 0, audio: false, audioSec: null, video: false };
    expect(mediaChips(none)).toEqual([]);
    expect(mediaChips({ images: 3, audio: true, audioSec: 12, video: true })).toEqual([
      'รูป ๓',
      'เสียง 00:12',
      'ลิงก์วิดีโอ',
    ]);
    expect(mediaChips({ ...none, audio: true })).toEqual(['เสียง']);
  });
  it('names each tagged text once, three at most', () => {
    const tags = ['a', 'a', 'b', 'c', 'd'].map((path) => ({
      path,
      label: path,
      edition: 'main',
      n: 1,
      title: path,
      ref: '๙/๑',
      pitaka: '',
      editionName: '',
    }));
    expect(cardTags({ tags }).map((x) => x.path)).toEqual(['a', 'b', 'c']);
  });
  it('takes the first letter of the name for the round mark', () => {
    expect(initial('[ชื่อที่แสดง]')).toBe('ช');
    expect(initial('')).toBe('');
  });
});

describe('addresses', () => {
  it('opens the reading room at the tagged item and edition', () => {
    expect(volumeItem(9, 12)).toBe('๙/๑๒');
    expect(volumeItem(9, null)).toBe('๙');
    expect(readerHref({ path: 'sutta/s1/s1-2', edition: 'main', n: 12 })).toBe(
      '/knowledge/tipitaka/sutta/s1/s1-2?ed=main#p๑๒',
    );
    expect(readerHref({ path: 'sutta/s1/s1-2', edition: 'main', n: null })).toBe(
      '/knowledge/tipitaka/sutta/s1/s1-2?ed=main',
    );
  });
  it('keeps defaults out of the list address', () => {
    expect(listHref({ filter: 'all', sort: 'reply', page: 1 })).toBe('/pativedha/board');
    expect(listHref({ room: 'TEXT', filter: 'image', sort: 'new', page: 2 })).toBe(
      '/pativedha/board?room=TEXT&filter=image&sort=new&page=2',
    );
    expect(newThreadHref()).toBe('/pativedha/board/new');
    expect(newThreadHref({ ref: 'sutta/s1/s1-2', n: 3, ed: 'main' })).toBe(
      '/pativedha/board/new?ref=sutta%2Fs1%2Fs1-2&n=3&ed=main',
    );
    expect(mineHref('threads')).toBe('/me/board');
    expect(mineHref('notices', 2)).toBe('/me/board?tab=notices&page=2');
    expect(loginHref(threadHref('a b'))).toBe('/login?next=%2Fpativedha%2Fboard%2Ft%2Fa%2520b');
  });
  it('keeps the query where URLSearchParams cannot count yet (Safari before 17)', () => {
    const size = Object.getOwnPropertyDescriptor(URLSearchParams.prototype, 'size')!;
    Object.defineProperty(URLSearchParams.prototype, 'size', { get: () => undefined });
    try {
      expect(listHref({ sort: 'new' })).toBe('/pativedha/board?sort=new');
      expect(newThreadHref({ ref: 'sutta/s1/s1-2', n: 3 })).toBe(
        '/pativedha/board/new?ref=sutta%2Fs1%2Fs1-2&n=3',
      );
      expect(mineHref('replies')).toBe('/me/board?tab=replies');
      expect(listHref({})).toBe('/pativedha/board');
    } finally {
      Object.defineProperty(URLSearchParams.prototype, 'size', size);
    }
  });
});
