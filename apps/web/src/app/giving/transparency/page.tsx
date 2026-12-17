import type { TransparencyStats } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { GivingNav } from '@/components/giving/giving-nav';
import { Shell } from '@/components/site/shell';
import { Step } from '@/components/site/step';
import { IconFlag } from '@/components/ui/icons';
import { th } from '@/i18n/th';
import { api } from '@/lib/api';
import { baht } from '@/lib/format';

export const metadata: Metadata = {
  title: th.about.eyebrow,
  description: 'วิธีตรวจสอบของ Matchima: ยืนยันวัด ยืนยันตัวตนพระ ตรวจก่อนเผยแพร่ และปิดรายการด้วยหลักฐานเท่านั้น',
};
export const dynamic = 'force-dynamic';

/** UI-Web-About / UI-M-About. */
export default async function AboutPage() {
  const s = await api<TransparencyStats>('/stats/transparency', { revalidate: 300 });
  return (
    <Shell sub={<GivingNav />}>
      <section className="bg-brand-maroon text-brand-cream">
        <div className="mx-auto flex max-w-[900px] flex-col gap-4 px-4 py-10 lg:px-6 lg:py-[72px]">
          <span className="text-[14px] tracking-[0.08em]">{th.about.eyebrow}</span>
          <h1 className="text-[28px] leading-snug text-ground lg:text-[44px]">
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
        {/* hidden until a temple is verified: no zeros shown as results */}
        {s.verifiedTemples > 0 && (
          <section aria-label={th.about.numbers} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Num v={`${s.verifiedTemples}`} k="วัดผ่านการตรวจสอบ" />
            <Num v={`${s.closedWithProof}`} k="ส่งมอบพร้อมหลักฐานแล้ว" />
            <Num
              v={s.onTimeProofPercent === null ? '–' : `${s.onTimeProofPercent}%`}
              k="ส่งหลักฐานตรงเวลา"
            />
            <Num v={`${baht(s.platformHeldSatang)} บาท`} k="เงินที่ผ่านบัญชีแพลตฟอร์ม" />
          </section>
        )}
        <section className="flex flex-col gap-5">
          <h2 className="text-[24px] lg:text-[30px]">{th.about.how}</h2>
          {/* UI-M-About: a plain numbered list on phones; cards from 640px (UI-Web-About) */}
          <ol className="flex flex-col gap-4 sm:hidden">
            {th.about.steps.map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className={`flex h-8 w-8 flex-none items-center justify-center rounded-full font-bold text-surface ${i === 3 ? 'bg-bodhi' : 'bg-maroon-deep'}`}
                >
                  {i + 1}
                </span>
                <span className="flex flex-col gap-1">
                  <b className="text-[17px]">{t}</b>
                  <span className="text-[15px] text-ink-muted">{d}</span>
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
            <h2 className="text-[24px] lg:text-[30px]">{th.about.money}</h2>
            <p className="text-[17px]">{th.about.money1}</p>
            <p className="text-[17px]">{th.about.money2}</p>
            <p className="text-[15px] text-ink-muted">{th.about.fee}</p>
          </div>
          <div className="flex-[1_1_420px]">
            <div className="flex flex-col gap-[14px] rounded-lg border border-line bg-surface p-7">
              <b className="text-[18px]">{th.about.governance}</b>
              <dl className="flex flex-col gap-[10px]">
                {th.about.gov.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-ink-muted">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
        <section className="flex flex-wrap items-center justify-between gap-6 rounded-[20px] border-2 border-kasaya-deep bg-surface p-6 lg:p-8">
          <div className="flex max-w-[640px] flex-col gap-[6px]">
            <h2 className="text-[22px] lg:text-[26px]">{th.about.reportTitle}</h2>
            <span className="text-ink-muted">{th.about.reportBody}</span>
          </div>
          <Link
            href="/giving/report"
            className="inline-flex min-h-[52px] items-center gap-2 rounded-md bg-kasaya-deep px-[22px] text-[16px] font-semibold text-surface no-underline hover:text-surface"
          >
            <IconFlag />
            {th.about.reportCta}
          </Link>
        </section>
      </div>
    </Shell>
  );
}

function Num({ v, k }: { v: string; k: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <div className="text-[22px] font-semibold lg:text-[28px]">{v}</div>
      <div className="text-[14px] text-ink-muted">{k}</div>
    </div>
  );
}
