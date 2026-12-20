'use client';
import Link from 'next/link';
import { IconWifiOff } from '@/components/ui/icons';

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
        className="mx-auto my-12 flex w-full max-w-[560px] flex-col items-center gap-3 text-center max-md:my-0 max-md:min-h-[calc(100dvh-56px-65px-48px)] max-md:py-8 lg:my-20"
      >
        <IconWifiOff size={34} className="text-alert" />
        <h1 className="font-sans text-[24px] font-bold md:text-[26px]">{title}</h1>
        <p className="text-ink-muted">{body}</p>
        <div className="mt-2 flex w-full flex-col gap-3 max-md:mt-auto sm:w-auto sm:flex-row">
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
