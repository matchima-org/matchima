import { liveDayAndTime, type LivePersonView } from '@matchima/shared';
import { live as t } from '@/i18n/th-live';
import { thaiNum } from '../thai-num';

/** Pure text helpers of ห้องสนทนาสด (docs/PRD.md §16), used on the server and in the browser. */
export const LIVE_HOME = '/pativedha/live';
export const liveHref = (id: string) => `${LIVE_HOME}/${encodeURIComponent(id)}`;

const timeFmt = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Bangkok',
});
/** [เวลา] of today: ๑๙:๓๐ น. */
export const clockTime = (iso: string) => `${thaiNum(timeFmt.format(new Date(iso)))} น.`;
/** [วันและเวลา]: ๒๖ ธ.ค. ๒๕๖๙ ๑๙:๓๐ น. The same words as in the LINE message about a cancelled room. */
export const dayAndTime = (iso: string) => liveDayAndTime(iso);

/** เปิดมาแล้ว [เวลา], in whole minutes. */
export function openFor(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return t.room.justOpened;
  if (minutes < 60) return t.room.minutes(thaiNum(minutes));
  const rest = minutes % 60;
  return t.room.hours(thaiNum(Math.floor(minutes / 60)), rest ? thaiNum(rest) : null);
}

/** LIVE_HOST_GRACE_SECONDS as the host reads it. */
export const graceTime = (seconds: number) =>
  seconds % 60 ? t.hostRoom.seconds(thaiNum(seconds)) : t.room.minutes(thaiNum(seconds / 60));

export const names = (list: string[]) => list.join(', ');
export const onStage = (p: LivePersonView) => p.seat !== 'LISTENER';

/** What a date-and-time field holds (Bangkok time, as the schedule is read), and back. */
const fieldFmt = new Intl.DateTimeFormat('sv-SE', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Bangkok',
});
export const toField = (iso: string) => fieldFmt.format(new Date(iso)).replace(' ', 'T');
export const fromField = (value: string) => (value ? `${value.slice(0, 16)}:00+07:00` : '');
