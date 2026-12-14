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
      <div className="wrap grid gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)] lg:gap-14 lg:py-16">
        <div className="flex flex-col gap-6 lg:sticky lg:top-6 lg:self-start">
          <h1 className="text-[32px] leading-[1.35] lg:text-[36px]">{t.title}</h1>
          <p className="text-[17px] leading-[1.7]">{t.lead}</p>
          <p className="rounded-md bg-sand p-4 text-[15px]">
            {t.notGiving}{' '}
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
