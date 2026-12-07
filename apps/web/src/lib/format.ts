import { formatBaht } from '@sahadhammika/shared';

export const baht = (satang: number) => formatBaht(satang);

const DAY = 86_400_000;
/** Whole days left until the deadline (ceil), 0 when due today or past. Stated as a fact, never as pressure. */
export function daysLeft(deadline: string | Date, now = new Date()): number {
  return Math.max(0, Math.ceil((new Date(deadline).getTime() - now.getTime()) / DAY));
}

const dateFmt = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Bangkok',
});
export const thaiDate = (iso: string | Date) => dateFmt.format(new Date(iso));

export function yearsSince(iso: string | null, now = new Date()): number {
  if (!iso) return 0;
  return Math.floor((now.getTime() - new Date(iso).getTime()) / (365.25 * DAY));
}
