import Link from 'next/link';
import { site } from '@/i18n/th-site';
import { IconSearch, IconXCircle } from '@/components/ui/icons';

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
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-subtle text-kasaya-deep">
        <IconXCircle size={34} />
      </span>
      <h1 className="font-sans text-[22px] font-semibold md:text-[26px]">{s.title}</h1>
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

/** Reference not found (OnlineStateNotFound): centred, search icon, search first, how references work second. */
export function RefNotFoundState() {
  const s = site.states.refNotFound;
  return (
    <section
      role="status"
      className="mx-auto my-12 flex w-full max-w-[560px] flex-col items-center gap-3 text-center lg:my-20"
    >
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sand text-kasaya-deep">
        <IconSearch size={30} />
      </span>
      <h1 className="font-sans text-[22px] font-semibold md:text-[26px]">{s.title}</h1>
      <p className="text-ink-muted">{s.body}</p>
      <div className="mt-2 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <Link
          href="/search"
          className="inline-flex min-h-touch items-center justify-center rounded-full bg-kasaya-deep px-6 font-semibold text-surface no-underline hover:text-surface"
        >
          {s.cta}
        </Link>
        <Link href="/methodology" className={pillLink + ' justify-center'}>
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

/** Loading (OnlineStateLoading): label and a text-shaped skeleton in the page column. */
export function LoadingState({ label = site.states.loading }: { label?: string }) {
  return (
    <section
      aria-busy="true"
      aria-live="polite"
      className="mx-auto my-10 flex w-full max-w-[860px] flex-col gap-4"
    >
      <b className="text-[15px] text-ink-muted">{label}</b>
      <span className="h-8 w-2/3 animate-pulse rounded-md bg-surface-subtle" />
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={`h-[18px] animate-pulse rounded-full bg-surface-subtle ${i % 3 === 2 ? 'w-4/5' : 'w-full'}`}
        />
      ))}
    </section>
  );
}
