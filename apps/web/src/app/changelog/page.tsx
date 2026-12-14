import type { Metadata } from 'next';
import { InfoPage } from '@/components/site/info-page';
import { PLACEHOLDER, site } from '@/i18n/th-site';
import { LINE_OA_URL } from '@/lib/env';

const c = site.changelog;
export const metadata: Metadata = { title: c.title };

/** /changelog (boards ChangelogDesktop · OnlineChangelog). Real entries start when the site opens. */
export default function Changelog() {
  return (
    <InfoPage plain title={c.title} sub={c.sub}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,800px)_360px] lg:gap-10">
        <ol className="flex flex-col gap-4">
          {[0, 1].map((i) => (
            <li
              key={i}
              className="flex flex-col gap-1 rounded-lg border border-line bg-surface p-5"
            >
              <span className="text-[13px] text-ink-muted">{PLACEHOLDER.date}</span>
              <h2 className="font-sans text-[18px] font-bold">{c.entryTitle}</h2>
              <p className="text-[15px] text-ink-muted">{c.entryBody}</p>
            </li>
          ))}
        </ol>
        <div className="lg:pt-0">
          <a
            href={LINE_OA_URL}
            className="block rounded-[14px] border border-border bg-surface px-5 py-3 text-[14px] font-semibold text-ink no-underline hover:text-ink"
          >
            {c.follow}
          </a>
        </div>
      </div>
    </InfoPage>
  );
}
