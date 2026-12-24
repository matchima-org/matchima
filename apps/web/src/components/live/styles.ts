/**
 * Class names of ห้องสนทนาสด, one per building block of the boards' own stylesheet (`.lv-*` in MC-Live*.dc.html), in
 * design tokens. Everything else comes from ลานสนทนา (components/board/styles.ts).
 */
export const liveChip =
  'inline-flex min-h-7 items-center gap-[6px] whitespace-nowrap rounded-full bg-alert-soft px-[10px] text-[13px] font-bold text-alert';
export const grid = 'grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-x-[10px] gap-y-[18px]';
export const bar =
  'flex flex-wrap items-center gap-[10px] rounded-[18px] border border-line bg-surface px-[18px] py-[14px] shadow-[0_8px_24px_rgba(17,15,13,.08)]';
/** A row of the host's lists: a raised hand, a speaker, a report. */
export const queueRow =
  'flex flex-wrap items-center gap-[10px] rounded-[12px] border border-line px-3 py-[10px] text-[14px]';
/** Main column + the host's 420px column. */
export const hostGrid =
  'grid items-start gap-5 md:gap-7 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_420px]';
