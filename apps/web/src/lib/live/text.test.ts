import { describe, expect, it } from 'vitest';
import { clockTime, dayAndTime, fromField, graceTime, openFor, toField } from './text';

describe('times of a live room', () => {
  it('say how long it has been open', () => {
    expect(openFor(0)).toBe('ไม่ถึงนาที');
    expect(openFor(59)).toBe('ไม่ถึงนาที');
    expect(openFor(60)).toBe('๑ นาที');
    expect(openFor(59 * 60 + 59)).toBe('๕๙ นาที');
    expect(openFor(3600)).toBe('๑ ชั่วโมง');
    expect(openFor(2 * 3600 + 5 * 60)).toBe('๒ ชั่วโมง ๕ นาที');
  });
  it('say how long a room waits for its host', () => {
    expect(graceTime(90)).toBe('๙๐ วินาที');
    expect(graceTime(120)).toBe('๒ นาที');
  });
  it('are Bangkok time wherever the reader is', () => {
    expect(clockTime('2026-12-26T12:30:00.000Z')).toBe('๑๙:๓๐ น.');
    expect(dayAndTime('2026-12-26T18:05:00.000Z')).toContain('๐๑:๐๕ น.');
    expect(dayAndTime('2026-12-26T18:05:00.000Z')).toContain('๒๕๖๙');
    // one way of writing [วันและเวลา], on the pages and in the LINE message about a cancelled room
    expect(dayAndTime('2026-12-26T12:30:00.000Z')).toBe('๒๖ ธ.ค. ๒๕๖๙ ๑๙:๓๐ น.');
  });
  it('go into the field of the form and come back the same', () => {
    expect(toField('2026-12-26T12:30:00.000Z')).toBe('2026-12-26T19:30');
    expect(new Date(fromField('2026-12-26T19:30')).toISOString()).toBe('2026-12-26T12:30:00.000Z');
    expect(new Date(fromField('2026-12-26T19:30:15')).toISOString()).toBe(
      '2026-12-26T12:30:00.000Z',
    );
    expect(fromField('')).toBe('');
  });
});
