import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SupportForm } from '@/components/support/support-form';
import { Shell } from '@/components/site/shell';
import { supportCopy as t } from '@/i18n/th-support';
import { currentUser } from '@/lib/me';
import { supportEnabled } from '@/lib/support';

export const metadata: Metadata = { title: t.title };
export const dynamic = 'force-dynamic';

/** /support (MC-Support · MC-Support-M · MC-Support-Done). 404 while SUPPORT_ENABLED is not "true" (default). */
export default async function Support() {
  if (!supportEnabled()) notFound();
  const me = await currentUser();
  return (
    <Shell next="/support">
      <div className="group mx-auto grid w-full max-w-[1200px] gap-4 px-4 pb-10 pt-5 has-[[data-testid=support-done]]:px-5 has-[[data-testid=support-done]]:pt-10 md:px-6 md:pt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10 lg:pb-14 lg:pt-10 lg:has-[[data-testid=support-done]]:pt-14">
        {/* After the slip is sent the board shows only the centred done card (MC-Support-Done) */}
        <div className="flex flex-col gap-4 group-has-[[data-testid=support-done]]:hidden lg:sticky lg:top-6 lg:self-start">
          <h1 className="text-[26px] font-semibold leading-[1.35] lg:text-[32px]">{t.title}</h1>
          <p className="text-[16px] leading-[1.7] text-ink-muted">{t.lead}</p>
          <p className="rounded-[12px] bg-sand px-[14px] py-3 text-[14px]">
            {t.notGiving[0]} <b>{t.notGiving[1]}</b> {t.notGiving[2]}{' '}
            <Link href="/giving/needs" className="font-semibold underline">
              {t.givingLink}
            </Link>{' '}
            {t.notGiving2}
          </p>
        </div>
        <SupportForm signedIn={!!me} />
      </div>
    </Shell>
  );
}
