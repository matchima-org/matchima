import type { Metadata } from 'next';
import Link from 'next/link';
import { Shell } from '@/components/site/shell';
import { IconChevronRight } from '@/components/ui/icons';
import { PLACEHOLDER, site } from '@/i18n/th-site';

const a = site.about;
export const metadata: Metadata = { title: a.title };

/** /about (boards OnlineAboutDesktop · OnlineAbout). Giving transparency lives at /giving/transparency. */
export default function About() {
  return (
    <Shell>
      <section className="bg-maroon-deep text-surface">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-5 py-10 md:px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-20 lg:py-14">
          <div className="flex flex-col gap-5">
            <h1 className="text-[34px] leading-[1.3] text-surface md:text-[40px]">{a.title}</h1>
            <p className="text-[18px] text-cream-soft">{a.sub}</p>
            {a.paras.map((p) => (
              <p key={p} className="text-[17px] leading-[1.9] text-cream-soft">
                {p}
              </p>
            ))}
            <div className="max-w-[372px] rounded-[16px] border border-cream-soft/60 bg-surface/10 p-5">
              <b className="text-[18px] text-surface">{a.cardTitle}</b>
              <p className="mt-2 text-[14px] text-cream-soft">{a.cardSub}</p>
            </div>
            <p className="rounded-[12px] bg-surface/10 p-3 text-[14px] text-cream-soft">
              {a.account} {PLACEHOLDER.email}
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {a.links.map(([label, href]) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex min-h-[58px] items-center justify-between rounded-[12px] bg-surface px-5 font-semibold text-ink no-underline hover:text-ink"
                >
                  {label} <IconChevronRight size={18} />
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/giving/transparency"
                className="flex min-h-[58px] items-center justify-between rounded-[12px] bg-surface px-5 font-semibold text-ink no-underline hover:text-ink"
              >
                {a.giving} <IconChevronRight size={18} />
              </Link>
            </li>
          </ul>
        </div>
      </section>
    </Shell>
  );
}
