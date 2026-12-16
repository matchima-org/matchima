import Link from 'next/link';
import { Hero } from '@/components/site/hero';
import { Shell } from '@/components/site/shell';
import { learn } from '@/i18n/th-learn';
import { isVisible } from '@/lib/visibility';

export const pillPrimary =
  'inline-flex min-h-touch items-center rounded-full bg-kasaya-deep px-6 font-semibold text-surface no-underline hover:text-surface';
export const pillGhost =
  'inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-6 font-semibold text-ink no-underline hover:text-ink';
export const card =
  'flex flex-col gap-2 rounded-lg border border-line bg-surface p-5 text-ink no-underline hover:border-kasaya-deep hover:text-ink';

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
  blank = true,
  plain = false,
  actions,
  chips,
  aside,
  asideLabel,
  children,
}: {
  here: string;
  crumbs: [string, string?][];
  eyebrow?: string;
  title: string;
  lead?: string;
  blank?: boolean;
  plain?: boolean;
  actions?: React.ReactNode;
  chips?: { label: string; dashed?: boolean }[];
  aside?: React.ReactNode;
  asideLabel?: string;
  children: React.ReactNode;
}) {
  // Owner decision (2026-12-15, Q1): the same logo header on every page; deep pages add a back + title row under it
  // on small screens, back to the nearest linked crumb.
  const up = crumbs.length > 1 ? [...crumbs].reverse().find(([, href]) => href)?.[1] : undefined;
  const back = up ? { href: up, title } : undefined;
  const note = blank && (
    <p
      data-testid="blank-note"
      className="rounded-md border border-dashed border-kasaya-deep/50 bg-sand px-4 py-3 text-[14px]"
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
          title={title}
          lead={lead}
          actions={actions}
          chips={chips}
          aside={aside}
          asideLabel={asideLabel}
        />
        <div className="wrap flex flex-col gap-12 py-10 lg:gap-[88px] lg:py-14">
          {note}
          {children}
        </div>
      </Shell>
    );
  return (
    <Shell next={here} back={back}>
      <div className="wrap flex flex-col gap-8 py-10 lg:py-14">
        <header className="flex flex-col gap-3">
          <nav aria-label="ตำแหน่ง" className="text-[14px] text-ink-muted">
            {crumbs.map(([label, href], i) => (
              <span key={label}>
                {i > 0 && ' › '}
                {href ? <Link href={href}>{label}</Link> : label}
              </span>
            ))}
          </nav>
          {eyebrow && <span className="text-[14px] font-semibold text-kasaya-deep">{eyebrow}</span>}
          <h1 className="text-[26px] leading-[1.35] md:text-[30px]">{title}</h1>
          {lead && <p className="max-w-[720px] text-[17px] leading-[1.7] text-ink-muted">{lead}</p>}
          {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
          {note}
        </header>
        {children}
      </div>
    </Shell>
  );
}

/** Numbered how-to list inside a hero card (PariyattiHome "เรียนหนึ่งบททำอย่างไร"). */
export function HeroSteps({ title, steps }: { title: string; steps: [string, string][] }) {
  return (
    <>
      <b className="text-[15px]">{title}</b>
      <ol className="flex flex-col gap-3">
        {steps.map(([head, body], i) => (
          <li key={head} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-surface text-[14px] font-bold text-kasaya-deep lg:bg-surface/20 lg:text-surface"
            >
              {'๑๒๓๔๕๖๗๘๙'[i]}
            </span>
            <span className="flex flex-col">
              <b className="text-[15px]">{head}</b>
              <span className="text-[14px] opacity-80">{body}</span>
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
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  /** Link at the right of the heading (boards: "อ่านฉบับเต็ม ›"). */
  more?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="flex flex-col gap-2">
          <h2 id={id} className="text-[20px] md:text-[24px]">
            {title}
          </h2>
          {lead && <p className="text-ink-muted">{lead}</p>}
        </div>
        {more && (
          <Link href={more.href} className="text-[14px] font-semibold">
            {more.label} ›
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** "ตัวบทที่อ้าง" box: blank until texts are imported; links to หอไตร. */
export function CiteBox() {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-5">
      <span className="font-reading text-reader">{learn.blank}</span>
      <span className="text-[14px] text-ink-muted">{learn.cite}</span>
      <Link href="/knowledge" className="self-start text-[14px] font-semibold underline">
        {learn.openReader}
      </Link>
    </div>
  );
}

export function BlankSteps({ n, row = false }: { n: number; row?: boolean }) {
  return (
    <ol className={row ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-5' : 'flex flex-col gap-3'}>
      {Array.from({ length: n }, (_, i) => (
        <li
          key={i}
          className={
            row
              ? 'flex flex-col gap-3 rounded-lg border border-line bg-surface p-4'
              : 'flex gap-4 rounded-lg border border-line bg-surface p-4'
          }
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sand font-semibold text-kasaya-deep"
          >
            {'๑๒๓๔๕๖๗๘๙'[i]}
          </span>
          <span className="flex flex-col">
            <b>[หัวข้อขั้นที่ {'๑๒๓๔๕๖๗๘๙'[i]}]</b>
            <span className="text-ink-muted">{learn.blank}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Accent-bar note (boards: "ข้อสอบเก่า" on PariyattiTrack and PariyattiLevel). */
export function NoteBar({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-[14px] border-l-4 border-kasaya-deep bg-surface px-5 py-4 text-[15px]">
      {title && <b>{title}</b>}
      <p>{children}</p>
    </div>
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
                ? 'flex min-h-touch items-center rounded-full bg-kasaya-deep px-5 font-semibold text-surface no-underline hover:text-surface'
                : 'flex min-h-touch items-center rounded-full border border-border bg-surface px-5 text-ink no-underline hover:border-kasaya-deep hover:text-ink'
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

/** Small tag pill on cards. */
export const tag =
  'self-start rounded-full border border-line bg-surface-subtle px-[10px] py-[2px] text-[13px] font-semibold text-ink-muted';
