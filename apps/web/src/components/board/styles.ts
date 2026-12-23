/**
 * Class names of ลานสนทนา, one per building block of the boards' own stylesheet (`.bd-*` in MC-Board*.dc.html), in
 * design tokens. Below 768px = the phone boards, 768–1023px = the Pad boards.
 */
export const page = 'wrap flex flex-col gap-5 pb-10 pt-6 md:gap-7 md:pb-[72px] md:pt-10';
/** Main column + 300px side column from 1024px. */
export const grid2 = 'grid items-start gap-5 md:gap-7 lg:grid-cols-[minmax(0,1fr)_300px]';
export const col = 'flex min-w-0 flex-col gap-[14px]';

export const card =
  'flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-4 md:px-[22px] md:py-5';
export const side =
  'flex flex-col gap-[10px] rounded-lg border border-line bg-surface px-5 py-[18px]';
export const sideTitle = 'font-sans text-[14px] font-bold leading-[1.65] md:text-[15px]';

export const row = 'flex flex-wrap items-center gap-[10px]';
export const meta = 'text-[14px] text-ink-muted';

const chipBase =
  'inline-flex min-h-7 items-center whitespace-nowrap rounded-full border px-[10px] text-[13px] font-bold no-underline';
export const chip = `${chipBase} border-line bg-surface-subtle text-ink-muted`;
export const chipLink = `${chip} hover:border-kasaya-deep hover:text-ink-muted`;
export const chipOn = `${chipBase} border-transparent bg-kasaya-deep text-surface hover:text-surface`;
export const chipWarn = `${chipBase} border-transparent bg-sand text-kasaya-deep`;

const pill =
  'inline-flex items-center justify-center rounded-full border font-bold no-underline disabled:opacity-60 aria-disabled:opacity-60';
const filled = 'border-transparent bg-kasaya-deep text-surface hover:text-surface';
const outline = 'border-line bg-transparent text-ink hover:border-kasaya-deep hover:text-ink';
/** The boards draw 36px buttons inside cards; the tap area reaches 44px. */
const small =
  "relative min-h-9 px-[14px] text-[14px] after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']";
const normal = 'min-h-touch px-5 text-[15px]';
export const btn = `${pill} ${filled} ${normal}`;
export const btnGhost = `${pill} ${outline} ${normal}`;
export const btnSm = `${pill} ${filled} ${small}`;
export const btnGhostSm = `${pill} ${outline} ${small}`;
/** Plain muted words that act (ลบกระทู้, ยกเลิก). */
export const quiet =
  'inline-flex min-h-touch items-center text-[14px] text-ink-muted no-underline hover:text-ink hover:underline';
export const textLink = 'text-[14px] no-underline hover:underline md:text-[15px]';

export const field = 'flex flex-col gap-[6px]';
export const fieldLabel = 'text-[14px] font-bold text-ink';
export const input =
  'min-h-[46px] w-full rounded-[12px] border border-line bg-surface px-[14px] text-[16px] text-ink placeholder:text-ink-muted placeholder:opacity-100 focus:border-kasaya-deep focus:outline focus:outline-2 focus:outline-kasaya-deep md:text-[15px]';

/** An @ tag in running text and on cards. */
export const suttaTag =
  'inline rounded-sm border border-sand bg-ground px-[7px] py-px font-bold text-kasaya-deep no-underline [box-decoration-break:clone] [-webkit-box-decoration-break:clone] hover:border-kasaya hover:text-kasaya-deep';
export const note =
  'flex flex-col gap-[6px] rounded-lg border-l-4 border-kasaya bg-ground px-5 py-4 text-[14px] md:text-[15px]';
export const file =
  'flex flex-wrap items-center gap-3 rounded-[12px] border border-line px-3 py-[10px] text-[14px]';
