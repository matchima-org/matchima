import Link from 'next/link';
import { Hero, heroBody } from '@/components/site/hero';
import { Shell } from '@/components/site/shell';
import { learn } from '@/i18n/th-learn';
import { cn } from '@/lib/cn';
import { isVisible } from '@/lib/visibility';

export { NoteBar } from './note-bar';

export const pillPrimary =
  'inline-flex min-h-touch items-center rounded-full bg-kasaya-deep px-6 font-semibold text-surface no-underline hover:text-surface';
export const pillGhost =
  'inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-6 font-semibold text-ink no-underline hover:text-ink';
/** 54px buttons (PatipattiStart, PatipattiWay boards: 15px / 700). */
export const pillPrimaryLg =
  'inline-flex min-h-[54px] items-center rounded-full bg-kasaya-deep px-6 text-[15px] font-bold text-surface no-underline hover:text-surface';
export const pillGhostLg =
  'inline-flex min-h-[54px] items-center rounded-full border border-border bg-surface px-6 text-[15px] font-bold text-ink no-underline hover:text-ink';
export const card =
  'flex flex-col gap-[10px] rounded-[20px] border border-line bg-surface p-5 text-ink no-underline hover:border-kasaya-deep hover:text-ink md:p-[24px_28px]';
/** The same card on the phone boards that keep the desktop padding (PariyattiTrackM, PativedhaHomeM, HoTraiAtthaM). */
export const cardWide = cn(card, 'p-[24px_28px]');
/** List row (boards: 94px high, title 15px / 14px phone, second line 14px / 13px, 10px between rows). */
export const listRow =
  'flex min-h-[94px] items-center gap-4 rounded-[14px] border border-line bg-surface px-5 py-[14px] text-ink no-underline';
export const rowTitle = 'text-[14px] md:text-[15px]';
export const rowSub = 'text-[13px] text-ink-muted md:text-[14px]';
/** Card title (boards: t-h3 span, sans 700, 18px phone / 19px). */
export const cardTitle = 'font-sans text-[18px] font-bold leading-[1.45] md:text-[19px]';
/** Small grey line under a card title (boards: t-sm, 14px phone / 15px). */
export const cardSub = 'text-[14px] text-ink-muted md:text-[15px]';

/**
 * Frame for ปริยัติ / ปฏิบัติ / ปฏิเวธ pages. Section pages open with the maroon hero (PariyattiHome,
 * PariyattiTrack, PariyattiLevel, PatipattiHome, PatipattiStart, PatipattiWay, PativedhaHome);
 * `plain` keeps the light heading the lesson, safety and course boards use.
 */
