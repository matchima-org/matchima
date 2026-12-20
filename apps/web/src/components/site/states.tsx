import Link from 'next/link';
import { site } from '@/i18n/th-site';
import { IconXCircle } from '@/components/ui/icons';

/**
 * Page states shared by every learning page (board OnlineStatesDesktop + OnlineState* mobile):
 * same content frame as a normal page, one message and one action.
 */
export function StateBlock({
  title,
  body,
  action,
  headingLevel = 1,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
  headingLevel?: 1 | 2;
}) {
  const H = headingLevel === 1 ? 'h1' : 'h2';
  return (
    <section
      role="status"
      className="mx-auto my-10 flex w-full max-w-[720px] flex-col items-start gap-2 rounded-lg border border-line bg-surface p-5 lg:my-16"
    >
      <H className="font-sans text-[20px] font-semibold">{title}</H>
      <p className="text-ink-muted">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </section>
  );
}

export const pillLink =
  'inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-5 font-semibold text-ink no-underline hover:text-ink';

/** 404 (boards OnlineNotFound · OnlineStatesDesktop): centred, icon, search first, home second. */
export function NotFoundState() {
  const s = site.states.notFound;
  return (
    <section
      role="status"
      className="mx-auto my-12 flex w-full max-w-[560px] flex-col items-center gap-3 text-center lg:my-20"
    >
      <IconXCircle size={34} className="text-kasaya-deep" />
      <h1 className="font-sans text-[24px] font-bold md:text-[26px]">{s.title}</h1>
      <p className="text-ink-muted">{s.body}</p>
      <div className="mt-2 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <Link
          href="/search"
          className="inline-flex min-h-touch items-center justify-center rounded-full bg-kasaya-deep px-6 font-semibold text-surface no-underline hover:text-surface"
        >
          {s.search}
        </Link>
        <Link href="/" className={pillLink + ' justify-center'}>
          {s.cta}
        </Link>
      </div>
    </section>
  );
}

/** Reference not found (OnlineStateNotFound): plain brown icon, short title, two full-width 50px buttons (search, home). */
export function RefNotFoundState() {
  const s = site.states.refNotFound;
  return (
    <section
      role="status"
      className="mx-auto my-12 flex w-full max-w-[560px] flex-col items-center gap-3 text-center lg:my-20"
    >
      <svg
        aria-hidden="true"
        width={44}
        height={44}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        className="text-kasaya-deep"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-4-4M8 11h6" />
      </svg>
      <h1 className="font-sans text-[22px] font-bold">{s.title}</h1>
      <p className="text-[15px] text-ink-muted">{s.body}</p>
      <div className="mt-4 flex w-full flex-col gap-3">
        <Link
          href="/search"
          className="inline-flex min-h-[50px] items-center justify-center rounded-[12px] bg-kasaya-deep px-6 font-bold text-surface no-underline hover:text-surface"
        >
          {s.cta}
        </Link>
        <Link
          href="/"
          className="inline-flex min-h-[50px] items-center justify-center rounded-[12px] border-[1.5px] border-border bg-surface px-6 font-bold text-ink no-underline hover:text-ink"
        >
          {s.how}
        </Link>
      </div>
    </section>
  );
}

export function EmptyState({
  title = site.states.empty.title,
  body = site.states.empty.body,
  cta = { label: site.states.empty.cta, href: '/knowledge/tipitaka' },
}: {
  title?: string;
  body?: string;
  cta?: { label: string; href: string } | null;
}) {
  return (
    <StateBlock
      headingLevel={2}
      title={title}
      body={body}
      action={
        cta && (
          <Link href={cta.href} className={pillLink}>
            {cta.label}
          </Link>
        )
      }
    />
  );
}

/** Loading (OnlineStateLoading): text-shaped skeleton in the page column; the label is for screen readers only. */
export function LoadingState({ label = site.states.loading }: { label?: string }) {
  const bar = 'h-[30px] animate-pulse rounded-[12px] bg-surface-subtle';
  return (
    <section
      aria-busy="true"
      aria-live="polite"
      className="mx-auto my-10 flex w-full max-w-[860px] flex-col gap-4"
    >
      <b className="sr-only">{label}</b>
      <span className="block h-11 w-full animate-pulse rounded-[12px] bg-surface-subtle" />
      <span className="block h-2 w-[210px] max-w-full animate-pulse rounded-full bg-surface-subtle" />
      {['w-full', 'w-full', 'w-[85%]', 'w-full', 'w-[70%]'].map((w, i) => (
        <span key={i} className={`${bar} ${w}`} />
      ))}
    </section>
  );
}
