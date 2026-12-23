import Link from 'next/link';
import { knowledge } from '@/i18n/th-knowledge';
import { isSampleCorpus } from '@/lib/corpus';

/** MC-Read-External-Down: the corpus cannot be reached right now. Retry reloads the same URL. */
export function CorpusUnavailable({ retry, body }: { retry: string; body?: string }) {
  const t = knowledge.down;
  return (
    <section
      role="status"
      data-testid="corpus-unavailable"
      className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-4 px-5 py-8 text-center md:py-16"
    >
      <h1 className="text-[24px] font-semibold leading-[1.35]">{t.title}</h1>
      <p className="text-[16px] text-ink-muted">{body ?? t.body}</p>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:justify-center">
        <a
          href={retry}
          className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-kasaya-deep px-6 font-semibold text-surface no-underline hover:text-surface"
        >
          {t.retry}
        </a>
        <Link
          href="/knowledge"
          className="inline-flex min-h-[48px] items-center justify-center rounded-full border-[1.5px] border-line bg-surface px-6 font-semibold text-ink no-underline hover:text-ink"
        >
          {t.home}
        </Link>
      </div>
    </section>
  );
}

/** Banner on every page fed by the fake connector, so sample data is never mistaken for scripture. */
export function SampleBanner() {
  if (!isSampleCorpus()) return null;
  return (
    <p
      data-testid="sample-banner"
      className="rounded-md border border-dashed border-kasaya-deep/50 bg-sand px-4 py-3 text-[14px] text-ink"
    >
      <b>{knowledge.sample}</b> · {knowledge.sampleNote}
    </p>
  );
}