export function LearnPage({
  here,
  crumbs,
  eyebrow,
  title,
  lead,
  blank = false,
  plain = false,
  loose = false,
  chip,
  big = false,
  flow = false,
  footer,
  upLink,
  meta,
  actions,
  chips,
  aside,
  asideLabel,
  bar,
  children,
}: {
  here: string;
  crumbs: [string, string?][];
  eyebrow?: string;
  title: React.ReactNode;
  lead?: string;
  /** Dashed "blank page" note. Only the lesson board has one (at the bottom); hero pages do not. */
  blank?: boolean;
  plain?: boolean;
  /** Plain layout: 72px between blocks (lesson and course boards) instead of 56px. */
  loose?: boolean;
  /** Plain layout: cream chip in place of the eyebrow (PatipattiCourse). */
  chip?: string;
  /** Plain layout: 38px title (PatipattiCourse). */
  big?: boolean;
  /** Plain layout with `aside`: heading and children share the left column, the aside sticks at the right
   *  (PatipattiCourse). Below lg the aside comes last (PatipattiCourseM). */
  flow?: boolean;
  /** Rendered after the grid, full width (flow layout). */
  footer?: React.ReactNode;
  /** Plain layout: one "‹ level · subject" link instead of the crumb trail (PariyattiLesson). */
  upLink?: { href: string; label: string };
  /** Plain layout: short line at the right of a 24px title (PariyattiLesson "นักธรรมตรี · อ่านได้ทุกคน"). */
  meta?: string;
  actions?: React.ReactNode;
  chips?: { label: string; dashed?: boolean }[];
  aside?: React.ReactNode;
  asideLabel?: string;
  /** Phone title bar (MO-10-39): a back target when the crumbs have none (PativedhaHomeM), or false where the
   *  phone board keeps the logo header (PatipattiCourseM). */
  bar?: { href: string; title: string } | false;
  children: React.ReactNode;
}) {
  // Deep pages get a back + title bar on small screens (MO-10-39: the phone header itself below 768px, a row under
  // the logo to 1023px), back to the nearest linked crumb.
  const up = crumbs.length > 1 ? [...crumbs].reverse().find(([, href]) => href)?.[1] : undefined;
  const label = typeof title === 'string' ? title : (crumbs[crumbs.length - 1]?.[0] ?? '');
  // A page with its own "‹ up" link (PariyattiLesson) skips the shell back row: the board has only one back link.
  const back =
    bar === false ? undefined : (bar ?? (up && !upLink ? { href: up, title: label } : undefined));
  const note = blank && (
    <p
      data-testid="blank-note"
      className="rounded-md border border-dashed border-ink-muted/60 px-4 py-3 text-[14px] text-ink-muted"
    >
      {learn.blankNote}
    </p>
  );
  if (!plain)
    return (
      <Shell next={here} back={back}>
        <Hero
          crumbs={crumbs}
          eyebrow={eyebrow}
          title={label}
          lead={lead}
          actions={actions}
          chips={chips}
          aside={aside}
          asideLabel={asideLabel}
        />
        <div className={heroBody}>
          {children}
          {note}
        </div>
      </Shell>
    );
  const heading = (
    <h1
      className={cn(
        'min-w-0',
        big
          ? 'text-[26px] leading-[1.35] md:text-[38px] md:leading-[1.15]'
          : meta
            ? 'text-[21px] md:text-[24px]'
            : 'text-[26px] md:text-[30px]',
      )}
    >
      {title}
    </h1>
  );
  const upRow = upLink && (
    <Link
      href={upLink.href}
      className={cn(
        'inline-flex items-center self-start text-[14px] no-underline md:text-[15px]',
        meta ? 'min-h-8' : 'min-h-touch font-bold',
      )}
    >
      ‹ {upLink.label}
    </Link>
  );
  const header = meta ? (
    // PariyattiLesson: "‹ level · subject" over a 24px title (21px phone), one short line centred at the right.
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col">
        {upRow}
        {heading}
      </div>
      <span className="text-[14px] text-ink-muted md:text-[15px]">{meta}</span>
    </header>
  ) : (
    <header className={cn('flex flex-col', upLink ? 'gap-5' : 'gap-4')}>
      {upRow || (
        <nav
          aria-label="ตำแหน่ง"
          className="flex flex-wrap items-center gap-2 text-[14px] text-ink-muted md:text-[15px]"
        >
          {crumbs.map(([c, href], i) => (
            <span key={c} className="inline-flex items-center gap-2">
              {i > 0 && (
                <span aria-hidden="true" className="text-[18px] leading-none">
                  ›
                </span>
              )}
              {href ? (
                <Link
                  href={href}
                  className="inline-flex min-h-8 items-center text-ink-muted no-underline hover:text-ink"
                >
                  {c}
                </Link>
              ) : (
                <span className={cn(i === crumbs.length - 1 && 'text-ink')}>{c}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      {chip && (
        <span className={cn(tagCream, 'self-start bg-kasaya/[.18]')} data-testid="header-chip">
          {chip}
        </span>
      )}
      {eyebrow && !chip && (
        <span className="text-[14px] font-bold text-kasaya-deep md:text-[15px]">{eyebrow}</span>
      )}
      {heading}
      {lead && (
        <p
          className={cn(
            'max-w-[720px] leading-[1.7] text-ink-muted md:text-[19px]',
            big ? 'text-[16px]' : 'text-[17px]',
          )}
        >
          {lead}
        </p>
      )}
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  );
  return (
    <Shell next={here} back={back}>
      <div
        className={cn(
          'wrap flex flex-col pb-10 pt-6 md:pb-[72px] md:pt-10',
          loose ? 'gap-8 md:gap-[72px]' : 'gap-8 md:gap-14',
        )}
      >
        {aside && flow ? (
          <>
            {/* Reading order header → body → aside (PatipattiCourseM); from lg the aside moves to the right column
                beside both. */}
            <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-5">
              <div className="flex min-w-0 flex-col gap-5 lg:col-start-1">{header}</div>
              <div className="flex min-w-0 flex-col gap-5 lg:col-start-1 lg:row-start-2">
                {children}
              </div>
              <aside
                aria-label={asideLabel}
                className="lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1"
              >
                {aside}
              </aside>
            </div>
            {footer}
          </>
        ) : aside ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
            {header}
            <aside aria-label={asideLabel}>{aside}</aside>
          </div>
        ) : (
          header
        )}
        {!(aside && flow) && children}
        {note}
      </div>
    </Shell>
  );
}

/** Numbered how-to list inside a hero card (PariyattiHome "เรียนหนึ่งบททำอย่างไร"). */
export function HeroSteps({ title, steps }: { title: string; steps: [string, string][] }) {
  return (
    <>
      <b className="text-[14px] text-kasaya-deep md:text-[15px] md:text-surface">{title}</b>
      <ol className="flex flex-col gap-3">
        {steps.map(([head, body], i) => (
          <li key={head} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-surface text-[15px] font-bold text-kasaya-deep md:bg-surface/20 md:text-surface"
            >
              {'๑๒๓๔๕๖๗๘๙'[i]}
            </span>
            <span className="flex flex-col">
              <b className="text-[14px] md:text-[15px]">{head}</b>
              <span className="text-[13px] text-ink-muted md:text-[14px] md:text-surface/[.82]">
                {body}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

export function Section({
  id,
  title,
  lead,
  more,
  small,
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  /** Heading at 19px (18px phone): PatipattiCourse. */
  small?: boolean;
  /** Link at the right of the heading (boards: "อ่านฉบับเต็ม ›"). `stack` puts it under the lead on phones. */
  more?: { href: string; label: string; stack?: boolean };
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={cn('flex flex-col', small ? 'gap-1' : 'gap-[18px]')}>
      <div
        className={cn(
          'flex items-baseline justify-between gap-x-4 gap-y-1',
          more?.stack && 'max-md:flex-col max-md:items-start',
        )}
      >
        <div className="flex min-w-0 flex-col gap-[6px]">
          <h2
            id={id}
            className={small ? 'text-[18px] md:text-[19px]' : 'text-[21px] md:text-[24px]'}
          >
            {title}
          </h2>
          {lead && <p className="text-[14px] text-ink-muted md:text-[15px]">{lead}</p>}
        </div>
        {more && (
          <Link
            href={more.href}
            className="inline-flex min-h-touch flex-none items-center text-[14px] font-bold underline md:text-[15px]"
          >
            {more.label} ›
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** "ตัวบทที่อ้าง" box: blank until texts are imported; links to หอไตร. With a label the quote has its own bar
 *  (PariyattiLesson), without one it is plain (PatipattiStart, PatipattiWay). */
export function CiteBox({
  link = learn.openReader,
  label,
}: {
  link?: string;
  /** Orange label inside the box (PariyattiLesson "ตัวบทที่มา"). */
  label?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col border border-cream-soft bg-ground py-[22px]',
        label ? 'gap-[14px] rounded-[24px] px-6' : 'gap-[10px] rounded-[16px] px-[26px]',
      )}
    >
      {/* Drawn as the board's small orange label, kept as the section heading (h2) for the outline. */}
      {label && (
        <h2 className="font-sans text-[13px] font-bold leading-[1.5] text-kasaya-deep">{label}</h2>
      )}
      <span
        className={cn(
          'leading-[1.7]',
          label
            ? 'border-l-4 border-brand-cream pl-4 text-[17px] md:text-[19px]'
            : 'text-[16px] md:text-[18px]',
        )}
      >
        {learn.blank}
      </span>
      <span className="text-[13px] text-ink-muted md:text-[14px]">{learn.cite}</span>
      <Link
        href="/knowledge"
        className={cn(
          'self-start underline',
          label ? 'text-[14px] font-bold md:text-[15px]' : 'text-[13px] md:text-[14px]',
        )}
      >
        {link}
      </Link>
    </div>
  );
}

export function BlankSteps({
  n,
  row = false,
  bare = false,
}: {
  n: number;
  row?: boolean;
  /** Plain numbered list without card borders (PatipattiStart, PatipattiWay). */
  bare?: boolean;
}) {
  return (
    <ol
      className={
        row
          ? 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,170px),1fr))] gap-3'
          : bare
            ? 'flex flex-col gap-[18px]'
            : 'flex flex-col gap-3'
      }
    >
      {Array.from({ length: n }, (_, i) => (
        <li
          key={i}
          className={
            row
              ? 'flex flex-col gap-3 rounded-lg border border-line bg-surface p-5'
              : bare
                ? 'flex items-start gap-4'
                : 'flex gap-4 rounded-lg border border-line bg-surface p-4'
          }
        >
          <span
            aria-hidden="true"
            className={cn(
              'flex shrink-0 items-center justify-center rounded-full bg-sand font-bold text-kasaya-deep',
              bare ? 'h-11 w-11 text-[16px]' : 'h-9 w-9 text-[15px]',
            )}
          >
            {'๑๒๓๔๕๖๗๘๙'[i]}
          </span>
          <span className={cn('flex flex-col', bare && 'gap-1 pt-[6px]')}>
            <b className="text-[14px] md:text-[15px]">[หัวข้อขั้นที่ {'๑๒๓๔๕๖๗๘๙'[i]}]</b>
            <span
              className={cn(
                'text-ink-muted',
                bare ? 'text-[14px] md:text-[15px]' : 'text-[13px] md:text-[14px]',
              )}
            >
              {learn.blank}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Pill links (boards: "สายอื่น", "วิธีอื่น", "วิชา"). */
export function PillLinks({
  items,
  current,
}: {
  items: { key: string; href: string; label: string }[];
  current?: string;
}) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((x) => (
        <li key={x.key}>
          <Link
            href={x.href}
            scroll={x.href.startsWith('?') ? false : undefined}
            aria-current={x.key === current ? 'true' : undefined}
            className={
              x.key === current
                ? 'flex min-h-touch items-center rounded-full bg-kasaya-deep px-4 text-[14px] font-semibold text-surface no-underline hover:text-surface md:text-[15px]'
                : 'flex min-h-touch items-center rounded-full border border-border bg-surface px-4 text-[14px] text-ink no-underline hover:border-kasaya-deep hover:text-ink md:text-[15px]'
            }
          >
            {x.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Dashed sign-in band (PariyattiHome, PariyattiLevel). It promises saved progress and exercises, so it renders
 * only when SECTIONS['learn.member'] is on.
 */
export function MemberBand({ text, next }: { text: string; next: string }) {
  if (!isVisible('learn.member')) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-dashed border-kasaya-deep bg-surface px-5 py-4">
      <p>{text}</p>
      <Link href={`/login?next=${encodeURIComponent(next)}`} className={pillPrimary}>
        {learn.pariyatti.login}
      </Link>
    </div>
  );
}

/** Small tag pill on cards (boards: t-tag 13px / 700, 28px tall). */
export const tag =
  'inline-flex min-h-7 items-center self-start rounded-full border border-line bg-surface-subtle px-[10px] text-[13px] font-bold text-ink-muted';
/** Cream tag (boards: oneness-100 fill, e.g. "อ่านได้ทุกคน"). */
export const tagCream =
  'inline-flex min-h-7 items-center rounded-full bg-sand px-[10px] text-[13px] font-bold text-kasaya-deep';
