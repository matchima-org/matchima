import type { Metadata } from 'next';
import { ReportForm } from '@/components/report-form';
import { GivingNav } from '@/components/giving/giving-nav';
import { Shell } from '@/components/site/shell';
import { th } from '@/i18n/th';

export const metadata: Metadata = { title: th.report.title, robots: { index: false } };

/** "แจ้งเรื่อง" — no hi-fi screen; Design System form parts (DECISIONS_PENDING P5-6). Without a target it reports the platform's general inbox. */
export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ target?: string; id?: string }>;
}) {
  const { target, id } = await searchParams;
  const targetType = target === 'TEMPLE' ? 'TEMPLE' : 'NEED';
  return (
    <Shell
      sub={<GivingNav />}
      back={{
        href: id
          ? targetType === 'TEMPLE'
            ? `/giving/temples/${id}`
            : `/giving/needs/${id}`
          : '/giving/transparency',
        title: th.report.title,
      }}
      narrow="liff"
    >
      <div className="flex flex-col gap-4 p-4 lg:py-8">
        <h1 className="text-[24px]">{th.report.title}</h1>
        <p className="text-ink-muted">{th.report.lead}</p>
        {id ? (
          <ReportForm targetType={targetType} targetId={id} />
        ) : (
          <p className="rounded-lg border border-line bg-surface p-4">
            กรุณากด &quot;รายงานสิ่งผิดปกติ&quot; จากหน้ารายการหรือหน้าวัดที่ต้องการแจ้ง
          </p>
        )}
      </div>
    </Shell>
  );
}
