import type { Metadata } from 'next';
import Link from 'next/link';
import { Shell } from '@/components/site/shell';
import { PLACEHOLDER, site } from '@/i18n/th-site';

const c = site.contact;
export const metadata: Metadata = { title: c.title };

/**
 * /contact (boards ContactDesktop · OnlineContact). The board's form is not shown: there is no contact
 * address or mail service yet ([อีเมลติดต่อ] is a placeholder), and unfinished parts are hidden (DECISIONS MO-1-3).
 * Title and subtitle sit in the maroon band; the email card and the hint are its right column from 1024px.
 * A phone is light, with the title in the bar at the top (OnlineContact).
 */
export default function Contact() {
  return (
    <Shell back={{ href: '/', title: site.contact.title }}>
      <section className="md:bg-maroon-deep md:bg-[radial-gradient(38%_140%_at_62%_0%,rgba(255,255,255,.07),rgba(255,255,255,0))]">
        <div className="wrap grid grid-cols-1 gap-4 py-5 md:gap-6 md:py-10 lg:grid-cols-[minmax(0,760px)_360px] lg:justify-between lg:gap-x-12 lg:py-[41px]">
          <div className="flex flex-col gap-[10px] md:text-surface">
            <h1 className="max-w-[600px] font-serif text-[38px] font-bold leading-[1.35] text-surface max-md:sr-only">
              {c.title}
            </h1>
            <p className="max-w-[684px] text-[16px] leading-[1.7] text-ink-muted md:text-[19px] md:text-surface/[.82]">
              {c.sub}
            </p>
          </div>
          <aside className="flex flex-col gap-3 lg:pt-[13px]">
            <dl className="flex flex-col gap-[6px] rounded-[16px] border border-line bg-surface px-[18px] py-4 text-ink md:bg-ground">
              <dt className="text-[15px] font-bold">{c.email}</dt>
              <dd className="text-[15px]">{PLACEHOLDER.email}</dd>
            </dl>
            <p className="rounded-[12px] bg-surface-subtle px-[14px] py-3 text-[14px] text-ink-muted">
              {c.report}
            </p>
            <Link
              href="/giving/report"
              className="inline-flex min-h-touch items-center text-[15px] font-semibold text-kasaya-deep underline hover:text-kasaya-deep md:text-cream-soft md:hover:text-surface"
            >
              {c.giving}
            </Link>
          </aside>
        </div>
      </section>
    </Shell>
  );
}
