'use client';
import Link from 'next/link';
import { site } from '@/i18n/th-site';

/** Error state (board OnlineStateError). No error details are shown to users. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const s = site.states.error;
  return (
    <main id="main" className="px-4">
      <section
        role="alert"
        className="mx-auto my-10 flex w-full max-w-[720px] flex-col items-start gap-2 rounded-lg border border-line bg-surface p-5"
      >
        <h1 className="font-sans text-[20px] font-semibold">{s.title}</h1>
        <p className="text-ink-muted">{s.body}</p>
        <div className="mt-2 flex flex-wrap gap-3">
          <button
            onClick={reset}
            className="inline-flex min-h-touch items-center rounded-full bg-kasaya-deep px-5 font-semibold text-surface"
          >
            {s.cta}
          </button>
          <Link
            href="/"
            className="inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-5 font-semibold text-ink no-underline"
          >
            {site.states.notFound.cta}
          </Link>
        </div>
      </section>
    </main>
  );
}
