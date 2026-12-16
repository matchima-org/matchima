'use client';
import Link from 'next/link';
import { IconXCircle } from '@/components/ui/icons';

/** Error state (board OnlineStateError). No error details are shown to users. */
export function ErrorState({
  title,
  body,
  retry,
  onRetry,
  back,
}: {
  title: string;
  body: string;
  retry: string;
  onRetry: () => void;
  back: { href: string; label: string };
}) {
  return (
    <main id="main" className="wrap">
      <section
        role="alert"
        className="mx-auto my-12 flex w-full max-w-[560px] flex-col items-center gap-3 text-center lg:my-20"
      >
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-subtle text-alert">
          <IconXCircle size={34} />
        </span>
        <h1 className="font-sans text-[22px] font-semibold md:text-[26px]">{title}</h1>
        <p className="text-ink-muted">{body}</p>
        <div className="mt-2 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <button
            onClick={onRetry}
            className="inline-flex min-h-touch items-center justify-center rounded-full bg-kasaya-deep px-6 font-semibold text-surface"
          >
            {retry}
          </button>
          <Link
            href={back.href}
            className="inline-flex min-h-touch items-center justify-center rounded-full border border-border bg-surface px-6 font-semibold text-ink no-underline"
          >
            {back.label}
          </Link>
        </div>
      </section>
    </main>
  );
}
