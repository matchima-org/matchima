import type { Metadata } from 'next';
import Link from 'next/link';
import { GivingNav } from '@/components/giving/giving-nav';
import { Shell } from '@/components/site/shell';
import { Step } from '@/components/site/step';
import { IconFlag } from '@/components/ui/icons';
import { th } from '@/i18n/th';

export const metadata: Metadata = {
  title: th.about.eyebrow,
  description: 'วิธีตรวจสอบของ Matchima: ยืนยันวัด ยืนยันตัวตนพระ ตรวจก่อนเผยแพร่ และปิดรายการด้วยหลักฐานเท่านั้น',
};

/** UI-Web-About / UI-M-About. */
export default function AboutPage() {
  return (
    <Shell sub={<GivingNav />} tabs="giving">
      <section className="bg-brand-maroon text-brand-cream">
        <div className="mx-auto flex max-w-[948px] flex-col gap-4 px-5 py-8 lg:px-6 lg:py-[72px]">
          <span className="text-[13px] tracking-[0.08em] lg:text-[14px]">{th.about.eyebrow}</span>
          <h1 className="text-[26px] font-semibold text-ground lg:text-[44px]">
            {th.about.title.map((l, i) => (
              <span key={l}>
                {l}
                {i < 2 && <br />}
              </span>
            ))}
          </h1>
        </div>
      </section>
      <div className="wrap max-md:px-4 sm:max-w-tablet lg:max-w-page flex flex-col gap-10 pb-[72px] pt-8 lg:gap-14 lg:pt-14">
        <section className="flex flex-col gap-5">
          <h2 className="text-[21px] font-semibold lg:text-[30px]">{th.about.how}</h2>
          {/* UI-M-About: a plain numbered list on phones; cards from 640px (UI-Web-About) */}
          <ol className="flex flex-col gap-[18px] sm:hidden">
            {th.about.steps.map(([t, d], i) => (
              <li key={t} className="flex gap-[14px]">
                <span
                  aria-hidden="true"
                  className={`flex h-9 w-9 flex-none items-center justify-center rounded-full font-semibold text-surface ${i === 3 ? 'bg-bodhi' : 'bg-brand-maroon text-brand-cream'}`}
                >
                  {i + 1}
                </span>
                <span className="flex flex-col gap-1">
                  <b className="text-[16px]">{t}</b>
                  <span className="text-[14px] text-ink-muted">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {th.about.steps.map(([t, d], i) => (
              <Step key={t} n={i + 1} title={t} body={d} last={i === 3} size="lg" />
            ))}
          </div>
        </section>
        <section className="flex flex-wrap gap-8">
          <div className="flex flex-[1_1_420px] flex-col gap-[14px]">
            <h2 className="text-[21px] font-semibold lg:text-[30px]">{th.about.money}</h2>
            <p className="text-[15px] lg:text-[17px]">{th.about.money1}</p>
            <p className="text-[15px] lg:text-[17px]">{th.about.money2}</p>
            <p className="text-[13px] text-ink-muted lg:text-[15px]">{th.about.fee}</p>
          </div>
          <div className="flex-[1_1_420px]">
            <div className="flex flex-col gap-[14px] rounded-lg border border-line bg-surface p-[18px] lg:p-7">
              <b className="text-[16px] lg:text-[18px]">{th.about.governance}</b>
              <dl className="flex flex-col gap-[10px]">
                {th.about.gov.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[13px] text-ink-muted lg:text-[16px]">{k}</dt>
                    <dd className="text-[15px] font-semibold lg:text-[16px]">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
        <section className="flex flex-wrap items-center justify-between gap-6 rounded-[18px] border-2 border-kasaya-deep bg-surface p-[18px] lg:rounded-[20px] lg:p-8">
          <div className="flex max-w-[640px] flex-col gap-[6px]">
            <h2 className="text-[19px] font-semibold lg:text-[26px]">{th.about.reportTitle}</h2>
            <span className="text-[14px] text-ink-muted lg:text-[16px]">{th.about.reportBody}</span>
          </div>
          <Link
            href="/giving/report"
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-md bg-kasaya-deep px-[22px] lg:w-auto text-[16px] font-semibold text-surface no-underline hover:text-surface"
          >
            <IconFlag />
            {th.about.reportCta}
          </Link>
        </section>
      </div>
    </Shell>
  );
}
