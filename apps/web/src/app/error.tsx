'use client';
import { ErrorState } from '@/components/site/error-state';
import { site } from '@/i18n/th-site';

/** Error state (board OnlineStateError). No error details are shown to users. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const s = site.states.error;
  return (
    <ErrorState
      title={s.title}
      body={s.body}
      retry={s.cta}
      onRetry={reset}
      back={{ href: '/', label: site.states.notFound.cta }}
    />
  );
}
