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
      <section className="bg-maroon-deep text-surface">
        <div className="wrap grid grid-cols-1 gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-20 lg:py-[41px] lg:pb-14">
          <div className="flex flex-col gap-5">
            <h1 className="text-[30px] leading-[1.35] text-surface md:text-[38px]">{a.title}</h1>
            <p className="text-[19px] text-cream-soft">{a.sub}</p>
            {a.paras.map((p) => (
              <p key={p} className="text-[18px] leading-[1.9] text-cream-soft">
                {p}
              </p>
            ))}
            <div className="max-w-[372px] rounded-[16px] border-2 border-cream-soft/60 bg-surface/10 p-6">
              <b className="text-[19px] text-surface">{a.cardTitle}</b>
              <p className="mt-2 text-[15px] text-cream-soft">{a.cardSub}</p>
            </div>
            <p className="rounded-[12px] bg-surface/10 px-[14px] py-3 text-[14px] text-cream-soft">
              {a.account} {PLACEHOLDER.email}
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {a.links.map(([label, href]) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex min-h-[56px] items-center justify-between rounded-[12px] bg-surface px-5 text-[15px] font-bold text-ink no-underline hover:text-ink"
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
