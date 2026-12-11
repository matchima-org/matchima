import Link from 'next/link';
import { site } from '@/i18n/th-site';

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

export function NotFoundState() {
  const s = site.states.notFound;
  return (
    <StateBlock
      title={s.title}
      body={s.body}
      action={
        <Link href="/" className={pillLink}>
          {s.cta}
        </Link>
      }
    />
  );
}

export function RefNotFoundState() {
  const s = site.states.refNotFound;
  return (
    <StateBlock
      title={s.title}
      body={s.body}
      action={
        <Link href="/search" className={pillLink}>
          {s.cta}
        </Link>
      }
    />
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

export function LoadingState() {
  return (
    <section
      aria-busy="true"
      aria-live="polite"
      className="mx-auto my-10 flex w-full max-w-[1200px] flex-col gap-4 rounded-lg border border-line bg-surface p-5"
    >
      <b className="text-[15px]">{site.states.loading}</b>
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-[18px] animate-pulse rounded-full bg-surface-subtle" />
      ))}
    </section>
  );
}
