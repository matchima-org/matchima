'use client';
import Link from 'next/link';
import { IconXCircle } from '@/components/ui/icons';
import { site } from '@/i18n/th-site';

/** Error state (board OnlineStateError). No error details are shown to users. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const s = site.states.error;
  return (
    <main id="main" className="wrap">
      <section
        role="alert"
        className="mx-auto my-12 flex w-full max-w-[560px] flex-col items-center gap-3 text-center lg:my-20"
      >
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-subtle text-alert">
          <IconXCircle size={34} />
        </span>
        <h1 className="font-sans text-[22px] font-semibold md:text-[26px]">{s.title}</h1>
        <p className="text-ink-muted">{s.body}</p>
        <div className="mt-2 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <button
            onClick={reset}
            className="inline-flex min-h-touch items-center justify-center rounded-full bg-kasaya-deep px-6 font-semibold text-surface"
          >
            {s.cta}
          </button>
          <Link
            href="/"
            className="inline-flex min-h-touch items-center justify-center rounded-full border border-border bg-surface px-6 font-semibold text-ink no-underline"
          >
            {site.states.notFound.cta}
          </Link>
        </div>
      </section>
    </main>
  );
}
