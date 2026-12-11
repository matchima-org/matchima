import type { Metadata } from 'next';
import Link from 'next/link';
import { Shell } from '@/components/site/shell';
import { knowledge as t } from '@/i18n/th-knowledge';

export const metadata: Metadata = { title: t.dict.title };

/** /knowledge/dict (HoTraiDict · Pad · M) in its only designed state: waiting for dictionary rights. */
export default function Dict() {
  return (
    <Shell next="/knowledge/dict">
      <div className="mx-auto flex max-w-[760px] flex-col gap-5 px-5 py-12 md:px-10">
        <nav aria-label="ตำแหน่ง" className="text-[14px] text-ink-muted">
          <Link href="/knowledge">{t.title}</Link> › {t.dict.title}
        </nav>
        <h1 className="text-[32px] leading-[1.35]">{t.dict.title}</h1>
        <section
          role="status"
          className="flex flex-col gap-3 rounded-lg border border-dashed border-kasaya-deep bg-surface p-6"
        >
          <b className="text-[18px] text-kasaya-deep">{t.dict.state}</b>
          <p>{t.dict.body}</p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/knowledge/tipitaka"
              className="inline-flex min-h-touch items-center rounded-full bg-kasaya-deep px-5 font-semibold text-surface no-underline hover:text-surface"
            >
              {t.open}
            </Link>
            <Link
              href="/search"
              className="inline-flex min-h-touch items-center rounded-full border border-border px-5 font-semibold text-ink no-underline hover:text-ink"
            >
              {t.tools.search![0]}
            </Link>
          </div>
        </section>
      </div>
    </Shell>
  );
}
