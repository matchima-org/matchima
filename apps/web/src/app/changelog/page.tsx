import type { Metadata } from 'next';
import { InfoPage } from '@/components/site/info-page';
import { PLACEHOLDER, site } from '@/i18n/th-site';
import { LINE_OA_URL } from '@/lib/env';

const c = site.changelog;
export const metadata: Metadata = { title: c.title };

/** /changelog (boards ChangelogDesktop · OnlineChangelog). Real entries start when the site opens. */
export default function Changelog() {
  return (
    <InfoPage
      plain
      title={c.title}
      sub={c.sub}
      aside={
        <a
          href={LINE_OA_URL}
          className="block max-md:hidden rounded-[12px] bg-surface-subtle px-[14px] py-3 text-[14px] text-ink-muted no-underline hover:text-ink-muted"
        >
          {c.follow}
        </a>
      }
    >
      <ol className="flex flex-col gap-3 md:gap-6">
        {[0, 1].map((i) => (
          <li
            key={i}
            className="flex flex-col gap-[6px] rounded-[16px] border border-line bg-surface px-4 py-[14px] md:gap-4 md:rounded-[20px] md:p-5"
          >
            <span className="text-[13px] text-ink-muted md:text-[14px]">{PLACEHOLDER.date}</span>
            <h2 className="font-sans text-[16px] font-bold leading-[1.4] md:font-serif md:text-[19px]">
              {c.entryTitle}
            </h2>
            <p className="text-[14px] text-ink-muted md:text-[15px]">{c.entryBody}</p>
          </li>
        ))}
      </ol>
      <p className="rounded-[14px] bg-surface-subtle px-[14px] py-3 text-[14px] text-ink-muted md:hidden">
        {c.note}
      </p>
    </InfoPage>
  );
}
