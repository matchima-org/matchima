import Link from 'next/link';
import { Shell } from '@/components/site/shell';
import { learn } from '@/i18n/th-learn';

export const pillPrimary =
  'inline-flex min-h-touch items-center rounded-full bg-kasaya-deep px-6 font-semibold text-surface no-underline hover:text-surface';
export const pillGhost =
  'inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-6 font-semibold text-ink no-underline hover:text-ink';
export const card =
  'flex flex-col gap-2 rounded-lg border border-line bg-surface p-5 text-ink no-underline hover:border-kasaya-deep hover:text-ink';

/** Frame for ปริยัติ / ปฏิบัติ / ปฏิเวธ pages: breadcrumb, eyebrow, title, lead, then sections. */
export function LearnPage({
  here,
  crumbs,
  eyebrow,
  title,
  lead,
  blank = true,
  children,
}: {
  here: string;
  crumbs: [string, string?][];
  eyebrow?: string;
  title: string;
  lead?: string;
  blank?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Shell next={here}>
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-8 px-5 py-10 md:px-10 lg:py-14">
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
          <h1 className="text-[32px] leading-[1.3] md:text-[40px]">{title}</h1>
          {lead && <p className="max-w-[720px] text-[17px] leading-[1.7] text-ink-muted">{lead}</p>}
          {blank && (
            <p
              data-testid="blank-note"
              className="rounded-md border border-dashed border-kasaya-deep/50 bg-sand px-4 py-3 text-[14px]"
            >
              {learn.blankNote}
            </p>
          )}
        </header>
        {children}
      </div>
    </Shell>
  );
}

export function Section({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div>
        <h2 id={id} className="text-[24px]">
          {title}
        </h2>
        {lead && <p className="text-ink-muted">{lead}</p>}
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

export function BlankSteps({ n }: { n: number }) {
  return (
    <ol className="flex flex-col gap-3">
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="flex gap-4 rounded-lg border border-line bg-surface p-4">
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
