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
    <Shell back={{ href: '/', title: a.title }}>
      {/* Maroon band from 768px (OnlineAboutDesktop); a phone is light with white cards (OnlineAbout) */}
      <section className="md:bg-maroon-deep md:bg-[radial-gradient(38%_140%_at_62%_0%,rgba(255,255,255,.07),rgba(255,255,255,0))] md:text-surface">
        <div className="wrap grid grid-cols-1 gap-[10px] pb-2 pt-5 md:gap-8 md:py-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-20 lg:py-[41px] lg:pb-14">
          <div className="flex flex-col gap-[10px] md:gap-5">
            <h1 className="text-[24px] leading-[1.5] md:text-[38px] md:leading-[1.35] md:text-surface">
              {a.title}
            </h1>
            <p className="text-[16px] md:text-[19px] md:text-surface/[.82]">{a.sub}</p>
            {a.paras.map((p) => (
              <p
                key={p}
                className="text-[16px] leading-[1.7] text-ink-muted md:text-[18px] md:leading-[1.9] md:text-surface/[.82]"
              >
                {p}
              </p>
            ))}
            <div className="max-w-[372px] rounded-[16px] border-2 border-line bg-surface p-4 max-md:max-w-none md:border-cream-soft/60 md:bg-surface/10 md:p-6">
              <b className="text-[16px] md:text-[19px] md:text-surface">{a.cardTitle}</b>
              <p className="text-[14px] text-ink-muted md:mt-2 md:text-[15px] md:text-surface/[.82]">
                {a.cardSub}
              </p>
            </div>
            <p className="rounded-[12px] bg-surface-subtle px-[14px] py-3 text-[14px] text-ink-muted md:bg-surface/10 md:text-surface/[.82]">
              {a.account} {PLACEHOLDER.email}
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {a.links.map(([label, href]) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex min-h-[56px] items-center justify-between rounded-[12px] border border-line bg-surface px-4 text-[16px] font-bold text-ink no-underline hover:text-ink md:border-0 md:px-5 md:text-[15px]"
                >
                  {label} <IconChevronRight size={18} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section aria-labelledby="review" className="wrap flex flex-col gap-4 py-10 lg:py-14">
        <h2 id="review" className="text-[22px] md:text-[24px]">
          {a.reviewTitle}
        </h2>
        {/* Wording and level definitions wait for the owner (rule D-43 on the board); nothing is written here */}
        <p className="max-w-[720px] text-[17px] text-ink-muted">{a.reviewBlank}</p>
      </section>
    </Shell>
  );
}
