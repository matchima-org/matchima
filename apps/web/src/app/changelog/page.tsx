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
      <ol className="flex flex-col gap-3">
        {[0, 1].map((i) => (
          <li key={i} className="rounded-[12px] border border-line bg-surface p-4">
            <span className="text-[13px] text-ink-muted">{PLACEHOLDER.date}</span>
            <h2 className="font-sans text-[17px] font-semibold">{c.entryTitle}</h2>
            <p className="text-[14px] text-ink-muted">{c.entryBody}</p>
          </li>
        ))}
      </ol>
      <a href={LINE_OA_URL} className="font-semibold">
        {c.follow}
      </a>
    </InfoPage>
  );
}
